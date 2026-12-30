import * as duckdb from '@duckdb/duckdb-wasm';
import mvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import mvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import ehParquet from './vendor/duckdb/eh/parquet.duckdb_extension.wasm?url';
import mvpParquet from './vendor/duckdb/mvp/parquet.duckdb_extension.wasm?url';
import type { Bean, BrewSession } from './types';

import { checkPhoto, compressBeanPhoto, UnreadablePhotoError, isBeanPhoto, isValidJPEGPhoto, isValidWebPPhoto } from './photos';
import { backupLimits } from './backupContract';
import { sha256 } from './hash';

type StorageMode = 'opfs' | 'indexeddb' | 'memory';
type SQLValue = string | number | null;

interface Database {
  db: duckdb.AsyncDuckDB;
  connection: duckdb.AsyncDuckDBConnection;
  snapshots: IDBDatabase | null;
  storage: StorageMode;
}

interface Snapshot {
  beans: Uint8Array;
  brew_sessions: Uint8Array;
}
type TableColumns = Record<typeof tables[number], string[]>;

const databasePath = 'opfs://coffeos.db';
const snapshotKey = 'tables-v1';
const tables = ['beans', 'brew_sessions'] as const;
const beanColumns = `id, name, CAST(roast_date AS VARCHAR) AS roast_date,
  CAST(freeze_date AS VARCHAR) AS freeze_date,
  strftime(created_at, '%Y-%m-%dT%H:%M:%S.%gZ') AS created_at, photo_jpeg, photo_webp,
  strftime(archived_at, '%Y-%m-%dT%H:%M:%S.%gZ') AS archived_at, CAST(beans AS VARCHAR) AS _record_version`;
const sessionColumns = `s.id, s.bean_id, b.name AS bean_name,
  strftime(s.brewed_at, '%Y-%m-%dT%H:%M:%S.%gZ') AS brewed_at,
  s.dose_g, s.water_g, s.time_str, s.temp_c, s.grind_um, s.comment,
  s.yield_g, s.tds_pct, s.extraction_pct, CAST(s AS VARCHAR) AS _record_version`;

const savedSessionColumns = `id, bean_id, strftime(brewed_at, '%Y-%m-%dT%H:%M:%S.%gZ') AS brewed_at,
  dose_g, water_g, time_str, temp_c, grind_um, comment, yield_g, tds_pct, extraction_pct`;

export class DatabaseStartupError extends Error {}
export class DatabaseRuntimeError extends Error {
  constructor() { super('The database worker stopped responding. The last change may or may not have committed. Do not submit it again. Reload to reopen saved storage; no replacement collection will be created.'); }
}
interface EngineHealth { interrupted: Promise<never>; failure?: Error }
const engineHealth = new WeakMap<duckdb.AsyncDuckDB, EngineHealth>();
let startupPhase = 'Waiting to open saved storage';
export function getDatabaseStartupPhase(): string { return startupPhase; }
let photoMigrationNotice: string | null = null;
export function getPhotoMigrationNotice(): string | null { return photoMigrationNotice; }
let releaseOwnership: (() => void) | null = null;
let engineWorker: Worker | null = null;
let suspended = false;

// A second in-memory engine would overwrite the first engine's whole snapshot.
// Hold ownership for the engine's lifetime, including reads and exports.
async function acquireOwnership(): Promise<void> {
  if (!navigator.locks) throw new DatabaseStartupError('This browser cannot safely coordinate coffee storage. Please use a browser with Web Locks support.');
  await new Promise<void>((resolve, reject) => {
    void navigator.locks.request('coffeos-database', { ifAvailable: true }, async lock => {
      if (!lock) {
        reject(new DatabaseStartupError('CoffeeOS is already open in another tab or window. Close it, then reload here.'));
        return;
      }
      await new Promise<void>(release => {
        releaseOwnership = release;
        resolve();
      });
    }).catch(reject);
  });
}

export function getStorageMode(): StorageMode | null { return database?.storage ?? null; }

let collectionRevision = 0;
let database: Database | null = null;
let initialization: Promise<void> | null = null;
let queue: Promise<unknown> = Promise.resolve();

// DuckDB has one connection. Serialize transactions, snapshots, reads, and teardown.
function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = queue.then(operation);
  queue = result.catch(() => undefined);
  return result;
}

function openSnapshots(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open('coffeos-snapshots', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Snapshot storage is blocked by another tab.'));
    };
    request.onsuccess = () => {
      const store = request.result;
      if (blocked) {
        store.close();
        return;
      }
      store.onversionchange = () => store.close();
      resolve(store);
    };
  });
}

function readRecord<T>(store: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const transaction = store.transaction('snapshots', 'readonly');
    const request = transaction.objectStore('snapshots').get(key);
    transaction.oncomplete = () => resolve(request.result as T | undefined);
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not read saved coffee data.'));
    transaction.onerror = () => { /* onabort reports the final transaction failure. */ };
  });
}

/** `add` refuses to replace an existing record. */
function storeRecord(store: IDBDatabase, key: string, value: unknown, method: 'put' | 'add' = 'put'): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = store.transaction('snapshots', 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not save coffee data.'));
    transaction.onerror = () => { /* onabort reports the final transaction failure. */ };
    // Both tables belong to a single atomic record, so references stay consistent.
    transaction.objectStore('snapshots')[method](value, key);
  });
}

/** Every completed start records at least its backend here, so none means no completed start. */
function hasNoRecords(store: IDBDatabase): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const transaction = store.transaction('snapshots', 'readonly');
    const request = transaction.objectStore('snapshots').count();
    transaction.oncomplete = () => resolve(request.result === 0);
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not read saved coffee data.'));
    transaction.onerror = () => { /* onabort reports the final transaction failure. */ };
  });
}

async function snapshotTables(state: Database, key = snapshotKey): Promise<void> {
  if (!state.snapshots) return;
  await storeRecord(state.snapshots, key, await captureTables(state));
}

const sameBytes = (left: Uint8Array, right: Uint8Array) => left.length === right.length && left.every((byte, index) => byte === right[index]);

/** Keep the collection as it is before a schema upgrade. Copies are never replaced. A copy
 * from an earlier attempt can miss records saved since in the previous release, so unless
 * one holds exactly the current tables, another is added under `<key>:<random UUID>`. */
async function retainSchemaRecovery(store: IDBDatabase, keys: string[], current: Snapshot): Promise<void> {
  let kept = false;
  for (const key of keys) {
    if (await readRecord(store, key) !== undefined) continue;
    await storeRecord(store, key, current, 'add');
    kept = true;
  }
  const copies = kept ? [] : (await Promise.all(keys.map(key => listKeys(store, `${key}:`)))).flat().concat(keys);
  for (const name of copies) {
    const copy: Snapshot | undefined = await readRecord<Snapshot>(store, name);
    kept ||= tables.every(table => sameBytes(copy![table], current[table]));
  }
  if (!kept) await storeRecord(store, `${keys.at(-1)}:${crypto.randomUUID()}`, current, 'add');
}

async function captureTables(state: Database): Promise<Snapshot> {
  const buffers = {} as Snapshot;
  for (const table of tables) {
    const path = `snapshot-${table}.parquet`;
    try {
      await state.connection.query(`COPY ${table} TO '${path}' (FORMAT PARQUET)`);
      buffers[table] = await state.db.copyFileToBuffer(path);
    } finally {
      await state.db.dropFile(path);
    }
  }
  return buffers;
}

async function validateStoredSchema(connection: duckdb.AsyncDuckDBConnection, table: typeof tables[number], source: string): Promise<string[]> {
  const result = await connection.query(`DESCRIBE SELECT * FROM ${source}`);
  const columns = result.toArray().map(row => [row.column_name, row.column_type]);
  if (!schemaShapes(table).some(shape => JSON.stringify(columns) === JSON.stringify(shape))) {
    throw new DatabaseStartupError('The saved database format is unsupported. Use a compatible CoffeeOS version; saved data has been kept.');
  }
  return columns.map(([name]) => name as string);
}

/** Returns the columns each table had in the snapshot; an older release lacks some. */
async function restoreSnapshot(state: Database, snapshot: Snapshot): Promise<TableColumns> {
  const restored: TableColumns = { beans: [], brew_sessions: [] };
  await state.connection.query('BEGIN TRANSACTION');
  try {
    // Restore parents first to satisfy the foreign key on brew_sessions.
    for (const table of tables) {
      const path = `restore-${table}.parquet`;
      await state.db.registerFileBuffer(path, new Uint8Array(snapshot[table]));
      try {
        restored[table] = await validateStoredSchema(state.connection, table, `read_parquet('${path}')`);
        await state.connection.query(`INSERT INTO ${table} BY NAME SELECT * FROM read_parquet('${path}')`);
      } finally {
        await state.db.dropFile(path);
      }
    }
    await state.connection.query('COMMIT');
    return restored;
  } catch (error) {
    await state.connection.query('ROLLBACK');
    throw error;
  }
}

