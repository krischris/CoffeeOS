import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Runs the real worker source against in-memory caches and a scripted network.
// tests/offline-browser.mjs covers the generated worker in actual browsers.
const template = readFileSync('public/coi-serviceworker.js', 'utf8');
const scope = 'https://coffee.test/CoffeeOS/';
const prefix = 'coffeeos-shell:' + scope + ':';
const sha = data => createHash('sha256').update(data).digest('hex');
const engineFiles = {
  'assets/eh.wasm': ['eh', 'E'.repeat(5000)], 'assets/eh.worker.js': ['eh', 'eh worker'], 'assets/eh/parquet.wasm': ['eh', 'P'.repeat(900)],
  'assets/mvp.wasm': ['mvp', 'M'.repeat(6000)], 'assets/mvp.worker.js': ['mvp', 'mvp worker'], 'assets/mvp/parquet.wasm': ['mvp', 'Q'.repeat(800)],
};
const ehPaths = Object.keys(engineFiles).filter(path => engineFiles[path][0] === 'eh');

function makeBuild(index, changes = {}) {
  const contents = { 'index.html': index, 'icon.svg': '<svg/>', 'assets/app.js': 'app', ...Object.fromEntries(Object.entries(engineFiles).map(([path, [, text]]) => [path, text])), ...changes };
  const files = Object.entries({ ...contents, 'coi-serviceworker.js': template })
    .map(([path, text]) => ({ path, hash: sha(text), size: Buffer.byteLength(text), engine: engineFiles[path]?.[0] }));
  const offlineBuild = { id: sha(JSON.stringify(files)), files };
  const worker = template.replace('const offlineBuild = null;', `const offlineBuild = ${JSON.stringify(offlineBuild)};`);
  return { id: offlineBuild.id, name: prefix + offlineBuild.id, worker, contents: { ...contents, 'coi-serviceworker.js': worker } };
}

function fakeCaches() {
  const stores = new Map();
  const faults = { put: null };
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name);
    return {
      async match(url) { return entries.has(String(url)) ? new Response(entries.get(String(url))) : undefined; },
      async put(url, response) { const bytes = new Uint8Array(await response.arrayBuffer()); faults.put?.(String(url)); entries.set(String(url), bytes); },
      async delete(url) { return entries.delete(String(url)); },
      async keys() { return [...entries.keys()].map(url => ({ url })); },
    };
  };
  return { stores, faults, api: { open, keys: async () => [...stores.keys()], has: async name => stores.has(name), delete: async name => stores.delete(name) } };
}

/** `respond(path)` may override a response; returning undefined serves the build. */
function start(build, storage, { respond = () => undefined, wasm = WebAssembly, timeScale = 1, registration = {} } = {}) {
  const listeners = {}, requests = [], load = { active: 0, peak: 0 };
  const self = { registration: Object.assign(registration, { scope }), clients: { claim: async () => {} }, skipWaiting() {}, addEventListener: (type, listener) => { listeners[type] = listener; } };
  const fetch = async request => {
    const path = request.url.slice(scope.length);
    requests.push(path);
    load.peak = Math.max(load.peak, ++load.active);
    try {
      await new Promise(done => setTimeout(done, 2));
      return await respond(path, request) ?? new Response(build.contents[path]);
    } finally { load.active--; }
  };
  new Function('self', 'caches', 'fetch', 'WebAssembly', 'setTimeout', build.worker)(self, storage.api, fetch, wasm, (run, delay) => setTimeout(run, delay * timeScale));
  const dispatch = async (type, event = {}) => { let work; listeners[type]({ ...event, waitUntil: promise => { work = promise; } }); await work; };
  return {
    requests, load,
    install: () => dispatch('install'),
    activate: () => dispatch('activate'),
    async status() { let reply; await dispatch('message', { data: { type: 'offline-status' }, ports: [{ postMessage: value => { reply = value; } }] }); return reply.ready; },
    async get(path) { let response; listeners.fetch({ request: new Request(scope + path), respondWith: value => { response = value; } }); return response; },
  };
}
const saved = (storage, build) => [...storage.stores.get(build.name)?.keys() ?? []].map(url => url.slice(scope.length)).sort();
const without = engine => path => engineFiles[path]?.[0] !== engine;
const complete = (build, unused = 'mvp') => [...Object.keys(build.contents).filter(without(unused)), '.offline-ready'].sort();

test('prepares only the engine DuckDB selects, in parallel and largest first', async () => {
  const build = makeBuild('one'), storage = fakeCaches(), worker = start(build, storage);
  await worker.install();
  assert.deepEqual(saved(storage, build), complete(build));
  assert.equal(worker.requests[0], 'coi-serviceworker.js', 'fixture worker is the largest file');
  assert.equal(worker.requests[1], 'assets/eh.wasm');
  assert.equal(worker.load.peak, 4);
  assert.equal(await worker.status(), true);
  // The other engine stays available online as a hash-checked fallback.
  assert.equal(await (await worker.get('assets/mvp.worker.js')).text(), 'mvp worker');
});

