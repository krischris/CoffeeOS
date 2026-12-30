// Transfer deadlines and upload retry budget of the real Drive client, in Node with
// mocked time and transport. No browser, Google access, database or archive code.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import test, { after, mock } from 'node:test';
import { rolldown } from 'rolldown';

globalThis.location ??= new URL('http://localhost/CoffeeOS/');
const directory = await mkdtemp(join(tmpdir(), 'coffeeos-drive-'));
after(() => rm(directory, { recursive: true, force: true }));
// These modules need a browser; the client only takes hashing and limits from them.
const stubs = {
  './db': 'export const captureDriveSnapshot=0,hashBackupContents=0,recoverEmptyBackup=0,getStorageMode=0,verifyDriveRoundTrip=0;',
  './backups': `export {sha256} from ${JSON.stringify(resolve('src/hash.ts'))};export {backupLimits} from ${JSON.stringify(resolve('src/backupContract.ts'))};
    export const packageBackup=0,prepareBackup=0,preservesLegacyPhotos=0,preservesLegacyText=0,unpackBackup=0;`,
};
const bundle = await rolldown({ input: resolve('src/drive.ts'), plugins: [{ name: 'browser-only-modules',
  resolveId: id => stubs[id] ? '\0' + id : undefined, load: id => id[0] === '\0' ? stubs[id.slice(1)] : undefined }] });
await bundle.write({ file: join(directory, 'drive.mjs'), format: 'esm' });
await bundle.close();
const { DriveClient, DriveError } = await import(pathToFileURL(join(directory, 'drive.mjs')));

const account = { token: 'fake', expiresAt: Number.MAX_SAFE_INTEGER, sub: 'fake', email: 'test@example.invalid' };
const json = value => new Response(JSON.stringify(value));
const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(done => setImmediate(done)); };
const digest = async bytes => Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
/** Mock timers do not cover AbortSignal.timeout, so route it through the mocked setTimeout. */
function fakeTime(t) {
  mock.timers.enable({ apis: ['setTimeout'] });
  const timeout = AbortSignal.timeout;
  AbortSignal.timeout = ms => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
    return controller.signal;
  };
  t.after(() => { AbortSignal.timeout = timeout; mock.timers.reset(); });
}
/** A download that delivers one part per 10 seconds, then falls silent when `parts` run out. */
async function download(parts, sent = parts) {
  const bytes = crypto.getRandomValues(new Uint8Array(parts * 4)), hash = await digest(bytes), controller = new AbortController();
  let stream, requests = 0, outcome;
  const client = new DriveClient(account, controller.signal, async (_url, { signal }) => {
    requests++;
    return new Response(new ReadableStream({ start(c) { stream = c; signal.addEventListener('abort', () => c.error(signal.reason), { once: true }); } }));
  });
  const done = client.download({ id: 'file', createdTime: '2026-01-01T00:00:00Z', size: String(bytes.length), sha256Checksum: hash,
    appProperties: { coffeeosKind: 'snapshot-v1', backupId: 'backup', archiveSha256: hash } })
    .then(value => { outcome = { value }; }, error => { outcome = { error }; });
  for (let i = 0; i < sent && !outcome; i++) {
    await flush();
    mock.timers.tick(10_000);
    await flush();
    if (!outcome) stream.enqueue(bytes.slice(i * 4, i * 4 + 4));
  }
  await flush();
  if (sent === parts && !outcome) stream.close();
  return { bytes, controller, done, get outcome() { return outcome; }, get requests() { return requests; } };
}

test('a progressing download may take longer than a minute and keeps exact bytes', async t => {
  fakeTime(t);
  const run = await download(30); // 300 seconds
  await run.done;
  assert.equal(run.outcome.error, undefined);
  assert.deepEqual(run.outcome.value, run.bytes);
  assert.equal(run.requests, 1);
  mock.timers.tick(600_000); // A finished transfer leaves no deadline behind.
});

test('a silent download stops after a minute with a retryable Drive message', async t => {
  fakeTime(t);
  const run = await download(30, 12);
  mock.timers.tick(59_000); await flush();
  assert.equal(run.outcome, undefined, 'one minute of silence is allowed');
  mock.timers.tick(1_000); await flush();
  assert.ok(run.outcome.error instanceof DriveError);
  assert.match(run.outcome.error.message, /Download selected backup.*collection is kept/);
});

test('cancelling a download still rejects with the cancellation', async t => {
  fakeTime(t);
  const run = await download(30, 2);
  const reason = new Error('Cancelled');
  run.controller.abort(reason); await run.done;
  assert.equal(run.outcome.error, reason);
});

/** Lost chunks never reach the server; `lose(chunk, attempt)` decides which ones. */
async function upload(chunks, lose) {
  const mib = 1024 * 1024, data = new Uint8Array(chunks * mib), attempts = new Map();
  let confirmed = 0, posts = 0, properties;
  const remote = () => ({ id: 'done', createdTime: '2026-01-01T00:00:00Z', size: String(data.length), sha256Checksum: properties.archiveSha256, appProperties: properties });
  const client = new DriveClient(account, new AbortController().signal, async (url, init = {}) => {
    if (init.method === 'POST') {
      posts++; properties = JSON.parse(init.body).appProperties;
      return new Response(null, { headers: { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=fake' } });
    }
    if (init.method === 'PUT') {
      if (init.body) {
        const chunk = confirmed / mib, attempt = attempts.get(chunk) ?? 0;
        assert.ok(init.headers['Content-Range'].startsWith(`bytes ${confirmed}-`), 'resumes at the confirmed offset');
        attempts.set(chunk, attempt + 1);
        if (lose(chunk, attempt)) throw new TypeError('Injected network loss');
        confirmed += init.body.size;
      }
      return confirmed < data.length ? new Response(null, { status: 308, headers: confirmed ? { Range: `bytes=0-${confirmed - 1}` } : {} }) : json(remote());
    }
    return new URL(url).searchParams.has('q') ? json({ files: [] }) : json(remote());
  });
  let outcome;
  void client.upload('folder', data, 'backup', 'test.coffeeos').then(value => { outcome = { value }; }, error => { outcome = { error }; });
  for (let i = 0; i < 200 && !outcome; i++) { await flush(); mock.timers.tick(5_000); }
  return { ...outcome, posts, attempts };
}

test('separate network losses do not exhaust one upload', async t => {
  fakeTime(t);
  const result = await upload(12, (chunk, attempt) => chunk % 2 === 0 && attempt === 0);
  assert.equal(result.error, undefined);
  assert.equal(result.value.id, 'done');
  assert.equal(result.posts, 1);
});

test('a chunk gets three retries, then the upload stops without a second archive', async t => {
  fakeTime(t);
  assert.equal((await upload(3, (chunk, attempt) => chunk === 1 && attempt < 3)).error, undefined);
  const stuck = await upload(3, chunk => chunk === 1);
  assert.match(stuck.error.message, /unconfirmed/);
  assert.equal(stuck.attempts.get(1), 4);
  assert.equal(stuck.posts, 1);
});