async function createEngine(): Promise<{ db: duckdb.AsyncDuckDB; parquetURL: string; supportsOPFS: boolean }> {
  startupPhase = 'Selecting the database runtime';
  const bundle = await duckdb.selectBundle({
    mvp: { mainModule: mvpWasm, mainWorker: mvpWorker },
    eh: { mainModule: ehWasm, mainWorker: ehWorker },
  });
  if (!bundle.mainWorker) throw new Error('No compatible database worker is available.');
  // This startup read saved storage before the page was left; see pagehide below.
  if (suspended) throw new DatabaseStartupError('CoffeeOS was left while opening. Reload to open your saved coffee data.');
  startupPhase = 'Loading the database worker and Wasm';
  // A blob bootstrap inherits the page's isolation policy on headerless hosts.
  // importScripts still uses the same Vite-managed, cacheable worker asset.
  // Development without a controlling service worker keeps direct loading.
  const bootstrap = navigator.serviceWorker?.controller
    ? URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(new URL(bundle.mainWorker, location.href).href)});`], { type: 'text/javascript' }))
    : null;
  let worker: Worker;
  try { worker = new Worker(bootstrap ?? bundle.mainWorker); }
  catch (error) { if (bootstrap) URL.revokeObjectURL(bootstrap); throw error; }
  engineWorker = worker;
  const db = new duckdb.AsyncDuckDB(new duckdb.ConsoleLogger(duckdb.LogLevel.WARNING), worker);
  // The pinned SDK clears pending tasks on Worker.error without rejecting them.
  // Bound instantiation BEFORE opening/registering any persistent database files.
  let timeout: ReturnType<typeof setTimeout>;
  let rejectStartup: (error: Error) => void = () => undefined;
  const interrupted = new Promise<never>((_, reject) => { rejectStartup = reject; });
  let instantiated = false;
  const health: EngineHealth = { interrupted };
  engineHealth.set(db, health);
  void interrupted.catch(() => undefined);
  const failed = () => {
    health.failure ??= instantiated ? new DatabaseRuntimeError() : new DatabaseStartupError('The database worker could not load. Check your connection and reload. Your saved coffee data has been kept.');
    rejectStartup(health.failure);
    if (instantiated) window.dispatchEvent(new CustomEvent('coffeeos-database-failed', { detail: health.failure.message }));
  };
  const progress = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => rejectStartup(new DatabaseStartupError('Loading the database runtime stopped responding. Check your connection and reload. Your saved coffee data has been kept.')), 120_000);
  };
  worker.addEventListener('error', failed);
  worker.addEventListener('messageerror', failed);
  progress();
  try {
    await Promise.race([db.instantiate(bundle.mainModule, undefined, progress), interrupted]);
    instantiated = true;
    const supportsOPFS = bundle.mainModule === ehWasm;
    return { db, parquetURL: supportsOPFS ? ehParquet : mvpParquet, supportsOPFS };
  } catch (error) {
    await db.terminate();
    throw error;
  } finally {
    if (bootstrap) URL.revokeObjectURL(bootstrap);
    clearTimeout(timeout!);
    if (!instantiated) {
      worker.removeEventListener('error', failed);
      worker.removeEventListener('messageerror', failed);
    }
  }
}

/** Bind OPFS files to plain DuckDB filenames. This version skips empty handles during
 * automatic registration and normalizes opfs:// to opfs:/ internally. After `reopening`,
 * the terminated worker can briefly keep its exclusive file locks: wait for them. */
async function registerOPFSFiles(db: duckdb.AsyncDuckDB, reopening = false): Promise<{ hasData: boolean }> {
  const root = await navigator.storage.getDirectory();
  let hasData = false;
  for (const name of ['coffeos.db', 'coffeos.db.wal']) {
    const handle = await root.getFileHandle(name, { create: true });
    if (name === 'coffeos.db') hasData = (await handle.getFile()).size > 0;
    for (let attempts = reopening ? 30 : 0; ; attempts--) {
      try { await db.registerFileHandle(name, handle, duckdb.DuckDBDataProtocol.BROWSER_FSACCESS, true); break; }
      catch (error) {
        if (attempts <= 0) throw error;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }
  return { hasData };
}

/** This engine cannot replay a committed ALTER TABLE from the WAL while opening its main
 * database, so an upgrade interrupted before its checkpoint would never open again.
 * ATTACH replays the same WAL. Checkpoint the result; no saved record is discarded. */
async function replayInterruptedUpgrade(): Promise<void> {
  const { db } = await createEngine();
  try {
    await registerOPFSFiles(db, true);
    await db.open({ path: ':memory:', useDirectIO: true });
    const connection = await db.connect();
    await connection.query(`ATTACH '${databasePath.slice('opfs://'.length)}' AS saved`);
    await connection.query('CHECKPOINT saved');
    await connection.query('DETACH saved');
    await db.flushFiles();
    await connection.close();
  } finally { await db.terminate(); }
}

async function initialize(): Promise<void> {
  try {
    // Firefox may leave this pending while permission awaits a user decision.
    // Durability is best effort; opening the database must not wait for that prompt.
    void navigator.storage?.persist?.().catch((error: unknown) => {
      console.warn('Persistent storage permission was unavailable.', error);
    });
  } catch (error) {
    console.warn('Persistent storage permission was unavailable.', error);
  }

  let snapshots: IDBDatabase | null = null;
  startupPhase = 'Opening saved storage metadata';
  try { snapshots = await openSnapshots(); }
  catch (error) { throw new DatabaseStartupError('Saved storage metadata could not be read. Restore browser storage access and reload; no replacement database was opened.', { cause: error }); }
  let snapshot: Snapshot | undefined;
  let preferred: StorageMode | undefined;
  try {
    if (snapshots) {
      startupPhase = 'Reading the saved backend and snapshot';
      snapshot = await readRecord<Snapshot>(snapshots, snapshotKey);
      preferred = await readRecord<StorageMode>(snapshots, 'backend-v1');
      if (preferred !== undefined && preferred !== 'opfs' && preferred !== 'indexeddb') {
        throw new DatabaseStartupError('This storage backend is unsupported. Open CoffeeOS with a compatible version; saved data has been kept.');
      }
      if (preferred === 'indexeddb' && snapshot === undefined) {
        throw new DatabaseStartupError('Your saved snapshot is missing. Restore browser storage access or recover a backup; no empty replacement was created.');
      }
      if (snapshot !== undefined && (!snapshot || !(snapshot.beans instanceof Uint8Array) || !(snapshot.brew_sessions instanceof Uint8Array))) {
        throw new DatabaseStartupError('The saved snapshot format is unsupported or damaged. Saved data has been kept; use a compatible version or recover a backup.');
      }
      // Preserve fallback data from older versions, before backend tracking existed.
      if (!preferred && snapshot) preferred = 'indexeddb';
    }
    await initializeEngine(snapshots, snapshot, preferred);
  } catch (error) {
    snapshots?.close();
    throw error;
  }
}

async function initializeEngine(snapshots: IDBDatabase | null, snapshot: Snapshot | undefined, preferred: StorageMode | undefined): Promise<void> {
  startupPhase = 'Checking access to the saved database';
  // Inspect legacy storage before creating an engine or files. Failure to inspect
  // is not evidence of first use, even when backend metadata predates tracking.
  let existingOPFS = false;
  // A first launch closed early leaves blank files but no metadata: still first use.
  const neverStarted = preferred === undefined && snapshots !== null && await hasNoRecords(snapshots);
  if (preferred !== 'indexeddb') {
    if (typeof navigator.storage?.getDirectory !== 'function') {
      throw new DatabaseStartupError('Cannot inspect saved OPFS storage. Restore browser storage access and reload.');
    }
    try {
      const root = await navigator.storage.getDirectory();
      for (const name of ['coffeos.db', 'coffeos.db.wal']) {
        try {
          const handle = await root.getFileHandle(name);
          if (!neverStarted || (await handle.getFile()).size > 0) existingOPFS = true;
        }
        catch (error) { if (!(error instanceof DOMException) || error.name !== 'NotFoundError') throw error; }
      }
      if (preferred === 'opfs') await root.getFileHandle('coffeos.db');
    } catch (error) {
      throw new DatabaseStartupError('Saved OPFS storage could not be inspected. Restore access and reload; your data has been kept.', { cause: error });
    }
  }
  let { db, parquetURL, supportsOPFS } = await createEngine();
  let storage: StorageMode = 'memory';
  // The pinned MVP runtime throws _setThrew on reopening OPFS databases. Use the
  // portable snapshot backend there rather than switching datasets after reload.
  if (preferred !== 'indexeddb' && supportsOPFS && window.crossOriginIsolated && typeof navigator.storage?.getDirectory === 'function') {
    startupPhase = 'Opening the saved OPFS database';
    let existingFile = existingOPFS;
    try {
      const open = async (reopening = false) => {
        const { hasData } = await registerOPFSFiles(db, reopening);
        existingFile ||= hasData;
        await db.open({ path: databasePath.slice('opfs://'.length), accessMode: duckdb.DuckDBAccessMode.READ_WRITE, useDirectIO: true });
      };
      try { await open(); }
      catch (error) {
        if (!existingOPFS || !/replaying WAL/i.test(String(error))) throw error;
        startupPhase = 'Finishing an interrupted storage upgrade';
        await db.terminate();
        await replayInterruptedUpgrade();
        ({ db, parquetURL } = await createEngine());
        startupPhase = 'Opening the saved OPFS database';
        await open(true);
      }
      storage = 'opfs';
    } catch (error) {
      console.warn('OPFS could not be opened.', error);
      // A failed registration/open can retain handles. Discard that worker entirely.
      await db.terminate();
      if (existingFile || preferred === 'opfs') {
        throw new DatabaseStartupError('Your saved coffee database could not be opened. Close other CoffeeOS tabs and reload; your saved data has been kept.');
      }
      ({ db, parquetURL } = await createEngine());
    }
  }

  let connection: duckdb.AsyncDuckDBConnection | null = null;
  try {
    if ((preferred === 'opfs' || existingOPFS) && storage !== 'opfs') {
      throw new DatabaseStartupError('Your saved coffee database needs OPFS and cross-origin isolation. Restore browser storage access and reload.');
    }
    if (storage !== 'opfs') await db.open({ path: ':memory:' });
    startupPhase = 'Checking the saved database schema';
    connection = await db.connect();
    if (storage === 'opfs' && existingOPFS && neverStarted) {
      // Blank only if it holds no table at all; anything else must match a known schema.
      const [found] = await queryRows<{ tables: number }>(connection, 'SELECT count(*)::INTEGER AS tables FROM duckdb_tables() WHERE NOT internal');
      existingOPFS = found!.tables > 0;
    }
    if (storage === 'opfs' && existingOPFS) {
      for (const table of tables) await validateStoredSchema(connection, table, table);
    }
    await connection.query(`
      SET autoinstall_known_extensions = false;
      SET autoload_known_extensions = false;
      BEGIN TRANSACTION;
      CREATE TABLE IF NOT EXISTS beans ${beanDefinition};
      CREATE TABLE IF NOT EXISTS brew_sessions ${brewSessionDefinition};
      COMMIT;
    `);

    if (storage !== 'opfs' && snapshots) storage = 'indexeddb';
    const state = { db, connection, snapshots: storage === 'indexeddb' ? snapshots : null, storage };
    // IO also needs Parquet in OPFS and memory-only modes.
    const url = new URL(parquetURL, window.location.href).href.replaceAll("'", "''");
    startupPhase = 'Loading local Parquet support';
    await connection.query(`LOAD '${url}'`);
    let restored: TableColumns | undefined;
    if (storage === 'indexeddb' && snapshot) {
      startupPhase = 'Restoring the saved IndexedDB snapshot';
      // A damaged snapshot is an initialization error, never silently replaced by empty tables.
      restored = await restoreSnapshot(state, snapshot);
    }
    const columns: TableColumns = { beans: [], brew_sessions: [] };
    for (const table of tables) columns[table] = (await queryRows<{ name: string }>(connection, `PRAGMA table_info(${table})`)).map(column => column.name);
    startupPhase = 'Checking database compatibility';
    // Schema v2 adds JPEG photos. v3 adds WebP without changing the JPEG field's meaning; v4
    // appends archived_at, where NULL keeps every existing bean active; v5 appends updated_at
    // to both tables, where NULL keeps every existing edit time unknown. Retain the original
    // tables before any ALTER or future IndexedDB write. Every copy is durable
    // before the first ALTER, and all pending ALTERs commit together: a failed copy
    // or ALTER leaves the entry schema, which the release being upgraded from opens.
    const stored = restored ?? columns;
    const pending = ([
      [stored.beans.includes('photo_jpeg'), 'schema-v1-before-photos', 'Photo support'],
      [stored.beans.includes('photo_webp'), 'schema-v2-before-webp', 'WebP photo support'],
      [stored.beans.includes('archived_at'), 'schema-v3-before-archive', 'Archived bean support'],
      [tables.every(table => stored[table].includes('updated_at')), 'schema-v4-before-edit-time', 'Keeping the latest edit'],
    ] as const).filter(([present]) => !present);
    if (pending.length) {
      if (!snapshots) throw new DatabaseStartupError(`${pending[0]![2]} needs a recovery copy. Restore storage access and reload; your saved data has been kept.`);
      await retainSchemaRecovery(snapshots, pending.map(([, key]) => key), storage === 'indexeddb' && snapshot ? snapshot : await captureTables(state));
    }
    // IndexedDB collections have always kept their first restored snapshot under this key.
    if (storage === 'indexeddb' && snapshots && snapshot && await readRecord(snapshots, 'schema-v1-before-photos') === undefined) {
      await storeRecord(snapshots, 'schema-v1-before-photos', snapshot, 'add');
    }
    const additions = tables.flatMap(table => Object.entries(ioSchema[table])
      .filter(([name]) => !columns[table].includes(name)).map(([name, type]) => `${table} ADD COLUMN ${name} ${type}`));
    if (additions.length) {
      await connection.query('BEGIN TRANSACTION');
      try {
        for (const addition of additions) await connection.query(`ALTER TABLE ${addition}`);
        await connection.query('COMMIT');
      } catch (error) {
        await connection.query('ROLLBACK');
        throw error;
      }
      // Leave no ALTER in the WAL while photos convert (see replayInterruptedUpgrade).
      await connection.query('CHECKPOINT');
    }
    const migratedPhotos = await migrateJPEGPhotos(state, snapshots);
    // Establish even an empty first-use snapshot before remembering this backend.
    startupPhase = 'Confirming saved database durability';
    if (storage === 'indexeddb' && snapshot === undefined) await snapshotTables(state);
    await connection.query('CHECKPOINT');
    await db.flushFiles();
    if (snapshots && migratedPhotos) await storeRecord(snapshots, 'photo-webp-migration-v1', { version: 1, damaged: Boolean(photoMigrationNotice), ...migratedPhotos });
    if (snapshots) await storeRecord(snapshots, 'backend-v1', storage);
    if (storage === 'opfs') snapshots?.close();
    database = state;
    startupPhase = 'Database ready';
    console.info(`coffeos database ready (${storage}).`);
  } catch (error) {
    snapshots?.close();
    try {
      await connection?.close();
    } finally {
      await db.terminate();
    }
    throw error;
  }
}

