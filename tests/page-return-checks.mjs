import assert from 'node:assert/strict';

// Safari can freeze a page that is navigated away from and restore it with Back.
// The frozen page must not block a newly opened CoffeeOS (OPFS) or later overwrite
// records saved there from its own older copy of the collection (IndexedDB).
export async function checkPageReturn({ api, sync, evaluate, ready, state, mode }) {
  const base = await sync('return location.href;');
  const before = await state();
  const add = name => evaluate(`return await (await getDB()).addBean({name:${JSON.stringify(name)}});`);
  const names = async () => (await state()).beans.map(bean => bean.name);
  // Startup finishes only after navigation and, when returning, one reload.
  const settled = async () => { await new Promise(resolve => setTimeout(resolve, 700)); await ready(); };
  const left = await add('Before leaving');
  await api('/url', { url: base + '?opened-again' }); await ready();
  const again = await add('Added after opening again');
  await api('/back', {}); await settled();
  assert.ok((await names()).includes(again.name), 'returning with Back shows records saved meanwhile');
  const returned = await add('Added after returning');
  await api('/url', { url: base + '?opened-later' }); await ready();
  const saved = await names();
  for (const bean of [left, again, returned]) assert.ok(saved.includes(bean.name), `${bean.name} is kept`);
  await evaluate(`const db=await getDB();for(const id of ${JSON.stringify([left.id, again.id, returned.id])})await db.deleteBean(id);`);
  await api('/url', { url: base }); await ready();
  assert.deepEqual(await state(), before);
  console.log('PASS leaving, reopening and returning with Back opens storage and keeps every record', mode);
}
