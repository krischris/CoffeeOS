import assert from 'node:assert/strict';

const helpers = String.raw`
  const db=await getDB();
  const check=(value,message)=>{if(!value)throw Error(message);};
  const store=await new Promise((resolve,reject)=>{const r=indexedDB.open('coffeos-snapshots',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const write=action=>new Promise((resolve,reject)=>{const tx=store.transaction('snapshots','readwrite');action(tx.objectStore('snapshots'));tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});
  const state=async()=>JSON.stringify({beans:await db.getBeans(),sessions:await db.getBrewSessions()});
  const failure=()=>db.initDB().then(()=>null,error=>String(error));`;

/** REV-20261230-01-F2: one undecodable JPEG must not block every record; retries add no copies. */
export async function checkUnreadablePhoto({evaluate}) {
  const result = await evaluate(helpers + String.raw`
    // Valid start/end markers and canonical base64, but no image data to decode.
    const unreadable='data:image/jpeg;base64,'+btoa(String.fromCharCode(0xff,0xd8,0xff,0xe0,1,2,3,4,0xff,0xd9));
    const canvas=document.createElement('canvas');canvas.width=32;canvas.height=24;
    const good=await db.addBean({name:'Readable photo',photo_jpeg:canvas.toDataURL('image/jpeg')});
    const bad=await db.addBean({name:'Unreadable photo',photo_jpeg:unreadable});
    const before=(await db.listImportRecoveries()).length;
    await db.closeDB();await write(records=>records.delete('photo-webp-migration-v1'));
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=()=>null;
    const failures=[];
    try{for(let i=0;i<3;i++)failures.push(await failure());}finally{HTMLCanvasElement.prototype.getContext=context;}
    check(failures.every(message=>message?.includes('photo upgrade did not finish')),'encoder failures still stop startup for a retry');
    await db.initDB();
    const copies=(await db.listImportRecoveries()).length-before;
    const read=async id=>(await db.getBeans()).find(bean=>bean.id===id);
    const notices=[db.getPhotoMigrationNotice()];
    const migrated=[await read(good.id),await read(bad.id)];
    const after=await state();await db.closeDB();await db.initDB();
    notices.push(db.getPhotoMigrationNotice());
    const stable=await state()===after;
    await db.deleteBean(good.id);await db.deleteBean(bad.id);store.close();
    return {copies,stable,notices,converted:Boolean(migrated[0].photo_webp)&&migrated[0].photo_jpeg===null,
      kept:migrated[1].photo_jpeg===unreadable&&migrated[1].photo_webp===null};`);
  assert.equal(result.converted, true, 'readable photo converts beside an unreadable one');
  assert.equal(result.kept, true, 'unreadable photo keeps its original bytes');
  assert.equal(result.copies, 1, 'repeated attempts keep a single recovery of the unchanged collection');
  assert.ok(result.notices.every(notice => notice?.includes('damaged')), 'notice survives a reload');
  assert.equal(result.stable, true);
  console.log('PASS unreadable photo keeps its bytes without blocking startup or repeating recovery copies');
}

/** REV-20261230-01-F5: creation order uses stored microseconds, not the display value. */
export async function checkCreationOrder({evaluate}) {
  const order = await evaluate(helpers + String.raw`store.close();
    const csv='id,name,roast_date,freeze_date,created_at\ncreated-z,Older,\\N,\\N,2026-05-05T00:00:00.123100Z\ncreated-a,Newer,\\N,\\N,2026-05-05T00:00:00.123900Z\n';
    await db.importData([{target:'beans',name:'beans.csv',data:new TextEncoder().encode(csv)}]);
    const ids=(await db.getBeans()).map(bean=>bean.id).filter(id=>id.startsWith('created-'));
    for(const id of ids)await db.deleteBean(id);
    return ids;`);
  assert.deepEqual(order, ['created-a', 'created-z']);
  console.log('PASS beans created within one millisecond list newest first');
}

/** REV-20261230-01-F3. Run last: it empties this disposable OPFS collection. */
export async function checkInterruptedFirstUse({evaluate, mode}) {
  if (mode !== 'opfs') return;
  const result = await evaluate(helpers + String.raw`
    const root=await navigator.storage.getDirectory(),names=['coffeos.db','coffeos.db.wal'],outcomes={};
    // The terminated worker can hold its file locks briefly; retry, then prove the files are blank.
    const remove=async(name,attempts=50)=>{try{await root.removeEntry(name);}catch(error){if(error.name==='NotFoundError')return;if(!attempts)throw error;await new Promise(resolve=>setTimeout(resolve,100));await remove(name,attempts-1);}};
    const size=async name=>(await (await root.getFileHandle(name,{create:true})).getFile()).size;
    const blank=async()=>{await db.closeDB();for(const name of names){await remove(name);check(await size(name)===0,name+' is blank');}await write(records=>records.clear());};
    const outcome=async()=>await failure()??db.getStorageMode()+' '+(await db.getBeans()).length;
    // Closed after creating the files, before DuckDB opened them.
    await blank();outcomes.created=await outcome();
    check(outcomes.created==='opfs 0','blank files from a closed first launch: '+outcomes.created);
    // Closed after DuckDB wrote its header, before any table existed.
    await blank();
    const query=window.__testConnection.prototype.query;
    window.__testConnection.prototype.query=function(sql){if(sql.includes('CREATE TABLE IF NOT EXISTS beans'))throw Error('tab closed');return query.call(this,sql);};
    let interrupted;try{interrupted=await failure();}finally{window.__testConnection.prototype.query=query;}
    check(interrupted?.includes('tab closed'),'first launch was interrupted');
    outcomes.header=[await size(names[0])>0,await outcome()];
    const bean=await db.addBean({name:'First bean'});await db.closeDB();await db.initDB();
    outcomes.persists=(await db.getBeans()).map(value=>value.id).join()===bean.id;
    // Any earlier completed start makes the same blank files a loss, never first use.
    await blank();await write(records=>records.put('opfs','backend-v1'));
    outcomes.recorded=await outcome();
    await blank();await db.initDB();store.close();
    return outcomes;`);
  assert.deepEqual(result.header, [true, 'opfs 0']);
  assert.equal(result.persists, true);
  assert.match(result.recorded, /does not exist/, 'recorded storage is never replaced by an empty database');
  console.log('PASS first launch closed early resumes; recorded blank storage still refuses to open');
}