/** One versioned conversion of the existing collection; later launches skip it. */
async function migrateJPEGPhotos(state: Database, metadata: IDBDatabase | null): Promise<{ unreadable: string[] } | null> {
  photoMigrationNotice = null;
  const damagedNotice = 'Some historical photo bytes are damaged and could not be converted to WebP. Their original bytes are preserved. You can replace those photos in Bean Manager.';
  const marker = metadata ? await readRecord<{ version: number; damaged: boolean; unreadable?: string[] }>(metadata, 'photo-webp-migration-v1') : undefined;
  if (marker !== undefined) {
    if (marker.version !== 1 || typeof marker.damaged !== 'boolean') throw new DatabaseStartupError('The saved photo-upgrade metadata is unsupported. Your saved data has been kept.');
    if (marker.damaged) {
      const retained = await queryRows<{ id: string; photo_jpeg: string }>(state.connection, 'SELECT id, photo_jpeg FROM beans WHERE photo_jpeg IS NOT NULL');
      if (retained.some(photo => marker.unreadable?.includes(photo.id) || !isValidJPEGPhoto(photo.photo_jpeg))) photoMigrationNotice = damagedNotice;
    }
    return null;
  }
  const unreadable: string[] = [];
  const photos = await queryRows<{ id: string; photo_jpeg: string }>(state.connection,
    'SELECT id, photo_jpeg FROM beans WHERE photo_jpeg IS NOT NULL AND photo_webp IS NULL ORDER BY id');
  const readable = photos.filter(photo => isValidJPEGPhoto(photo.photo_jpeg));
  if (photos.length !== readable.length) photoMigrationNotice = damagedNotice;
  if (!readable.length) return { unreadable };
  // This immutable, downloadable recovery is durable before touching any photo.
  startupPhase = 'Keeping a recovery copy before upgrading saved photos';
  await retainImportRecovery(state, true);
  await state.connection.query('BEGIN TRANSACTION');
  try {
    for (const [index, photo] of readable.entries()) {
      startupPhase = `Converting saved photos to WebP (${index + 1}/${readable.length})`;
      const binary = atob(photo.photo_jpeg.slice(photo.photo_jpeg.indexOf(',') + 1));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      let webp: string;
      try { webp = await compressBeanPhoto(new File([bytes], 'saved-photo.jpg', { type: 'image/jpeg' })); }
      catch (error) {
        if (!(error instanceof UnreadablePhotoError)) throw error;
        // Retrying cannot help. Keep the original bytes rather than block every record.
        unreadable.push(photo.id);
        photoMigrationNotice = damagedNotice;
        continue;
      }
      const statement = await state.connection.prepare('UPDATE beans SET photo_webp = ?, photo_jpeg = NULL WHERE id = ?');
      try { await statement.query(webp, photo.id); } finally { await statement.close(); }
    }
    await commitTransaction(state);
    return { unreadable };
  } catch (error) {
    if (!(error instanceof CommittedWriteError) && !(error instanceof DatabaseRuntimeError)) {
      try { await state.connection.query('ROLLBACK'); } catch { /* Keep the original failure. */ }
    }
    throw new DatabaseStartupError('The saved-photo upgrade did not finish. Your original photos are kept in the recovery backup. Reload to retry; no empty collection was created.', { cause: error });
  }
}

