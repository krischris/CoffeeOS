import assert from 'node:assert/strict';

// Safari can freeze a page that is navigated away from and restore it with Back.
// The frozen page must not block a newly opened CoffeeOS (OPFS) or later overwrite
// records saved there from its own older copy of the collection (IndexedDB).
export async function checkPageReturn({ api, sync, evaluate, ready, waitFor, state, mode, faults }) {
  const base = await sync('return location.href;');
  const before = await state();
  const added = [];
  const add = async name => { added.push(await evaluate(`return await (await getDB()).addBean({name:${JSON.stringify(name)}});`)); };
  const keepsEverything = async when => {
    const saved = (await state()).beans.map(bean => bean.id);
    for (const bean of added) assert.ok(saved.includes(bean.id), `${bean.name} is kept ${when}`);
  };
  for (const moment of ['open', 'starting']) {
    if (moment === 'starting') {
      faults.holdStartup = true;
      try { await api('/url', { url: base + '?held' }); await waitFor('window.__startupHeld'); }
      finally { faults.holdStartup = false; }
    } else await add('Before leaving');
    await sync(`sessionStorage.removeItem('page-return');addEventListener('pageshow',event=>sessionStorage.setItem('page-return',event.persisted?'restored':'loaded'));`);
    await api('/url', { url: `${base}?opened-while-${moment}` }); await ready();
    await add(`Added after leaving while ${moment}`);
    await api('/back', {});
    // A restored page reloads once, so let that begin before waiting for startup.
    await new Promise(resolve => setTimeout(resolve, 700)); await ready();
    const restored = await sync(`return sessionStorage.getItem('page-return')==='restored';`);
    if (moment === 'open' && !process.env.TEST_FIREFOX) assert.ok(restored, 'Safari restored the frozen page, so this check exercises it');
    await keepsEverything('after returning');
    await add(`Added after returning while ${moment}`);
    await api('/url', { url: `${base}?opened-later-${moment}` }); await ready();
    await keepsEverything('after opening again');
    console.log('PASS leaving while', moment, 'then reopening and returning keeps every record', { mode, restored });
  }
  await evaluate(`const db=await getDB();sessionStorage.removeItem('page-return');for(const id of ${JSON.stringify(added.map(bean => bean.id))})await db.deleteBean(id);`);
  await api('/url', { url: base }); await ready();
  assert.deepEqual(await state(), before);
}
