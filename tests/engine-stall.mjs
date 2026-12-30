// If the Wasm download is interrupted, DuckDB never answers the page and startup waits. The
// upgrade fixture used to cause this by replacing its service worker (Stage 81). Only a first
// worker that never loaded may reload. Migration, WAL recovery and every other timeout stay failures.
const workerPhase = 'Loading the database worker and Wasm';
export const unstableExitCode = 75;

/** Injected into every build: counts engines, and whether the worker finished loading. */
export const engineTrace = `<script>{const engine=window.__engine={workers:0,loaded:false};const Plain=Worker;
  window.Worker=class extends Plain{constructor(...args){super(...args);engine.workers++;
    this.addEventListener('message',event=>{if(!/PROGRESS|LOG/.test(event.data?.type))engine.loaded=true;});}};}</script>`;

/** `phase` is null in releases that do not report one. */
export function isWorkerLoadStall({firefox, message, engine, phase}) {
  return Boolean(firefox) && /^(Startup timed|Timed) out/.test(message) &&
    engine?.workers === 1 && engine.loaded === false && (phase === null || phase === workerPhase);
}

/** Waits for a start to open the app (`ready`), or to stop with its error (`stopped`).
 * `stalls` collects every start that needed the reload. */
export function createStarts({browser, firefox, build, stalls, log = console.log}) {
  const state = () => browser.sync(`return {engine:window.__engine??null,phase:window.__testDB?.getDatabaseStartupPhase?.()??null};`);
  const once = async wait => {
    try { await wait(); }
    catch (error) {
      const stalled = {message: error.message, ...await state()};
      if (!isWorkerLoadStall({firefox, ...stalled})) throw new Error(`${error.message}\n${JSON.stringify({build: build(), engine: stalled.engine, phase: stalled.phase})}`, {cause: error});
      log(`UNSTABLE START of the ${build()} build: ${JSON.stringify(stalled)}`);
      stalls.push(build());
      await browser.api('/refresh', {});
      await wait();
    }
  };
  return {
    ready: async () => {
      await once(browser.ready);
      const {engine} = await state();
      if (!engine?.loaded) throw new Error(`The engine trace is missing: ${JSON.stringify(engine)}`);
    },
    stopped: () => once(() => browser.waitFor(`document.querySelector('.startup-status[role="alert"]')`)),
  };
}