export function initDB(): Promise<void> {
  if (!initialization) {
    initialization = enqueue(async () => {
      startupPhase = 'Acquiring database ownership';
      await acquireOwnership();
      try { await initialize(); }
      catch (error) { releaseOwnership?.(); releaseOwnership = null; throw error; }
    }).catch((error: unknown) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

async function withDatabase<T>(operation: (state: Database) => Promise<T>): Promise<T> {
  await initDB();
  return enqueue(async () => {
    if (!database) throw new Error('The database has been closed.');
    const health = engineHealth.get(database.db);
    if (health?.failure) throw health.failure;
    return health ? Promise.race([operation(database), health.interrupted]) : operation(database);
  });
}

const recordVersions = new WeakMap<object, string>();

function hasChanged(existing: object, original: object): boolean {
  const version = recordVersions.get(original);
  return version !== undefined ? recordVersions.get(existing) !== version
    : Object.keys(existing).some(key => key !== 'bean_name' && (existing as Record<string, unknown>)[key] !== ((original as Record<string, unknown>)[key] ?? null));
}

async function queryRows<T>(connection: duckdb.AsyncDuckDBConnection, sql: string, params: SQLValue[] = []): Promise<T[]> {
  const statement = await connection.prepare(sql);
  try {
    const result = await statement.query(...params);
    // The explicit SELECT projections define this boundary between Arrow and domain types.
    return result.toArray().map((row) => {
      const value = row.toJSON();
      if (typeof value._record_version === 'string') { recordVersions.set(value, value._record_version); delete value._record_version; }
      return value as T;
    });
  } finally {
    await statement.close();
  }
}

const beanDefinition = `(
  id VARCHAR PRIMARY KEY,
  name VARCHAR NOT NULL CHECK (length(trim(name)) > 0),
  roast_date DATE,
  freeze_date DATE,
  created_at TIMESTAMP NOT NULL,
  photo_jpeg VARCHAR,
  photo_webp VARCHAR,
  archived_at TIMESTAMP,
  updated_at TIMESTAMP
)`;

const brewSessionDefinition = `(
  id VARCHAR PRIMARY KEY,
  bean_id VARCHAR NOT NULL REFERENCES beans(id),
  brewed_at TIMESTAMP NOT NULL,
  dose_g DOUBLE,
  water_g DOUBLE,
  time_str VARCHAR,
  temp_c DOUBLE,
  grind_um DOUBLE,
  comment VARCHAR,
  yield_g DOUBLE,
  tds_pct DOUBLE,
  extraction_pct DOUBLE,
  updated_at TIMESTAMP
)`;

export class EditConflictError extends Error {
  constructor() { super('This record changed or was deleted while you were editing. Your draft is kept. Cancel and reopen the record to review its current values before saving.'); }
}

/** New brews belong to active beans; archived history stays read-only in Bean Manager. */
export class ArchivedBeanError extends Error {
  constructor() { super('This bean was archived, so nothing was saved. Your entries are still here: choose an active bean, or unarchive this one in Bean Manager, then save again.'); }
}

/** Checked inside the serialized write, so no archive change can interleave. */
async function assertActiveBean(state: Database, beanId: string): Promise<void> {
  const [bean] = await queryRows<{ archived: boolean }>(state.connection, 'SELECT archived_at IS NOT NULL AS archived FROM beans WHERE id = ?', [beanId]);
  if (bean?.archived) throw new ArchivedBeanError();
}

export class CommittedWriteError extends Error {
  constructor(cause: unknown) {
    super('The change is already in your collection, but storage could not be confirmed. Do not submit it again. Export a backup from IO before closing this tab.', { cause });
  }
}

async function flushCommitted(state: Database): Promise<void> {
  collectionRevision++;
  try {
    await state.connection.query('CHECKPOINT');
    await state.db.flushFiles();
  } catch (error) {
    throw new CommittedWriteError(error);
  }
}

async function write<T>(state: Database, sql: string, params: SQLValue[]): Promise<T> {
  await state.connection.query('BEGIN TRANSACTION');
  let rows: T[];
  try {
    rows = await queryRows<T>(state.connection, sql, params);
    await commitTransaction(state);
  } catch (error) {
    if (error instanceof CommittedWriteError) { collectionRevision++; throw error; }
    if (error instanceof DatabaseRuntimeError) throw error;
    await state.connection.query('ROLLBACK');
    throw error;
  }
  await flushCommitted(state);
  return rows[0];
}

/** A new edit time follows every given earlier one, even if the device clock went back or
 * an imported time lies in the future. The cap keeps it inside the range backups accept. */
function editTime(now: string, ...previous: string[]): string {
  return `LEAST(GREATEST(CAST(${now} AS TIMESTAMP), ${previous.map(time => `${time} + INTERVAL 1 MICROSECOND`).join(', ')}), TIMESTAMP '9999-12-31 23:59:59.999999')`;
}

/** Save a user's edit and its edit time together. A save that changes nothing touches no record.
 * Leave out every field that still has its `existing` value, read in the same queued
 * operation: the engine can bind a double one unit off in its last digit, which would change
 * the number and count as an edit, and it traps on more than about 1 MB of parameters. */
async function saveEdit(state: Database, table: typeof tables[number], existing: Bean | BrewSession, input: Record<string, SQLValue | undefined>): Promise<void> {
  const saved = existing as unknown as Record<string, SQLValue>;
  const fields = Object.entries(input).filter((field): field is [string, SQLValue] => field[1] !== undefined && field[1] !== saved[field[0]]);
  if (!fields.length) {
    // Still confirm durability: an earlier change may be committed but not yet stored, and
    // the user is about to read "Saved".
    await write(state, 'SELECT 1', []);
    return;
  }
  const schema: Record<string, string> = ioSchema[table];
  await write(state, `UPDATE ${table} SET ${fields.map(([key]) => `"${key}" = edit."${key}"`).join(', ')}, updated_at = ${editTime('edit.now', `${table}.updated_at`)}
    FROM (SELECT CAST(? AS TIMESTAMP) AS now, ${fields.map(([key]) => `CAST(? AS ${schema[key]}) AS "${key}"`).join(', ')}) edit
    WHERE ${table}.id = ? AND (${fields.map(([key]) => `${table}."${key}" IS DISTINCT FROM edit."${key}"`).join(' OR ')})`,
    [new Date().toISOString(), ...fields.map(([, value]) => value), existing.id]);
}

/** `archivedFirst` lists archived beans newest first by their full-precision archive
 * time, then active beans in the usual creation order. Qualified columns avoid the
 * millisecond display aliases of the same names, which ORDER BY would bind first. */
export function getBeans(options: { archivedFirst?: boolean } = {}): Promise<Bean[]> {
  return withDatabase(({ connection }) => queryRows<Bean>(connection,
    `SELECT ${beanColumns} FROM beans ORDER BY ${options.archivedFirst ? 'beans.archived_at DESC NULLS LAST, ' : ''}beans.created_at DESC, id DESC`));
}

type BeanInput = { name: string; roast_date?: string | null; freeze_date?: string | null; photo_jpeg?: string | null; photo_webp?: string | null };

function validateBean(input: BeanInput): void {
  if (input.photo_jpeg != null && !isValidJPEGPhoto(input.photo_jpeg)) throw new Error('Invalid JPEG photo.');
  if (input.photo_webp != null && !isValidWebPPhoto(input.photo_webp)) throw new Error('Invalid WebP photo.');
  for (const date of [input.roast_date, input.freeze_date]) {
    if (date != null && (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(date))) {
      throw new Error('Dates must use years from 0001 to 9999.');
    }
  }
}

export async function addBean(input: BeanInput): Promise<Bean> {
  validateBean(input);
  return withDatabase((state) => {
    const now = new Date().toISOString();
    return write<Bean>(state,
      `INSERT INTO beans (id, name, roast_date, freeze_date, created_at, photo_jpeg, photo_webp, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${beanColumns}`,
      [crypto.randomUUID(), input.name.trim(), input.roast_date ?? null, input.freeze_date ?? null, now, input.photo_jpeg ?? null, input.photo_webp ?? null, now]);
  });
}

/** Edit only bean details; preserve identity, creation timestamp and linked sessions. */
export async function updateBean(id: string, input: Pick<Bean, 'name' | 'roast_date' | 'freeze_date' | 'photo_jpeg' | 'photo_webp'>, original?: Bean): Promise<Bean> {
  if (!input.name.trim()) throw new Error('Enter a bean name.');
  return withDatabase(async state => {
    const [existing] = await queryRows<Bean>(state.connection, `SELECT ${beanColumns} FROM beans WHERE id = ?`, [id]);
    if (original && (!existing || hasChanged(existing, original))) throw new EditConflictError();
    if (!existing) throw new Error('This bean no longer exists.');
    // Preserve an unchanged historical photo byte for byte; replacements must be valid.
    validateBean({ ...input, photo_jpeg: input.photo_jpeg === existing.photo_jpeg ? null : input.photo_jpeg });
    // In this DuckDB build, UPDATE ... RETURNING id rewrites the parent row
    // and rejects beans referenced by sessions. Update non-key fields only,
    // then read the result while still holding the serialized database queue.
    await saveEdit(state, 'beans', existing, { name: input.name, roast_date: input.roast_date, freeze_date: input.freeze_date,
      photo_jpeg: input.photo_jpeg, photo_webp: input.photo_webp });
    const [bean] = await queryRows<Bean>(state.connection, `SELECT ${beanColumns} FROM beans WHERE id = ?`, [id]);
    return bean;
  });
}

/** Archiving changes only archived_at and the edit time; repeating the current state changes neither. */
export function setBeanArchived(id: string, archived: boolean, original?: Bean): Promise<Bean> {
  return withDatabase(async state => {
    const [existing] = await queryRows<Bean>(state.connection, `SELECT ${beanColumns} FROM beans WHERE id = ?`, [id]);
    if (original && (!existing || hasChanged(existing, original))) throw new EditConflictError();
    if (!existing) throw new Error('This bean no longer exists.');
    if (Boolean(existing.archived_at) === archived) return existing;
    await saveEdit(state, 'beans', existing, { archived_at: archived ? new Date().toISOString() : null });
    const [bean] = await queryRows<Bean>(state.connection, `SELECT ${beanColumns} FROM beans WHERE id = ?`, [id]);
    return bean;
  });
}

/** `excludeArchived` serves the brew feed; bean history and backups read every session. */
export function getBrewSessions(beanId?: string, page?: { offset: number; limit: number }, options: { excludeArchived?: boolean } = {}): Promise<BrewSession[]> {
  const conditions = [...(beanId === undefined ? [] : ['s.bean_id = ?']), ...(options.excludeArchived ? ['b.archived_at IS NULL'] : [])];
  return withDatabase(({ connection }) => queryRows<BrewSession>(connection,
    `SELECT ${sessionColumns} FROM brew_sessions s JOIN beans b ON b.id = s.bean_id
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''} ORDER BY s.brewed_at DESC, s.id DESC${page ? ` LIMIT ${Math.max(1, Math.min(100, Math.trunc(page.limit)))} OFFSET ${Math.max(0, Math.trunc(page.offset))}` : ''}`,
    beanId === undefined ? [] : [beanId]));
}

/** Counts avoid loading the journal for collapsed bean rows. */
export function getBeanSessionCounts(): Promise<{ bean_id: string; count: number }[]> {
  return withDatabase(({ connection }) => queryRows(connection,
    'SELECT bean_id, count(*)::INTEGER AS count FROM brew_sessions GROUP BY bean_id'));
}

/** Delete only after an explicit user action; snapshot both tables together. */
export function deleteBean(beanId: string): Promise<void> {
  return withDatabase(async (state) => {
    await state.connection.query('BEGIN TRANSACTION');
    try {
      // DuckDB checks foreign keys eagerly: deleting children then their parent
      // in one transaction still sees the old FK index. Build the retained child
      // table with the identical constraints, then swap it within this transaction.
      // Readers are serialized; any failure restores the original tables.
      await state.connection.query(`CREATE TABLE bean_delete_sessions ${brewSessionDefinition}`);
      await queryRows(state.connection,
        'INSERT INTO bean_delete_sessions SELECT * FROM brew_sessions WHERE bean_id <> ?', [beanId]);
      await state.connection.query('DROP TABLE brew_sessions');
      await queryRows(state.connection, 'DELETE FROM beans WHERE id = ?', [beanId]);
      await state.connection.query('ALTER TABLE bean_delete_sessions RENAME TO brew_sessions');
      await commitTransaction(state);
    } catch (error) {
      if (error instanceof CommittedWriteError) { collectionRevision++; throw error; }
      if (error instanceof DatabaseRuntimeError) throw error;
      await state.connection.query('ROLLBACK');
      throw error;
    }
    await flushCommitted(state);
  });
}

/** Remove only the explicitly selected session through the normal durable write path. */
export function deleteBrewSession(id: string): Promise<void> {
  return withDatabase(async (state) => {
    await write(state, 'DELETE FROM brew_sessions WHERE id = ? RETURNING id', [id]);
  });
}

export function addBrewSession(input: Omit<BrewSession, 'id' | 'brewed_at' | 'bean_name'>): Promise<BrewSession> {
  for (const value of [input.dose_g, input.water_g, input.temp_c, input.grind_um,
    input.yield_g, input.tds_pct, input.extraction_pct]) {
    if (value !== null && !Number.isFinite(value)) return Promise.reject(new Error('Measurements must be finite numbers.'));
  }
  return withDatabase(async (state) => {
    await assertActiveBean(state, input.bean_id);
    const now = new Date().toISOString();
    return write<BrewSession>(state,
    `INSERT INTO brew_sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${savedSessionColumns}`,
    [crypto.randomUUID(), input.bean_id, now, input.dose_g, input.water_g,
      input.time_str, input.temp_c, input.grind_um, input.comment, input.yield_g, input.tds_pct, input.extraction_pct, now]);
  });
}

/** Update in place so IDs and bean history links survive editing. */
export function updateBrewSession(id: string, input: Omit<BrewSession, 'id' | 'bean_name' | 'brewed_at'> & { brewed_at?: string }, original?: BrewSession): Promise<BrewSession> {
  for (const value of [input.dose_g, input.water_g, input.temp_c, input.grind_um,
    input.yield_g, input.tds_pct, input.extraction_pct]) {
    if (value !== null && !Number.isFinite(value)) return Promise.reject(new Error('Measurements must be finite numbers.'));
  }
  return withDatabase(async (state) => {
    const [existing] = await queryRows<BrewSession>(state.connection, `SELECT ${sessionColumns} FROM brew_sessions s JOIN beans b ON b.id = s.bean_id WHERE s.id = ?`, [id]);
    if (original && (!existing || hasChanged(existing, original))) throw new EditConflictError();
    if (!existing) throw new Error('This brew session no longer exists.');
    // A session may keep its own archived bean, but never move to an archived one.
    if (input.bean_id !== existing.bean_id) await assertActiveBean(state, input.bean_id);
    await saveEdit(state, 'brew_sessions', existing, { bean_id: input.bean_id, brewed_at: input.brewed_at, dose_g: input.dose_g, water_g: input.water_g,
      time_str: input.time_str, temp_c: input.temp_c, grind_um: input.grind_um, comment: input.comment, yield_g: input.yield_g,
      tds_pct: input.tds_pct, extraction_pct: input.extraction_pct });
    const [session] = await queryRows<BrewSession>(state.connection, `SELECT ${savedSessionColumns} FROM brew_sessions WHERE id = ?`, [id]);
    return session;
  });
}

/** Explicit teardown for development HMR and callers that no longer need the database. */
export function closeDB(): Promise<void> {
  return enqueue(async () => {
    const state = database;
    database = null;
    initialization = null;
    if (!state) return;
    try {
      if (!engineHealth.get(state.db)?.failure) await state.connection.close();
    } finally {
      state.snapshots?.close();
      try { await state.db.terminate(); }
      finally { releaseOwnership?.(); releaseOwnership = null; }
    }
  });
}

// Safari can keep a page that was navigated away from, including its worker. That page
// would hold the OPFS files, so a newly opened CoffeeOS could not start, and coming back
// to it would resume an engine, or a startup, that missed later changes. Stop it like a
// closed tab does, and reopen saved storage if the user returns.
window.addEventListener('pagehide', event => {
  if (!event.persisted || !(initialization || engineWorker)) return;
  suspended = true;
  engineWorker?.terminate();
  database = null;
  releaseOwnership?.();
  releaseOwnership = null;
});
window.addEventListener('pageshow', event => { if (event.persisted && suspended) window.location.reload(); });

if (import.meta.hot) {
  import.meta.hot.dispose(() => closeDB().catch((error: unknown) => console.error('Database cleanup failed.', error)));
}

export type DataFormat = 'parquet' | 'csv';
export type DataTarget = typeof tables[number] | 'combined';
export interface ExportFile { name: string; data: Uint8Array<ArrayBuffer>; type: string }
export interface ImportFile { target: DataTarget; name: string; data: Uint8Array }
/** Who wins where this device and a backup both have a record and the two differ. */
export type MergeChoice = 'latest' | 'backup';
/** Rows read; `applied` counts what a merge did with them. */
export interface ImportResult { beans: number; brew_sessions: number; applied?: Record<typeof tables[number], AppliedCounts>; skippedPhotos?: SkippedPhotos }
/** Backup photos that "Keep latest changes" did not give to a bean without one. */
export interface SkippedPhotos { unreadable: number; unchecked: number }
export class ImportDataError extends Error {}

// One schema drives explicit projections and casts; uploaded column order is irrelevant.
const ioSchema = {
  beans: { id: 'VARCHAR', name: 'VARCHAR', roast_date: 'DATE', freeze_date: 'DATE', created_at: 'TIMESTAMP', photo_jpeg: 'VARCHAR', photo_webp: 'VARCHAR', archived_at: 'TIMESTAMP', updated_at: 'TIMESTAMP' },
  brew_sessions: { id: 'VARCHAR', bean_id: 'VARCHAR', brewed_at: 'TIMESTAMP', dose_g: 'DOUBLE',
    water_g: 'DOUBLE', time_str: 'VARCHAR', temp_c: 'DOUBLE', grind_um: 'DOUBLE', comment: 'VARCHAR',
    yield_g: 'DOUBLE', tds_pct: 'DOUBLE', extraction_pct: 'DOUBLE', updated_at: 'TIMESTAMP' },
} as const;
// Appended optional columns, newest first. Older storage, backups and CSV/Parquet
// files lack a suffix of them; an absent column never changes the existing value.
const optionalColumns: Record<typeof tables[number], readonly string[]> = {
  beans: ['updated_at', 'archived_at', 'photo_webp', 'photo_jpeg'], brew_sessions: ['updated_at'],
};
/** The current table schema first, then each older one it grew from. */
function schemaShapes(table: typeof tables[number]): [string, string][][] {
  return [...optionalColumns[table], ''].map((_, count) => Object.entries(ioSchema[table])
    .filter(([name]) => !optionalColumns[table].slice(0, count).includes(name)));
}
const combinedBeanNames = Object.keys(ioSchema.beans).map(key => `bean_${key}`);
const combinedSessionNames = Object.keys(ioSchema.brew_sessions).filter(key => key !== 'bean_id')
  .map(key => key === 'id' ? 'session_id' : key);
const combinedQuery = `SELECT b.id AS bean_id, b.name AS bean_name,
  b.roast_date AS bean_roast_date, b.freeze_date AS bean_freeze_date, b.created_at AS bean_created_at, b.photo_jpeg AS bean_photo_jpeg, b.photo_webp AS bean_photo_webp,
  b.archived_at AS bean_archived_at, b.updated_at AS bean_updated_at,
  s.id AS session_id, ${combinedSessionNames.slice(1).map(key => `s.${key}`).join(', ')}
  FROM beans b LEFT JOIN brew_sessions s ON s.bean_id = b.id
  ORDER BY b.created_at DESC, b.id, s.brewed_at DESC, s.id`;

/** Export a consistent pair of tables, or one joined file including beans with no sessions. */
export function exportData(format: DataFormat, combined = false): Promise<ExportFile[]> {
  return withDatabase(async (state) => {
    if (format !== 'csv' && format !== 'parquet') throw new Error('Choose CSV or Parquet.');
    const files: ExportFile[] = [];
    const targets = combined ? ['combined'] as const : tables;
    for (const target of targets) {
      const path = `export-${crypto.randomUUID()}.${format}`;
      try {
        // Quoting all values distinguishes empty strings and literal \\N from NULL.
        const options = format === 'parquet' ? 'FORMAT PARQUET' : "FORMAT CSV, HEADER, NULL '\\N', FORCE_QUOTE *";
        const source = target === 'combined' ? `(${combinedQuery})` : target;
        await state.connection.query(`COPY ${source} TO '${path}' (${options})`);
        files.push({ name: `${target === 'combined' ? 'coffeeos' : target}.${format}`,
          data: new Uint8Array(await state.db.copyFileToBuffer(path)),
          type: format === 'csv' ? 'text/csv' : 'application/vnd.apache.parquet' });
      } finally {
        await state.db.dropFile(path);
      }
    }
    return files;
  });
}

export interface TableCounts { beans: number; brew_sessions: number }
export interface BackupSnapshot { data: Snapshot; counts: TableCounts; exported_at: string; webpPhotos?: boolean; archivedBeans?: boolean; editTimes?: boolean; legacyPhotos?: boolean; legacyText?: boolean }
/** Matching records that differ are `updated` or `kept` under "Keep latest changes";
 * "Override with backup" overwrites both groups. See planMerge. */
export interface MergeCounts { new: number; updated: number; kept: number; unchanged: number; localOnly: number }
export interface AppliedCounts { new: number; updated: number; kept: number; unchanged: number }
export function appliedCounts(counts: MergeCounts, choice: MergeChoice): AppliedCounts {
  const { new: added, updated, kept, unchanged } = counts;
  return choice === 'backup' ? { new: added, updated: updated + kept, kept: 0, unchanged } : { new: added, updated, kept, unchanged };
}
export interface ImportPreview { webpSchema?: boolean; archivedSchema?: boolean; editTimeSchema?: boolean; legacyPhotos?: boolean; legacyText?: boolean; skippedPhotos?: SkippedPhotos; revision: number; beans: MergeCounts; brew_sessions: MergeCounts }
export interface RecoveryInfo { key: string; created_at: string }
interface RecoveryRecord extends BackupSnapshot { version: 1 }
const recoveryPrefix = 'import-recovery-v1:';
const recoveryInfoPrefix = 'import-recovery-info-v1:';

// Use the same required-text rule for default imports and archive validation.
function blankRequiredText(table: typeof tables[number]): string {
  return (table === 'beans' ? ['id', 'name'] : ['id', 'bean_id'])
    .map(key => `regexp_full_match("${key}", '[\\s\\p{Z}]*')`).join(' OR ');
}

async function captureBackup(state: Database): Promise<BackupSnapshot> {
  const [counts] = await queryRows<TableCounts>(state.connection, `SELECT
    (SELECT count(*)::INTEGER FROM beans) AS beans,
    (SELECT count(*)::INTEGER FROM brew_sessions) AS brew_sessions`);
  const photos = await queryRows<{ photo_jpeg: string }>(state.connection, 'SELECT photo_jpeg FROM beans WHERE photo_jpeg IS NOT NULL');
  const legacyPhotos = photos.some(row => !isValidJPEGPhoto(row.photo_jpeg));
  const [webp] = await queryRows<{ present: boolean }>(state.connection, 'SELECT EXISTS (SELECT 1 FROM beans WHERE photo_webp IS NOT NULL) AS present');
  const [archived] = await queryRows<{ present: boolean }>(state.connection, 'SELECT EXISTS (SELECT 1 FROM beans WHERE archived_at IS NOT NULL) AS present');
  const [edited] = await queryRows<{ present: boolean }>(state.connection, `SELECT EXISTS (SELECT 1 FROM beans WHERE updated_at IS NOT NULL)
    OR EXISTS (SELECT 1 FROM brew_sessions WHERE updated_at IS NOT NULL) AS present`);
  const [text] = await queryRows<{ legacy: boolean }>(state.connection, `SELECT
    EXISTS (SELECT 1 FROM beans WHERE ${blankRequiredText('beans')}) OR
    EXISTS (SELECT 1 FROM brew_sessions WHERE ${blankRequiredText('brew_sessions')}) AS legacy`);
  return { data: await captureTables(state), counts: counts!, exported_at: new Date().toISOString(),
    ...(webp?.present ? { webpPhotos: true } : {}), ...(archived?.present ? { archivedBeans: true } : {}), ...(edited?.present ? { editTimes: true } : {}),
    ...(legacyPhotos ? { legacyPhotos: true } : {}), ...(text?.legacy ? { legacyText: true } : {}) };
}

/** The queue covers both COPYs and counts; hashing/ZIP runs after releasing it. */
export function exportBackupSnapshot(): Promise<BackupSnapshot> { return withDatabase(captureBackup); }

/** Read counts, bytes and revision together; failed reads never establish emptiness. */
export function captureDriveSnapshot(): Promise<{ snapshot: BackupSnapshot; revision: number }> {
  return withDatabase(async state => ({ snapshot: await captureBackup(state), revision: collectionRevision }));
}

/** Versioned logical fingerprint: independent of Parquet layout and archive metadata.
 * Read the captured bytes, never a later live revision. No storage writes occur.
 * Keep v1 for absent/all-null WebP; v2 includes non-null WebP photo bytes.
 * v3 includes archived_at once any bean is archived, v4 updated_at once any record has a
 * known edit time; all-null optional fields stay omitted.
 * Fixed 256-row blocks bound encoding allocations; timestamps/float bits are unchanged.
 */
export function hashBackupContents(data: BackupSnapshot['data']): Promise<string> {
  return withDatabase(async state => {
    const encoder = new TextEncoder();
    const digest = (value: unknown) => sha256(encoder.encode(JSON.stringify(value)));
    const float = new DataView(new ArrayBuffer(8));
    const binary64 = (value: number) => {
      float.setFloat64(0, value, false);
      return [...new Uint8Array(float.buffer)].map(v => v.toString(16).padStart(2, '0')).join('');
    };
    const result: [string, [string, string][], number, string[]][] = [];
    for (const table of tables) {
      // DuckDB caches Parquet metadata by path; each buffer needs a fresh virtual
      // filename even after dropFile. These are not persistent storage identities.
      const path = `fingerprint-${crypto.randomUUID()}-${table}.parquet`;
      try {
        await state.db.registerFileBuffer(path, new Uint8Array(data[table]));
        let columns = Object.entries(ioSchema[table]);
        const schema = await queryRows<{ column_name: string }>(state.connection, `DESCRIBE SELECT * FROM read_parquet('${path}')`);
        // Optional all-null fields do not change historical content hashes.
        for (const optional of optionalColumns[table].filter(name => name !== 'photo_jpeg')) {
          const present = schema.some(column => column.column_name === optional);
          const [used] = present ? await queryRows<{ count: number }>(state.connection, `SELECT count(*)::INTEGER AS count FROM read_parquet('${path}') WHERE ${optional} IS NOT NULL`) : [];
          if (!used?.count) columns = columns.filter(([name]) => name !== optional);
        }
        // Keep timestamps in DuckDB until converted to full microsecond strings.
        // DOUBLEs cross Arrow unchanged and are encoded as IEEE-754 bits, not JSON numbers.
        const projection = columns.map(([name, type]) => type === 'TIMESTAMP'
          ? `strftime(${name}, '%Y-%m-%dT%H:%M:%S.%f') AS ${name}`
          : type === 'DATE' ? `CAST(${name} AS VARCHAR) AS ${name}` : name).join(', ');
        const rows = await state.connection.query(`SELECT ${projection} FROM read_parquet('${path}') ORDER BY id`);
        const blocks = [];
        for (let offset = 0; offset < rows.numRows; offset += 256) {
          const block = [];
          for (let i = offset; i < Math.min(offset + 256, rows.numRows); i++) {
            const row = rows.get(i)!;
            block.push(columns.map(([name, type]) => row[name] === null ? null
              : type === 'DOUBLE' ? binary64(row[name]) : row[name]));
          }
          blocks.push(await digest(block));
        }
        result.push([table, columns, rows.numRows, blocks]);
      } finally { await state.db.dropFile(path); }
    }
    const has = (column: string) => result.some(([, columns]) => columns.some(([name]) => name === column));
    return digest([has('updated_at') ? 'coffeeos-content-v4' : has('archived_at') ? 'coffeeos-content-v3' : has('photo_webp') ? 'coffeeos-content-v2' : 'coffeeos-content-v1', result]);
  });
}

/** `reuse` keeps retries from storing another copy of an unchanged collection. */
async function retainImportRecovery(state: Database, reuse = false): Promise<void> {
  const snapshot = await captureBackup(state);
  // Recovery must itself be downloadable by this version, before any live mutation.
  if (snapshot.data.beans.length + snapshot.data.brew_sessions.length > backupLimits.expanded - backupLimits.manifest - 1024) {
    throw new ImportDataError('The recovery backup is too large. Keep a separate backup and reduce photo sizes before merging changed records.');
  }
  const content = reuse ? { content: (await Promise.all(tables.map(table => sha256(snapshot.data[table])))).join(':') } : {};
  const store = await openSnapshots();
  try {
    if (content.content && await hasRecoveryOf(store, content.content)) return;
    await new Promise<void>((resolve, reject) => {
      const tx = store.transaction('snapshots', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Could not retain the recovery backup.'));
      tx.onerror = () => {};
      // add (never put) makes recovery copies immutable, even on a UUID collision.
      const id = crypto.randomUUID();
      tx.objectStore('snapshots').add({ ...snapshot, version: 1 } satisfies RecoveryRecord, recoveryPrefix + id);
      tx.objectStore('snapshots').add({ created_at: snapshot.exported_at, ...content }, recoveryInfoPrefix + id);
    });
  } finally { store.close(); }
}

function listKeys(store: IDBDatabase, prefix: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const results: string[] = [];
    const tx = store.transaction('snapshots', 'readonly');
    const request = tx.objectStore('snapshots').openKeyCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'));
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) { results.push(String(cursor.key)); cursor.continue(); }
    };
    tx.oncomplete = () => resolve(results);
    tx.onabort = () => reject(tx.error);
  });
}