test('a browser without Wasm exceptions prepares the MVP engine instead', async () => {
  const build = makeBuild('one'), storage = fakeCaches(), worker = start(build, storage, { wasm: { validate: () => false } });
  await worker.install();
  assert.deepEqual(saved(storage, build), complete(build, 'eh'));
  assert.equal(await worker.status(), true);
});

test('the engine probe is identical to the installed DuckDB runtime', () => {
  const probe = /WebAssembly\.validate\(new Uint8Array\(\s*\[([\d,]+)\]/.exec(template)[1];
  const duckdb = readFileSync('node_modules/@duckdb/duckdb-wasm/dist/duckdb-browser.mjs', 'utf8');
  assert.ok(duckdb.includes(`WebAssembly.validate(new Uint8Array([${probe}]))`), 'DuckDB changed its feature probe; update the worker');
});

test('an update downloads only changed files and keeps the previous shell complete', async () => {
  const storage = fakeCaches(), first = makeBuild('one'), next = makeBuild('two');
  await start(first, storage).install();
  const update = start(next, storage);
  await update.install();
  assert.deepEqual(update.requests.sort(), ['coi-serviceworker.js', 'index.html']);
  assert.deepEqual(saved(storage, next), complete(next));
  assert.deepEqual(saved(storage, first), complete(first));
  assert.equal(await (await update.get('index.html')).text(), 'two');
  await update.activate();
  assert.deepEqual([...storage.stores.keys()].sort(), [first.name, next.name].sort());
});

test('saved bytes that do not match the new build are downloaded, never reused', async () => {
  const storage = fakeCaches(), first = makeBuild('one'), next = makeBuild('two');
  await start(first, storage).install();
  storage.stores.get(first.name).set(scope + 'assets/eh.wasm', new TextEncoder().encode('damaged'));
  const update = start(next, storage);
  await update.install();
  assert.ok(update.requests.includes('assets/eh.wasm'));
  assert.equal(await (await update.get('assets/eh.wasm')).text(), engineFiles['assets/eh.wasm'][1]);
});

test('a failed first install keeps verified downloads, stays unready and resumes', async () => {
  for (const [kind, response] of [['missing', () => new Response('', { status: 404 })], ['corrupt', () => new Response('wrong bytes')], ['network', () => { throw new TypeError('offline'); }]]) {
    const build = makeBuild('one'), storage = fakeCaches();
    const failed = start(build, storage, { respond: path => path === 'icon.svg' ? response() : undefined });
    await assert.rejects(failed.install(), undefined, kind);
    assert.ok(saved(storage, build).includes('assets/eh.wasm'), kind);
    assert.ok(!saved(storage, build).includes('.offline-ready'), kind);
    assert.equal(await failed.status(), false, kind);
    const retry = start(build, storage);
    await retry.install();
    assert.ok(retry.requests.includes('icon.svg'), kind);
    for (const path of ehPaths) assert.ok(!retry.requests.includes(path), `${kind}: ${path} was downloaded again`);
    assert.deepEqual(saved(storage, build), complete(build), kind);
  }
});

test('a failed update keeps no duplicate engine and a later build removes the leftovers', async () => {
  const storage = fakeCaches(), first = makeBuild('one'), broken = makeBuild('two', { 'icon.svg': 'new icon' }), next = makeBuild('three');
  await start(first, storage).install();
  await assert.rejects(start(broken, storage, { respond: path => path === 'icon.svg' ? new Response('wrong') : undefined }).install());
  for (const path of ehPaths) assert.ok(!saved(storage, broken).includes(path));
  assert.deepEqual(saved(storage, first), complete(first));
  const update = start(next, storage);
  await update.install(); await update.activate();
  assert.deepEqual([...storage.stores.keys()].sort(), [first.name, next.name].sort());
});

test('full storage releases the candidate and preserves the previous shell', async () => {
  const storage = fakeCaches(), first = makeBuild('one'), next = makeBuild('two');
  await start(first, storage).install();
  storage.faults.put = url => { if (url.endsWith('index.html')) throw new DOMException('full', 'QuotaExceededError'); };
  await assert.rejects(start(next, storage).install(), { name: 'QuotaExceededError' });
  assert.deepEqual([...storage.stores.keys()], [first.name]);
  assert.deepEqual(saved(storage, first), complete(first));
});

// 60 s becomes 300 ms. A body slower than the whole limit must finish while it
// keeps delivering; only silence may end it.
test('slow downloads finish; stalled downloads fail', async () => {
  const body = (parts, delay, end) => request => new Response(new ReadableStream({
    async start(stream) {
      request.signal.addEventListener('abort', () => stream.error(request.signal.reason));
      for (const part of parts) { stream.enqueue(new TextEncoder().encode(part)); await new Promise(done => setTimeout(done, delay)); }
      if (end) stream.close();
    },
  }));
  const engine = engineFiles['assets/eh.wasm'][1];
  const slow = body(Array.from({ length: 10 }, (_, i) => engine.slice(i * 500, (i + 1) * 500)), 60, true);
  const build = makeBuild('one'), storage = fakeCaches();
  const started = performance.now();
  await start(build, storage, { timeScale: 1 / 200, respond: (path, request) => path === 'assets/eh.wasm' ? slow(request) : undefined }).install();
  assert.ok(performance.now() - started > 500, 'the body outlasted the stall limit');
  assert.deepEqual(saved(storage, build), complete(build));

  const stalled = body([engine.slice(0, 500)], 0, false), other = fakeCaches();
  await assert.rejects(start(build, other, { timeScale: 1 / 200, respond: (path, request) => path === 'assets/eh.wasm' ? stalled(request) : undefined }).install(), { name: 'TimeoutError' });
  assert.ok(!saved(other, build).includes('assets/eh.wasm'));
  assert.ok(!saved(other, build).includes('.offline-ready'));
});

/** Pause `build`'s install at index.html, with its other files already saved. */
function pausedInstall(build, storage) {
  let release, reached;
  const paused = new Promise(done => { reached = done; }), gate = new Promise(done => { release = done; });
  const worker = start(build, storage, { respond: async path => { if (path === 'index.html') { reached(); await gate; } } });
  const installed = worker.install();
  installed.catch(() => {});
  return { worker, installed, paused, release };
}

// Closing the last window activates a waiting update while a newer one downloads.
test('activating an update keeps a newer update that is still installing', async () => {
  const storage = fakeCaches(), first = makeBuild('one'), waiting = makeBuild('two'), newest = makeBuild('three');
  await start(first, storage).install();
  const registration = {}, update = start(waiting, storage, { registration });
  await update.install();
  const next = pausedInstall(newest, storage);
  await next.paused;
  registration.installing = {};
  await update.activate();
  next.release(); await next.installed;
  assert.deepEqual(saved(storage, newest), complete(newest));
  assert.equal(await next.worker.status(), true);
  await next.worker.activate();
  assert.deepEqual([...storage.stores.keys()].sort(), [waiting.name, newest.name].sort(), 'the next activation prunes again');
});

test('an install fails and can be retried if its shell was removed meanwhile', async () => {
  // Workers released before this fix still prune installing updates.
  const storage = fakeCaches(), first = makeBuild('one'), next = makeBuild('two');
  await start(first, storage).install();
  const update = pausedInstall(next, storage);
  await update.paused;
  await storage.api.delete(next.name);
  update.release();
  await assert.rejects(update.installed, /removed/);
  assert.deepEqual(saved(storage, first), complete(first));
  const retry = start(next, storage);
  await retry.install();
  assert.deepEqual(saved(storage, next), complete(next));
  assert.equal(await retry.status(), true);
});

/** Page half of the script on a host without isolation headers. */
async function openPage(session, { controller = null, active = { state: 'activated' }, storageDenied = false } = {}) {
  const listeners = {}, page = { reloads: 0, started: false };
  const registration = { active, installing: null, waiting: null, addEventListener() {} };
  const window = { crossOriginIsolated: false, isSecureContext: true, dispatchEvent() {}, location: { reload() { page.reloads++; } } };
  const sessionStorage = { getItem: key => session.get(key) ?? null, removeItem: key => session.delete(key),
    setItem(key, value) { if (storageDenied) throw new DOMException('denied', 'SecurityError'); session.set(key, value); } };
  const navigator = { serviceWorker: { controller, register: async () => registration, addEventListener: (type, listener) => { listeners[type] = listener; } } };
  new Function('window', 'navigator', 'sessionStorage', 'document', 'CustomEvent', 'MessageChannel', 'setTimeout', makeBuild('one').worker)(
    window, navigator, sessionStorage, { currentScript: { src: scope + 'coi-serviceworker.js' } }, class {}, class { port1 = { close() {} }; port2 = {}; }, () => 0);
  window.coffeeosOfflineStartup.then(() => { page.started = true; });
  page.settle = () => new Promise(done => setTimeout(done, 5));
  page.controllerChange = async () => { listeners.controllerchange(); await page.settle(); };
  page.state = () => window.coffeeosOffline.state;
  await page.settle();
  return page;
}

test('a hard reload, which bypasses the worker, restores isolation with one reload', async () => {
  const session = new Map();
  const page = await openPage(session);
  assert.equal(page.reloads, 1);
  assert.equal(page.started, false, 'storage stays closed until the reload');
  // Still not isolated afterwards: report it and start, never loop.
  const again = await openPage(session);
  assert.equal(again.reloads, 0);
  assert.equal(again.state(), 'unavailable');
  assert.equal(again.started, true);
  const denied = await openPage(new Map(), { storageDenied: true });
  assert.equal(denied.reloads, 0);
  assert.equal(denied.started, true);
});

test('a first install still waits for activation and reloads once', async () => {
  const installing = await openPage(new Map(), { active: null });
  assert.equal(installing.reloads, 0);
  assert.equal(installing.started, false);
  await installing.controllerChange();
  assert.equal(installing.reloads, 1);
  // The worker can take control while the requested reload is still pending.
  const activating = await openPage(new Map(), { active: { state: 'activating' } });
  await activating.controllerChange();
  assert.equal(activating.reloads, 1);
  assert.equal(activating.started, false, 'a pending reload must not open storage');
});
