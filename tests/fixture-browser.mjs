import assert from 'node:assert/strict';
import {firefoxAdapter} from './firefox-upgrade-adapter.mjs';

export async function fixtureBrowser() {
  let session;
  const endpoint = process.env.SAFARI_WEBDRIVER_URL ?? 'http://127.0.0.1:4444';
  const firefoxRequest = process.env.TEST_FIREFOX ? await firefoxAdapter() : null;
  async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
    if (firefoxRequest) return firefoxRequest(path, body, method);
    const response = await fetch(endpoint + path, {
      method, headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    const { value } = await response.json();
    if (!response.ok || typeof value?.error === 'string') throw new Error(JSON.stringify(value));
    return value;
  }
  const api = (path, body, method) => request(`/session/${session}${path}`, body, method);
  const sync = (script) => api('/execute/sync', { script, args: [] });
  const evaluate = (script) => api('/execute/async', {
    script: `const done = arguments[arguments.length - 1];
      (async () => {
        const getDB = async () => window.__testDB;
        const getBackups = async () => window.__testBackups;
        ${script}
      })().then(value => done({ value }), error => done({ error: String(error), stack: error.stack }));`,
    args: [],
  }).then((result) => {
    if (result.error) throw new Error(JSON.stringify(result));
    return result.value;
  });
  async function ready() {
    for (let i = 0; i < 100; i++) {
      const state = await sync(`return { ready: document.querySelector('#app')?.getAttribute('aria-busy') === 'false',
        startupError: document.querySelector('.startup-status[role="alert"]')?.textContent };`);
      if (state.startupError) throw new Error(state.startupError + JSON.stringify(await sync('return window.__startupErrors;')));
      if (state.ready) {
        await sync(`if (!window.__safariErrors) {
          window.__safariErrors = [];
          addEventListener('unhandledrejection', event => window.__safariErrors.push(String(event.reason)));
          addEventListener('error', event => window.__safariErrors.push(event.message));
        }`);
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error('Startup timed out: ' + JSON.stringify(await sync(`return {
      html: document.querySelector('#app')?.innerHTML, isolated: crossOriginIsolated,
      resources: performance.getEntriesByType('resource').map(resource => ({ url: resource.name, duration: resource.duration })),
    };`)));
  }
  async function waitFor(script) {
    for (let i = 0; i < 100; i++) {
      if (await sync(`return Boolean(${script});`)) return;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for ${script}`);
  }
  async function openBeans() {
    await sync(`document.querySelector('#tab-bean-manager').click();`);
    await waitFor(`document.querySelector('.bean-list')?.getAttribute('aria-busy') === 'false'`);
  }
  async function showWindow() {
    await api('/window', {handle:await api('/window')});
    // Switching contexts does not restore a hidden/minimized OS window.
    // Set Window Rect restores it while preserving the test's current geometry.
    await api('/window/rect', await api('/window/rect'));
    await waitFor('document.visibilityState === "visible"');
  }
  // Safari 27.3 and later select OPFS, but existing Safari collections stay on
  // IndexedDB. Turn an empty first use into the profile such a collection has:
  // its snapshot and backend marker, and no OPFS files.
  async function useBackend(mode) {
    const selected = await evaluate('return (await getDB()).getStorageMode();');
    if (selected !== mode) {
      if (mode !== 'indexeddb') throw new Error(`This browser selected ${selected}, not ${mode}`);
      await evaluate(`const db=await getDB();
        if((await db.getBeans()).length||(await db.getBrewSessions()).length)throw Error('Only an empty collection can move');
        const [beans,brew_sessions]=(await db.exportData('parquet')).map(file=>file.data);
        await db.closeDB();
        const store=await new Promise((resolve,reject)=>{const r=indexedDB.open('coffeos-snapshots',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
        await new Promise((resolve,reject)=>{const tx=store.transaction('snapshots','readwrite');const records=tx.objectStore('snapshots');
          records.put({beans,brew_sessions},'tables-v1');records.put('indexeddb','backend-v1');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
        store.close();
        const root=await navigator.storage.getDirectory();
        for(const name of ['coffeos.db','coffeos.db.wal'])for(let attempt=0;;attempt++){
          try{await root.removeEntry(name);break;}
          catch(error){if(error.name==='NotFoundError')break;if(attempt===50)throw error;await new Promise(resolve=>setTimeout(resolve,100));}
        }
        await db.initDB();`);
    }
    assert.equal(await evaluate('return (await getDB()).getStorageMode();'), mode);
  }
  return {request, api, sync, evaluate, ready, waitFor, openBeans, showWindow, useBackend,
    async open(base) {
      session = (await request('/session', {capabilities:{alwaysMatch:{browserName:'safari'}}})).sessionId;
      await api('/timeouts', {script:120_000, pageLoad:45_000});
      await api('/url', {url:base}); await ready();
    },
    async close() {if (session) {await api('', undefined, 'DELETE'); session = undefined;}}
  };
}