/** Copy and info are added in one transaction, so a matching info record proves its copy. */
async function hasRecoveryOf(store: IDBDatabase, content: string): Promise<boolean> {
  for (const key of await listKeys(store, recoveryInfoPrefix)) {
    if ((await readRecord<{ content?: string }>(store, key))?.content === content) return true;
  }
  return false;
}

export function listImportRecoveries(): Promise<RecoveryInfo[]> {
  return withDatabase(async () => {
    const store = await openSnapshots();
    try {
      const keys = await listKeys(store, recoveryPrefix);
      const results: RecoveryInfo[] = [];
      for (const key of keys) {
        const infoKey = recoveryInfoPrefix + key.slice(recoveryPrefix.length);
        let info = await readRecord<{ created_at: string }>(store, infoKey);
        if (!info) {
          // One-time additive index for old copies; original keys/bytes stay intact.
          const value = await readRecord<RecoveryRecord>(store, key);
          if (value?.version !== 1) continue;
          info = { created_at: value.exported_at };
          await storeRecord(store, infoKey, info);
        }
        results.push({ key, created_at: info.created_at });
      }
      return results.sort((a, b) => b.created_at.localeCompare(a.created_at));
    } finally { store.close(); }
  });
}

export function readImportRecovery(key: string): Promise<BackupSnapshot> {
  return withDatabase(async () => {
    if (!key.startsWith(recoveryPrefix)) throw new ImportDataError('Unknown recovery backup.');
    const store = await openSnapshots();
    try {
      const record = await readRecord<RecoveryRecord>(store, key);
      if (!record || record.version !== 1) throw new ImportDataError('Recovery backup unavailable. Keep this tab open and try again.');
      return record;
    } finally { store.close(); }
  });
}

