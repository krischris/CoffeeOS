// Firefox now and then never loads the database worker after the many failed starts and
// closed pages of the upgrade suite, in released builds and in the current one. Only that
// case may reload. Migration, WAL recovery and every other timeout stay failures.
const workerPhase = 'Loading the database worker and Wasm';
export const unstableExitCode = 75;

/** Injected into every build: counts engines, and whether the worker finished loading. */
export const engineTrace = `<script>{const engine=window.__engine={workers:0,loaded:false};const Plain=Worker;
  window.Worker=class extends Plain{constructor(...args){super(...args);engine.workers++;
    this.addEventListener('message',event=>{if(!/PROGRESS|LOG/.test(event.data?.type))engine.loaded=true;});}};}</script>`;

/** `phase` is null in releases that do not report one. */
export function isWorkerLoadStall({firefox, message, engine, phase}) {
  return Boolean(firefox) && message.startsWith('Startup timed out') &&
    engine?.workers === 1 && engine.loaded === false && (phase === null || phase === workerPhase);
}

/** Wait for a start. `stalls` collects every one that needed the reload. */
export function createReady({browser, firefox, build, stalls, log = console.log}) {
  const state = () => browser.sync(`return {engine:window.__engine??null,phase:window.__testDB?.getDatabaseStartupPhase?.()??null};`);
  return async () => {
    try { await browser.ready(); }
    catch (error) {
      const stalled = {message: error.message, ...await state()};
      if (!isWorkerLoadStall({firefox, ...stalled})) throw error;
      log(`UNSTABLE START of the ${build()} build: ${JSON.stringify(stalled)}`);
      stalls.push(build());
      await browser.api('/refresh', {});
      await browser.ready();
    }
    const {engine} = await state();
    if (!engine?.loaded) throw new Error(`The engine trace is missing: ${JSON.stringify(engine)}`);
  };
}