const differs = (columns: readonly string[]) => `(${columns.map(key => `i."${key}" IS DISTINCT FROM e."${key}"`).join(' OR ')})`;

/** Find the photos that beans without one may take: neither edit time is known, and this
 * browser can show the photo. Both columns describe one photo, so only the one the app shows
 * counts: a JPEG behind a WebP never stands in for it. A photo that cannot be shown leaves
 * the bean without one, free for a good photo from another backup. */
async function findUsablePhotos(connection: duckdb.AsyncDuckDBConnection): Promise<SkippedPhotos | null> {
  const candidates = await queryRows<{ id: string; photo: string }>(connection,
    `SELECT i.id, COALESCE(i.photo_webp, i.photo_jpeg) AS photo FROM incoming_beans i JOIN beans e ON e.id = i.id
      WHERE i.updated_at IS NULL AND e.updated_at IS NULL AND e.photo_webp IS NULL AND e.photo_jpeg IS NULL
        AND (i.photo_webp IS NOT NULL OR i.photo_jpeg IS NOT NULL)`);
  const skipped = { unreadable: 0, unchecked: 0 };
  for (const { id, photo } of candidates) {
    // Once the decoder fails, do not wait for it again for every remaining photo.
    const result = skipped.unchecked ? 'unchecked' : await checkPhoto(photo);
    if (result === 'usable') {
      const statement = await connection.prepare('INSERT INTO incoming_usable_photos VALUES (?)');
      try { await statement.query(id); } finally { await statement.close(); }
    } else skipped[result]++;
  }
  return skipped.unreadable || skipped.unchecked ? skipped : null;
}

/** The one definition of who wins, for previews, their currency check and every merge.
 * Beans and sessions are decided separately, each whole record at once:
 * - `new`: only the incoming file has it.
 * - `unchanged`: every compared field matches; `retimed` also takes a later known edit time.
 * - `incoming`: the incoming edit is later. A known edit time is later than an unknown one.
 * - `photo`: neither edit time is known. This device's bean stays, but it has no photo and
 *   takes the one from the file (see findUsablePhotos).
 * - `device`: this device's record stays. "Override with backup" replaces it instead. */
type MergeOutcome = 'new' | 'unchanged' | 'retimed' | 'incoming' | 'photo' | 'device';
async function planMerge(connection: duckdb.AsyncDuckDBConnection, table: typeof tables[number], compared: readonly string[]): Promise<Record<MergeOutcome, number>> {
  const later = 'i.updated_at IS NOT NULL AND (e.updated_at IS NULL OR i.updated_at > e.updated_at)';
  await connection.query(`CREATE TEMP TABLE merge_${table} AS SELECT i.id, CASE
    WHEN e.id IS NULL THEN 'new'
    WHEN NOT ${differs(compared)} THEN CASE WHEN ${later} THEN 'retimed' ELSE 'unchanged' END
    WHEN ${later} THEN 'incoming'
    ${table === 'beans' ? `WHEN i.id IN (SELECT id FROM incoming_usable_photos) THEN 'photo'` : ''}
    ELSE 'device' END AS outcome
    FROM incoming_${table} i LEFT JOIN ${table} e ON e.id = i.id`);
  const plan: Record<MergeOutcome, number> = { new: 0, unchanged: 0, retimed: 0, incoming: 0, photo: 0, device: 0 };
  for (const row of await queryRows<{ outcome: MergeOutcome; count: number }>(connection,
    `SELECT outcome, count(*)::INTEGER AS count FROM merge_${table} GROUP BY outcome`)) plan[row.outcome] = row.count;
  return plan;
}

/** What a confirmation must still find as it was reviewed. An override or replacement does not
 * depend on the photo check, which only moves beans between `updated` and `kept`. */
function comparable(preview: ImportPreview, exact: boolean): string {
  if (!exact) return JSON.stringify(preview);
  return JSON.stringify([preview.revision, ...tables.map(table => {
    const { new: added, updated, kept, unchanged, localOnly } = preview[table];
    return [added, updated + kept, unchanged, localOnly];
  })]);
}

/** Carry out the plan for one table. Update non-key fields in place: REPLACE can delete
 * parents referenced by sessions. */
async function applyMerge(connection: duckdb.AsyncDuckDBConnection, table: typeof tables[number], compared: readonly string[], choice: MergeChoice): Promise<void> {
  const update = (assignments: string, outcomes: MergeOutcome[]) => connection.query(`UPDATE ${table} SET ${assignments}
    FROM incoming_${table} i, merge_${table} m WHERE ${table}.id = i.id AND m.id = i.id AND m.outcome IN (${outcomes.map(outcome => `'${outcome}'`).join(', ')})`);
  const fields = compared.map(key => `"${key}" = i."${key}"`).join(', ');
  if (choice === 'backup') {
    // The user's decision is an edit made now, so a later merge does not quietly undo it.
    await update(`${fields}, updated_at = ${editTime(`'${new Date().toISOString()}'`, `${table}.updated_at`, 'i.updated_at')}`, ['incoming', 'photo', 'device']);
  } else {
    await update(`${fields}, updated_at = i.updated_at`, ['incoming']);
    if (table === 'beans') await update('photo_webp = i.photo_webp, photo_jpeg = CASE WHEN i.photo_webp IS NULL THEN i.photo_jpeg END', ['photo']);
  }
  await update('updated_at = i.updated_at', ['retimed']);
  await connection.query(`INSERT INTO ${table} SELECT i.* FROM incoming_${table} i JOIN merge_${table} m ON m.id = i.id WHERE m.outcome = 'new'`);
}

/** Keep the IDB snapshot transaction open until SQL commit resolves. This avoids
 * publishing a candidate snapshot if SQL COMMIT fails. An IDB abort after SQL
 * committed is a committed durability warning, preserving the prior snapshot. */
async function commitTransaction(state: Database): Promise<void> {
  const checkWorker = () => { const failure = engineHealth.get(state.db)?.failure; if (failure) throw failure; };
  checkWorker();
  if (!state.snapshots) { await state.connection.query('COMMIT'); return; }
  const buffers = await captureTables(state);
  checkWorker();
  await new Promise<void>((resolve, reject) => {
    const tx = state.snapshots!.transaction('snapshots', 'readwrite');
    const store = tx.objectStore('snapshots');
    let committed = false;
    let commitFailure: unknown;
    let committing: Promise<void> | undefined;
    tx.oncomplete = () => resolve();
    tx.onerror = () => {};
    tx.onabort = () => {
      const runtimeFailure = engineHealth.get(state.db)?.failure;
      if (runtimeFailure) { reject(runtimeFailure); return; }
      void (async () => {
        await committing;
        reject(committed ? new CommittedWriteError(tx.error) : commitFailure ?? tx.error ?? new Error('The backup snapshot could not be saved.'));
      })();
    };
    const keepAlive = () => {
      if (committed || commitFailure) return;
      // A dead SDK can leave COMMIT pending forever. Release the IDB transaction
      // without publishing its candidate, so explicit reopen can read saved data.
      try { checkWorker(); } catch (error) { commitFailure = error; tx.abort(); return; }
      // getKey avoids repeatedly cloning either large Parquet snapshot.
      const request = store.getKey(snapshotKey);
      request.onsuccess = keepAlive;
    };
    const request = store.put(buffers, snapshotKey);
    request.onsuccess = () => {
      try { checkWorker(); } catch (error) { commitFailure = error; tx.abort(); return; }
      keepAlive();
      committing = state.connection.query('COMMIT').then(() => { committed = true; }).catch(error => {
        commitFailure = error;
        try { tx.abort(); } catch { /* Already aborted; onabort awaits this promise. */ }
      });
    };
  });
}

export function previewBackupData(files: ImportFile[], counts: TableCounts, legacyPhotos = false, legacyText = false): Promise<ImportPreview> {
  return processImport(files, { counts, legacyText, legacyPhotos }) as Promise<ImportPreview>;
}
export function mergeBackupData(files: ImportFile[], counts: TableCounts, preview: ImportPreview, legacyPhotos = false, legacyText = false, choice: MergeChoice = 'latest'): Promise<ImportResult | ImportPreview> {
  return processImport(files, { counts, preview, legacyText, legacyPhotos }, false, false, choice);
}

export function replaceBackupData(files: ImportFile[], counts: TableCounts, preview: ImportPreview, legacyPhotos = false, legacyText = false): Promise<ImportResult | ImportPreview> {
  return processImport(files, { counts, preview, replace: true, legacyText, legacyPhotos });
}

/** Cloud recovery can only add to the unchanged, successfully read empty collection. */
export function recoverEmptyBackup(files: ImportFile[], counts: TableCounts, revision: number, signal: AbortSignal, onCommit?: () => void, legacyPhotos = false, legacyText = false): Promise<ImportResult> {
  return processImport(files, { counts, legacyText, legacyPhotos, empty: { revision, signal, onCommit } }) as Promise<ImportResult>;
}

/** Temporary Drive diagnostic: exercise restore staging and exact comparisons,
 * then ROLLBACK. Never update records, snapshots, revision or recovery copies. */
export function verifyDriveRoundTrip(files: ImportFile[], counts: TableCounts, revision: number, signal: AbortSignal, legacyPhotos = false, legacyText = false): Promise<ImportResult> {
  return processImport(files, { counts, legacyText, legacyPhotos, verify: { revision, signal } }) as Promise<ImportResult>;
}

/** Merge by primary key. All selected files and their durable snapshot succeed together. */
export function importData(files: ImportFile[], options: { preserveLegacyPhotos?: boolean; preserveLegacyText?: boolean; choice?: MergeChoice } = {}): Promise<ImportResult> {
  return processImport(files, undefined, options.preserveLegacyPhotos, options.preserveLegacyText, options.choice) as Promise<ImportResult>;
}
function processImport(files: ImportFile[], archive?: { legacyText?: boolean; legacyPhotos?: boolean; counts: TableCounts; preview?: ImportPreview; replace?: boolean; empty?: { revision: number; signal: AbortSignal; onCommit?: () => void }; verify?: { revision: number; signal: AbortSignal } }, preserveLegacyPhotos = false, preserveLegacyText = false, choice: MergeChoice = 'latest'): Promise<ImportResult | ImportPreview> {
  return withDatabase(async (state) => {
    if (archive?.empty) {
      archive.empty.signal.throwIfAborted();
      const [local] = await queryRows<TableCounts>(state.connection, `SELECT
        (SELECT count(*)::INTEGER FROM beans) AS beans,
        (SELECT count(*)::INTEGER FROM brew_sessions) AS brew_sessions`);
      if (collectionRevision !== archive.empty.revision || !local || local.beans !== 0 || local.brew_sessions !== 0) {
        throw new ImportDataError('Your collection changed during Drive recovery. Nothing was imported. Save a local backup and try again with an empty collection.');
      }
    }
    if (!files.length) throw new ImportDataError('Choose at least one file.');
    const targets = files.map(file => file.target);
    if (new Set(targets).size !== targets.length ||
      (targets.includes('combined') && files.length !== 1) ||
      targets.some(target => !['beans', 'brew_sessions', 'combined'].includes(target))) {
      throw new ImportDataError('Choose either a combined file or one file per table.');
    }
    const { connection, db } = state;
    const paths: string[] = [];
    await connection.query('BEGIN TRANSACTION');
    let counts: ImportResult;
    const importedOptional = { beans: new Set<string>(), brew_sessions: new Set<string>() };
    try {
      for (const table of tables) {
        await connection.query(`CREATE TEMP TABLE incoming_${table} AS SELECT * FROM ${table} WHERE false`);
      }
      for (const file of files) {
        const format = file.name.split('.').pop()?.toLowerCase();
        if (format !== 'csv' && format !== 'parquet') throw new ImportDataError('Files must end in .csv or .parquet.');
        const path = `import-${crypto.randomUUID()}.${format}`;
        paths.push(path);
        // registerFileBuffer transfers ownership to the worker; preserve the caller's bytes for retries.
        await db.registerFileBuffer(path, new Uint8Array(file.data));
        const reader = format === 'parquet' ? `read_parquet('${path}')`
          : `read_csv_auto('${path}', header = true, all_varchar = true, sample_size = -1,
              nullstr = '\\N', allow_quoted_nulls = false)`;
        await connection.query(`CREATE TEMP TABLE incoming_file AS SELECT * FROM ${reader}`);
        const columns = await queryRows<{ name: string }>(connection, 'PRAGMA table_info(incoming_file)');
        if (archive) {
          if (file.target === 'combined' || format !== 'parquet') throw new ImportDataError('A backup needs two Parquet tables.');
          const schema = await queryRows<{ column_name: string; column_type: string }>(connection, 'DESCRIBE incoming_file');
          const actual = JSON.stringify(schema.map(c => [c.column_name, c.column_type]));
          // Format 6 has every column; format 5 lacks updated_at; format 4 also lacks
          // archived_at; formats 1–3 also lack photo_webp. All have photo_jpeg.
          const accepted = schemaShapes(file.target).filter(shape => file.target !== 'beans' || shape.some(([name]) => name === 'photo_jpeg'));
          if (!accepted.some(shape => JSON.stringify(shape) === actual)) {
            throw new ImportDataError(`The ${file.target} Parquet schema does not match backup version 1.`);
          }
        }
        const expected = file.target === 'combined' ? [...combinedBeanNames, ...combinedSessionNames]
          : Object.keys(ioSchema[file.target]);
        const sourceName = (table: typeof tables[number], key: string) => file.target !== 'combined' ? key
          : table === 'beans' ? `bean_${key}` : key === 'id' ? 'session_id' : key;
        const optionalSources: string[] = [];
        for (const table of tables) {
          if (file.target !== 'combined' && file.target !== table) continue;
          for (const name of optionalColumns[table]) {
            optionalSources.push(sourceName(table, name));
            if (columns.some(column => column.name === sourceName(table, name))) importedOptional[table].add(name);
          }
        }
        const requiredColumns = expected.filter(key => !optionalSources.includes(key));
        if (requiredColumns.some(key => !columns.some(column => column.name === key)) || columns.some(column => !expected.includes(column.name))) {
          throw new ImportDataError(`The ${file.target} file has unexpected columns. Use a CoffeeOS export with its original headers.`);
        }
        if (file.target === 'combined') {
          const [invalid] = await queryRows<{ count: number }>(connection,
            `SELECT CAST(count(*) AS INTEGER) AS count FROM incoming_file WHERE session_id IS NULL AND
              (${combinedSessionNames.slice(1).filter(key => columns.some(column => column.name === key)).map(key => `"${key}" IS NOT NULL`).join(' OR ')})`);
          if (invalid!.count) throw new ImportDataError('Some combined rows have session values without a session ID.');
        }
        for (const table of tables) {
          if (file.target !== 'combined' && file.target !== table) continue;
          const projection = Object.entries(ioSchema[table]).map(([key, type]) =>
            optionalColumns[table].includes(key) && !importedOptional[table].has(key)
              ? `NULL::${type} AS "${key}"` : `CAST("${sourceName(table, key)}" AS ${type}) AS "${key}"`).join(', ');
          const filter = file.target === 'combined' && table === 'brew_sessions' ? 'WHERE session_id IS NOT NULL' : '';
          const distinct = file.target === 'combined' && table === 'beans' ? 'DISTINCT ' : '';
          await connection.query(`INSERT INTO incoming_${table} SELECT ${distinct}${projection} FROM incoming_file ${filter}`);
        }
        await connection.query('DROP TABLE incoming_file');
      }
      if (archive && importedOptional.beans.has('updated_at') !== importedOptional.brew_sessions.has('updated_at')) {
        throw new ImportDataError('The two Parquet tables belong to different backup versions.');
      }
      // Reject ambiguous keys and malformed values before touching either live table.
      let legacyText = false;
      for (const table of tables) {
        const invalidValues = Object.entries(ioSchema[table]).filter(([, type]) => ['DATE', 'TIMESTAMP', 'DOUBLE'].includes(type))
          .map(([key, type]) => `("${key}" IS NOT NULL AND (NOT isfinite("${key}")${type === 'DOUBLE' ? ''
            : ` OR "${key}" < ${type} '0001-01-01' OR "${key}" >= ${type} '10000-01-01'`}))`);
        const required = table === 'beans' ? ['id', 'name', 'created_at'] : ['id', 'bean_id', 'brewed_at'];
        const invalid = [...required.map(key => `"${key}" IS NULL`), "length(trim(id)) = 0", ...invalidValues];
        invalid.push(table === 'beans' ? 'length(trim(name)) = 0' : 'length(trim(bean_id)) = 0');
        const [row] = await queryRows<{ invalid: number; duplicates: number; legacy: number }>(connection,
          `SELECT CAST(count(*) FILTER (WHERE ${invalid.join(' OR ')}) AS INTEGER) AS invalid,
            CAST(count(*) - count(DISTINCT id) AS INTEGER) AS duplicates,
            count(*) FILTER (WHERE ${blankRequiredText(table)})::INTEGER AS legacy FROM incoming_${table}`);
        legacyText ||= row!.legacy > 0;
        if (row!.invalid || row!.duplicates) throw new ImportDataError(`The ${table} file contains invalid values or duplicate IDs.`);
      }
      if (legacyText && !(archive?.legacyText || preserveLegacyText)) {
        throw new ImportDataError('Required names and IDs cannot contain only whitespace. For a historical CSV/Parquet backup, enable preservation of legacy whitespace fields to retain their original values.');
      }
      const photos = await queryRows<{ photo_jpeg: string }>(connection, 'SELECT photo_jpeg FROM incoming_beans WHERE photo_jpeg IS NOT NULL');
      const webpPhotos = await queryRows<{ photo_webp: string }>(connection, 'SELECT photo_webp FROM incoming_beans WHERE photo_webp IS NOT NULL');
      if (webpPhotos.some(row => !isValidWebPPhoto(row.photo_webp))) throw new ImportDataError('The beans file contains an invalid WebP photo.');
      const legacyPhotos = photos.some(row => !isValidJPEGPhoto(row.photo_jpeg));
      if (photos.some(row => !row.photo_jpeg.startsWith('data:image/jpeg;base64,') || !isBeanPhoto(row.photo_jpeg)) || (legacyPhotos && !(archive?.legacyPhotos || preserveLegacyPhotos))) throw new ImportDataError('The beans file contains an invalid JPEG photo. For a historical CSV/Parquet backup, enable preservation of damaged legacy photos to retain the original bytes.');
      const [orphans] = await queryRows<{ count: number }>(connection,
        `SELECT CAST(count(*) AS INTEGER) AS count FROM incoming_brew_sessions s
          WHERE ${archive ? '' : 'NOT EXISTS (SELECT 1 FROM beans b WHERE b.id = s.bean_id) AND '}NOT EXISTS (SELECT 1 FROM incoming_beans b WHERE b.id = s.bean_id)`);
      if (orphans!.count) throw new ImportDataError('Some sessions refer to missing beans. Include their beans file in this import.');
      // Only "Keep latest changes" depends on what this browser can show. Confirming an override
      // or a replacement never waits for the decoder, unless a changed collection needs a new
      // preview, which also shows the default choice.
      const exact = choice === 'backup' || Boolean(archive?.replace);
      const outdated = Boolean(archive?.preview) && archive!.preview!.revision !== collectionRevision;
      await connection.query('CREATE TEMP TABLE incoming_usable_photos (id VARCHAR)');
      const skippedPhotos = exact && !outdated ? null : await findUsablePhotos(connection);
      // Merges never compare or write a column the file lacks. Both photo columns describe
      // one photo, though: a file from before WebP says which photo a bean had.
      const hasPhotos = importedOptional.beans.has('photo_jpeg') || importedOptional.beans.has('photo_webp');
      const compared = (table: typeof tables[number]) => Object.keys(ioSchema[table]).filter(key => key !== 'id' && key !== 'updated_at' &&
        (!optionalColumns[table].includes(key) || importedOptional[table].has(key) || (hasPhotos && ['photo_jpeg', 'photo_webp'].includes(key))));
      const [result] = await queryRows<TableCounts>(connection,
        `SELECT CAST((SELECT count(*) FROM incoming_beans) AS INTEGER) AS beans,
          CAST((SELECT count(*) FROM incoming_brew_sessions) AS INTEGER) AS brew_sessions`);
      counts = result!;
      if (archive && tables.some(table => counts[table] !== archive.counts[table])) throw new ImportDataError('Backup row counts do not match its tables.');

      const merged = {} as Record<typeof tables[number], MergeCounts>;
      let additions = 0, overwrites = 0;
      for (const table of tables) {
        const plan = await planMerge(connection, table, compared(table));
        const [remaining] = await queryRows<{ count: number }>(connection,
          `SELECT count(*)::INTEGER AS count FROM ${table} e WHERE NOT EXISTS (SELECT 1 FROM incoming_${table} i WHERE i.id = e.id)`);
        merged[table] = { new: plan.new, updated: plan.incoming + plan.photo, kept: plan.device, unchanged: plan.unchanged + plan.retimed, localOnly: remaining!.count };
        additions += plan.new;
        overwrites += appliedCounts(merged[table], choice).updated + plan.retimed;
      }
      if (archive) {
        const preview = { revision: collectionRevision, ...(importedOptional.beans.has('photo_webp') ? { webpSchema: true } : {}),
          ...(importedOptional.beans.has('archived_at') ? { archivedSchema: true } : {}), ...(importedOptional.beans.has('updated_at') ? { editTimeSchema: true } : {}),
          ...(legacyText ? { legacyText: true } : {}), ...(legacyPhotos ? { legacyPhotos: true } : {}), ...(skippedPhotos ? { skippedPhotos } : {}), ...merged } as ImportPreview;
        if (archive.verify) {
          archive.verify.signal.throwIfAborted();
          const [local] = await queryRows<TableCounts>(connection, `SELECT
            (SELECT count(*)::INTEGER FROM beans) AS beans,
            (SELECT count(*)::INTEGER FROM brew_sessions) AS brew_sessions`);
          let same = collectionRevision === archive.verify.revision && Boolean(local);
          for (const table of tables) {
            // Unlike a merge, an exact copy also has the same edit times.
            const columns = [...compared(table), ...(importedOptional[table].has('updated_at') ? ['updated_at'] : [])];
            const [match] = await queryRows<{ count: number }>(connection,
              `SELECT count(*)::INTEGER AS count FROM incoming_${table} i JOIN ${table} e ON e.id = i.id WHERE NOT ${differs(columns)}`);
            same &&= local![table] === counts[table] && match!.count === counts[table];
          }
          if (!same) throw new ImportDataError('Round-trip comparison stopped: local records changed or differ from the downloaded backup. No local records were written.');
          await connection.query('ROLLBACK');
          return counts;
        }
        if (!archive.empty && (!archive.preview || comparable(preview, exact) !== comparable(archive.preview, exact))) {
          await connection.query('ROLLBACK');
          return preview;
        }
      }
      if (!archive?.replace && choice === 'latest' && skippedPhotos) counts.skippedPhotos = skippedPhotos;
      if (!archive?.replace) counts.applied = { beans: appliedCounts(merged.beans, choice), brew_sessions: appliedCounts(merged.brew_sessions, choice) };
      if (!archive?.replace && additions + overwrites === 0) {
        await connection.query('ROLLBACK');
        return counts;
      }
      // Nothing is imported unless this copy is saved. An override keeps one for every file type.
      if (archive?.replace || choice === 'backup' || (archive && overwrites > 0)) await retainImportRecovery(state);
      if (archive?.replace) {
        // The installed DuckDB retains a reverse FK under bean_delete_sessions
        // after deleteBean renames that table. Recreate/drop an EMPTY constraint
        // holder to remove that stale catalog dependency within this transaction.
        // CREATE intentionally fails if an unexpected table already uses the name.
        // Both replacement tables retain their exact constraints and column order.
        await connection.query(`CREATE TABLE bean_delete_sessions ${brewSessionDefinition}`);
        await connection.query('DROP TABLE bean_delete_sessions');
        await connection.query('DROP TABLE brew_sessions');
        await connection.query('DROP TABLE beans');
        await connection.query(`CREATE TABLE beans ${beanDefinition}`);
        await connection.query('INSERT INTO beans SELECT * FROM incoming_beans');
        await connection.query(`CREATE TABLE brew_sessions ${brewSessionDefinition}`);
        await connection.query('INSERT INTO brew_sessions SELECT * FROM incoming_brew_sessions');
      } else for (const table of tables) await applyMerge(connection, table, compared(table), choice);
      for (const table of tables) {
        await connection.query(`DROP TABLE incoming_${table}`);
        await connection.query(`DROP TABLE merge_${table}`);
      }
      await connection.query('DROP TABLE incoming_usable_photos');
      archive?.empty?.signal.throwIfAborted();
      archive?.empty?.onCommit?.();
      await commitTransaction(state);
    } catch (error) {
      if (error instanceof CommittedWriteError) { collectionRevision++; throw error; }
      if (error instanceof DatabaseRuntimeError) throw error;
      await connection.query('ROLLBACK');
      throw error;
    } finally {
      for (const path of paths) {
        try { await db.dropFile(path); } catch (error) { console.warn('Could not release import buffer.', error); }
      }
    }
    await flushCommitted(state);
    return counts;
  });
}
