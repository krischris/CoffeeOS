import assert from 'node:assert/strict';
import {startFixtureServer} from './fixture-server.mjs';
import {fixtureBrowser} from './fixture-browser.mjs';
import {durableState} from './startup-checks.mjs';
import {createReady, unstableExitCode} from './engine-stall.mjs';
await import('./prepare-bean-upgrade.mjs');
const browser = await fixtureBrowser();
const host = await startFixtureServer('.cache/bean-upgrade', 'previous');
const {faults} = host;
const {api, sync, evaluate, waitFor} = browser;
const stalls = [];
const ready = createReady({browser, firefox:process.env.TEST_FIREFOX, build:() => faults.build, stalls});
faults.traceEngine = true;
const base = 'http://127.0.0.1:5175/CoffeeOS/';
async function checkIsolationWorker() {
  const worker = await fetch(new URL('coi-serviceworker.js', base));
  assert.equal(worker.status, 200);
  assert.match(await worker.text(), /^const offlineBuild = null;$/m, `${faults.build} fault-injection fixture needs an isolation-only worker`);
}
try {
  const response = await fetch(base);
  assert.equal(response.headers.get('Cross-Origin-Opener-Policy'), 'same-origin');
  assert.equal(response.headers.get('Cross-Origin-Embedder-Policy'), 'require-corp');
  await checkIsolationWorker();
  for (const mode of [process.env.TEST_STORAGE_MODE ?? (process.env.TEST_FIREFOX ? 'opfs' : 'indexeddb')]) {
    faults.build = 'previous';
    await browser.open(base);
    await ready();
    await browser.useBackend(mode);
    const seeded = await evaluate(`const db = await getDB();
      const canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;canvas.getContext('2d').fillRect(0,0,16,16);
      const bean = await db.addBean({name: 'Old bean ☕', roast_date:'2025-01-02', freeze_date:null, photo_jpeg:canvas.toDataURL('image/jpeg')});
      const other = await db.addBean({name: 'Keep this bean'});
      const values = {dose_g: 15.123456789, water_g: 0, time_str:'', temp_c:null, grind_um:222.222222222,
        comment:'line one\\nline two ☕', yield_g:null, tds_pct:1.123456789, extraction_pct:null};
      for (const bean_id of [bean.id, bean.id, other.id]) await db.addBrewSession({...values, bean_id});
      // The schema-v1 baseline predates archive/recovery APIs and photo columns.
      // Exercise those features only on builds that actually shipped them.
      const recoveries=[],recoveryHashes=[];
      const original=typeof db.captureDriveSnapshot==='function'?await db.captureDriveSnapshot():null;
      const textCSV='id,name,roast_date,freeze_date,created_at\\n"\\t","\\n",\\\\N,\\\\N,2024-01-02T03:04:05.123456Z\\n';
      await db.importData([{target:'beans',name:'beans.csv',data:new TextEncoder().encode(textCSV)}],{preserveLegacyText:true});
      await db.addBrewSession({...values,bean_id:'\\t'});
      if(original) {
        await db.updateBean(bean.id,{...bean,name:'Old immutable recovery copy'});
        const recoveryFiles=['beans','brew_sessions'].map(target=>({target,name:target+'.parquet',data:original.snapshot.data[target]}));
        // Builds with edit times keep the later edit unless told otherwise; older ones ignore the choice.
        await db.mergeBackupData(recoveryFiles,original.snapshot.counts,await db.previewBackupData(recoveryFiles,original.snapshot.counts),false,false,'backup');
        recoveries.push(...await db.listImportRecoveries());
        if(!recoveries.length)throw Error('Previous build did not retain the overwritten records');
        for(const copy of recoveries)recoveryHashes.push(await db.hashBackupContents((await db.readImportRecovery(copy.key)).data));
      }
      let legacyPhoto=null;
      if('photo_jpeg' in bean) {
        // Current builds reject damaged new uploads; historical import has an
        // explicit preservation path and older builds ignore the extra options.
        const id=crypto.randomUUID();
        const photoCSV='id,name,roast_date,freeze_date,created_at,photo_jpeg\\n'+id+',Previously accepted damaged photo,\\\\N,\\\\N,'+new Date().toISOString()+',"data:image/jpeg;base64,/9j/"\\n';
        await db.importData([{target:'beans',name:'beans.csv',data:new TextEncoder().encode(photoCSV)}],{preserveLegacyPhotos:true});
        legacyPhoto=(await db.getBeans()).find(value=>value.id===id);
        if(legacyPhoto?.photo_jpeg!=='data:image/jpeg;base64,/9j/')throw Error('Previous build did not preserve the damaged historical photo');
      }
      // A build with archived beans also has to keep one archived.
      if('archived_at' in bean)await db.setBeanArchived((await db.addBean({name:'Archived before the upgrade'})).id,true);
      const backups=[];
      for(const format of ['csv','parquet'])backups.push((await db.exportData(format,false)).map((f,i)=>({target:i?'brew_sessions':'beans',name:f.name,data:Array.from(f.data)})));
      return {bean, other, legacyPhoto, backups, recoveries, recoveryHashes, beans:await db.getBeans(), sessions:await db.getBrewSessions()};`);
    console.log('Seeded previous build:',mode,seeded.beans.length,'beans,',seeded.sessions.length,'sessions,',seeded.recoveries.length,'recoveries');
    await evaluate(`await navigator.serviceWorker.register('./coi-serviceworker.js'); await navigator.serviceWorker.ready;`);
    await evaluate(`await (await getDB()).closeDB();`);
    faults.build = 'candidate';
    await checkIsolationWorker();
    // Establish the current isolation-only fixture policy before opening the
    // candidate. This suite's HTML/network faults intentionally bypass shell
    // caching; the offline suite separately exercises waiting production updates.
    await evaluate(`const reg=await navigator.serviceWorker.getRegistration();await reg.update();const worker=reg.installing||reg.waiting;
      if(worker&&worker.state!=='activated')await new Promise(resolve=>worker.addEventListener('statechange',()=>{if(worker.state==='activated')resolve();}));`);
    await api('/url', {url:'about:blank'});
    // Recent previous builds already migrated photos. Inject migration failures
    // only for legacy fixtures that actually require that migration.
    const needsPhotoMigration = seeded.beans.some(bean => !('photo_jpeg' in bean));
    // Every pre-archive build reopens its unchanged storage after a failed archive
    // upgrade: recovery copies precede one combined ALTER, including direct v1/v2 upgrades.
    const predatesArchive = !('archived_at' in seeded.bean);
    // Records of a build without edit times have none to keep, and an upgrade invents none.
    const knowsEditTimes = () => evaluate('return Boolean((await (await getDB()).captureDriveSnapshot()).snapshot.editTimes);');
    const predatesEditTime = !Buffer.from(seeded.backups[0][0].data).toString().split('\n')[0].includes('updated_at');
    // Copies are immutable and kept after a failed attempt, and every copy precedes
    // the combined ALTER. Inject both copy failures before either ALTER failure so
    // each fault meets a copy it still has to write (REV-20261129-01-F1).
    const injected = [
      ...(needsPhotoMigration ? [['failPhotoMigration', 'copy']] : []),
      ...(predatesArchive ? [['failArchiveMigration', 'copy']] : []),
      ...(predatesEditTime ? [['failEditTimeMigration', 'copy']] : []),
      ...(mode === 'opfs' && needsPhotoMigration ? [['failPhotoMigration', 'alter']] : []),
      ...(mode === 'opfs' && predatesArchive ? [['failArchiveMigration', 'alter']] : []),
      ...(mode === 'opfs' && predatesEditTime ? [['failEditTimeMigration', 'alter']] : []),
    ];
    // The upgrade stops, and the previous build still opens every record it had.
    const failUpgrade = async (fault, failure) => {
      faults[fault] = failure;
      await api('/url', {url:base});
      await waitFor(`document.querySelector('.startup-status[role="alert"]')`).catch(async error => {
        const page = await evaluate(`return {mode:(await getDB())?.getStorageMode?.() ?? null,
          status:document.querySelector('.startup-status')?.textContent ?? null,columns:await (await getDB())?.exportData?.('csv').then(files=>new TextDecoder().decode(files[0].data).split('\\n')[0],()=>null)};`).catch(String);
        throw new Error(`${fault} ${failure} fault did not stop startup: ${JSON.stringify(page)}`, {cause:error});
      });
      assert.equal(await evaluate('return (await getDB()).getStorageMode();'), null);
      faults[fault] = '';
      faults.build = 'previous';
      await api('/refresh', {}); await ready();
      assert.deepEqual(await evaluate('const db=await getDB();return {beans:await db.getBeans(),sessions:await db.getBrewSessions()};'), {beans:seeded.beans,sessions:seeded.sessions}, `${fault} ${failure} keeps the previous build working`);
      await evaluate('await (await getDB()).closeDB();');
      await api('/url', {url:'about:blank'});
      faults.build = 'candidate';
    };
    for (const [fault, failure] of injected) await failUpgrade(fault, failure);
    // REV-20261230-06-F1: records saved in the previous build after a failed attempt need a
    // recovery copy of their own; earlier copies stay, and unchanged retries add none.
    const originalBackup = seeded.backups[1];
    const migrationCopies = () => evaluate(`const db=await getDB();
      const store=await new Promise((resolve,reject)=>{const r=indexedDB.open('coffeos-snapshots',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const records=store.transaction('snapshots').objectStore('snapshots'),all=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
      const range=IDBKeyRange.bound('schema-v','schema-v\uffff'),[keys,values]=await Promise.all([all(records.getAllKeys(range)),all(records.getAll(range))]);store.close();
      const result={};for(const [i,key] of keys.entries())result[key]=await db.hashBackupContents(values[i]).catch(()=>null);return result;`);
    if (predatesEditTime) {
      const afterCopies = mode === 'opfs' ? ['failEditTimeMigration', 'alter'] : ['failAfterCopies', 'stop'];
      if (mode !== 'opfs') await failUpgrade(...afterCopies);
      faults.build = 'previous';
      await api('/url', {url:base}); await ready();
      Object.assign(seeded, await evaluate(`const db=await getDB();
        const bean=await db.addBean({name:'Saved after a failed upgrade'});
        await db.addBrewSession({bean_id:bean.id,dose_g:16.1234567890123,water_g:null,time_str:null,temp_c:null,grind_um:null,comment:'Between attempts',yield_g:null,tds_pct:null,extraction_pct:null});
        const backups=[];for(const format of ['csv','parquet'])backups.push((await db.exportData(format,false)).map((f,i)=>({target:i?'brew_sessions':'beans',name:f.name,data:Array.from(f.data)})));
        const result={backups,beans:await db.getBeans(),sessions:await db.getBrewSessions()};await db.closeDB();return result;`));
      await api('/url', {url:'about:blank'});
      faults.build = 'candidate';
      await failUpgrade('failEditTimeMigration', 'copy');
      await failUpgrade(...afterCopies);
      await failUpgrade(...afterCopies);
    }
    faults.failPhotoMigration = faults.failArchiveMigration = faults.failEditTimeMigration = '';
    // REV-20261230-01-F1: closing the tab after the ALTER commit leaves it in the WAL,
    // which this engine cannot replay while opening. The next start must recover it.
    if (mode === 'opfs' && predatesEditTime) {
      faults.failCheckpoint = true;
      await api('/url', {url:base});
      await waitFor(`document.querySelector('.startup-status[role="alert"]')`);
      assert.equal(await evaluate('return (await getDB()).getStorageMode();'), null);
      const wal = await evaluate(`const root=await navigator.storage.getDirectory();return (await (await root.getFileHandle('coffeos.db.wal')).getFile()).size;`);
      assert.ok(wal > 0, 'the interrupted upgrade left its ALTER in the WAL');
      faults.failCheckpoint = false;
      await api('/url', {url:'about:blank'});
    }
    await api('/url', {url:base}); await ready();
    await evaluate(`const reg = await navigator.serviceWorker.getRegistration(); await reg.update();
      const worker = reg.installing || reg.waiting;
      if (worker && worker.state !== 'activated') await new Promise(resolve => worker.addEventListener('statechange', () => {if(worker.state === 'activated') resolve();}));`);
    await api('/refresh', {}); await ready();
    const state = () => evaluate(`const db = await getDB(); return {beans:await db.getBeans(), sessions:await db.getBrewSessions()};`);
    const migrated = await state();
    const migratedById = new Map(migrated.beans.map(bean=>[bean.id,bean]));
    const expected = {beans:seeded.beans.map(bean => ({photo_jpeg:null, photo_webp:null, archived_at:null, ...bean,
      ...(migratedById.get(bean.id)?.photo_webp ? {photo_jpeg:null,photo_webp:migratedById.get(bean.id).photo_webp} : {})})), sessions:seeded.sessions};
    const convertsJPEG = Boolean(seeded.bean.photo_jpeg) && !('photo_webp' in seeded.bean);
    if(convertsJPEG) assert.ok(expected.beans.find(bean=>bean.id===seeded.bean.id).photo_webp,'old readable JPEG was converted');
    else assert.deepEqual(expected.beans.find(bean=>bean.id===seeded.bean.id),{photo_jpeg:null,photo_webp:null,archived_at:null,...seeded.bean},'already migrated builds preserve photo fields');
    if(predatesArchive) assert.ok(expected.beans.every(bean=>bean.archived_at===null),'upgraded beans start active');
    else assert.equal(expected.beans.filter(bean=>bean.archived_at).length,1,'an archived bean stays archived');
    assert.equal(await knowsEditTimes(),!predatesEditTime,'an upgrade, including its photo conversion, invents no edit times');
    for(const bean of expected.beans)if(bean.photo_webp){
      assert.ok(bean.photo_webp.startsWith('data:image/webp;base64,'));
      assert.ok(Buffer.from(bean.photo_webp.split(',')[1],'base64').length<=100000);
    }
    assert.deepEqual(await state(), expected);
    const recoveryUpgrade=await evaluate(`const db=await getDB();
      const copies=await db.listImportRecoveries(),hashes=[];
      for(const copy of copies)hashes.push(await db.hashBackupContents((await db.readImportRecovery(copy.key)).data));
      return {copies,hashes};`);
    for(const [index,copy]of seeded.recoveries.entries()){
      const found=recoveryUpgrade.copies.findIndex(value=>value.key===copy.key);
      assert.deepEqual(recoveryUpgrade.copies[found],copy,'original recovery metadata');
      assert.equal(recoveryUpgrade.hashes[found],seeded.recoveryHashes[index],'original recovery bytes');
    }
    assert.equal(recoveryUpgrade.copies.length,seeded.recoveries.length+(convertsJPEG?1:0),'only a JPEG conversion adds a downloadable recovery');
    await api('/refresh', {}); await ready(); assert.deepEqual(await state(), expected);
    if(seeded.beans.every(bean=>'photo_jpeg' in bean)) {
      const hashes=await evaluate(`const db=await getDB();const files=${JSON.stringify(seeded.backups[1])};
        return [await db.hashBackupContents((await db.captureDriveSnapshot()).snapshot.data),await db.hashBackupContents({beans:new Uint8Array(files[0].data),brew_sessions:new Uint8Array(files[1].data)})];`);
      if(convertsJPEG) assert.notEqual(hashes[0],hashes[1],'explicit JPEG conversion changes only photo representation');
      else assert.equal(hashes[0],hashes[1],'recent-build content fingerprint is unchanged');
      // Immutable copies hold the collection exactly as the previous build left it each time.
      const copies=await migrationCopies(),original=await evaluate(`const files=${JSON.stringify(originalBackup)};return (await getDB()).hashBackupContents({beans:new Uint8Array(files[0].data),brew_sessions:new Uint8Array(files[1].data)});`);
      assert.equal(copies['schema-v4-before-edit-time']??null,predatesEditTime?original:null,'schema-v4-before-edit-time retains the first pre-upgrade collection, only when needed');
      if(predatesArchive) assert.equal(copies['schema-v3-before-archive'],original,'schema-v3-before-archive retains the first pre-upgrade collection');
      else assert.equal(copies['schema-v3-before-archive'],undefined,'a build that already has archived beans needs no archive recovery copy');
      const later=Object.keys(copies).filter(key=>/:/.test(key));
      assert.deepEqual(later.map(key=>copies[key]),predatesEditTime?[hashes[1]]:[],'one later copy holds what the previous build saved between attempts');
    } else {
      assert.equal(Object.keys(await migrationCopies()).filter(key=>/:/.test(key)).length,1,'one later copy after changes in the previous build');
    }
    // Old backups have no known edit times. By default they leave this device as it is.
    // An override shows their photos again; without photo columns, photos stay.
    for (const choice of ['latest', 'backup']) for (const backup of seeded.backups) {
      await evaluate(`await (await getDB()).importData(${JSON.stringify(backup)}.map(f => ({...f, data:new Uint8Array(f.data)})),{preserveLegacyPhotos:true,preserveLegacyText:true,choice:'${choice}'});`);
      if (choice === 'backup' && seeded.beans.every(bean => 'photo_jpeg' in bean)) expected.beans=expected.beans.map(bean=>{
        const old=seeded.beans.find(item=>item.id===bean.id);return {...bean,photo_jpeg:old.photo_jpeg,photo_webp:old.photo_webp??null};});
      assert.deepEqual(await state(), expected, `${choice} import of an old backup`);
    }
    const legacyExport=await evaluate(`const b=await getBackups();return (await b.prepareBackup((await b.saveBackup()).data)).manifest.format_version;`);
    assert.equal(legacyExport,6,'previous-build whitespace fields and damaged photos export readable format 6');
    await evaluate(`const b=await getBackups(),db=await getDB();const saved=await b.saveBackup(),hash=await db.hashBackupContents((await db.captureDriveSnapshot()).snapshot.data);await b.replaceBackup(await b.prepareBackup(saved.data));if(await db.hashBackupContents((await db.captureDriveSnapshot()).snapshot.data)!==hash)throw Error('v3 upgrade roundtrip changed records');`);
    if(seeded.legacyPhoto) {
      await evaluate(`await (await getDB()).deleteBean('${seeded.legacyPhoto.id}');`);
      expected.beans=expected.beans.filter(bean=>bean.id!==seeded.legacyPhoto.id);
      seeded.beans=seeded.beans.filter(bean=>bean.id!==seeded.legacyPhoto.id);
    }
    console.log('PASS previous-build photo fields survive replacement/reload, old CSV/Parquet imports and format 6 export; JPEG conversion:',convertsJPEG);
    await evaluate(`await (await getDB()).closeDB();`);
    const beforeFailure = await durableState(evaluate);
    faults.failStartup = true;
    try {
      await api('/url', {url:'about:blank'});
      await api('/url', {url:base + '?failure=startup'});
      await waitFor(`document.querySelector('.startup-status[role="alert"]')`);
      assert.match(await sync(`return document.querySelector('.startup-status[role="alert"]').textContent;`), /reload|storage/i);
      assert.equal(await evaluate(`return (await getDB()).getStorageMode();`), null);
      await sync('indexedDB.open=window.__nativeIndexedDBOpen;');
      assert.deepEqual(await durableState(evaluate), beforeFailure, 'failed upgrade preserves durable bytes');
    } finally { faults.failStartup = false; }
    await api('/url', {url:base}); await ready();
    assert.deepEqual(await state(),expected);
    const lock = await evaluate(`const db=await getDB();await db.closeDB();
      let release; let acquired; const held=new Promise(resolve=>acquired=resolve);
      const request=navigator.locks.request('coffeos-database',async()=>{acquired();await new Promise(resolve=>release=resolve);});await held;
      try{try{await db.initDB();return false;}catch{return db.getStorageMode()===null;}}
      finally{release();await request;}`);
    assert.equal(lock,true);await api('/refresh',{});await ready();assert.deepEqual(await state(),expected);
    // Compatibility values remained present through every failed-startup probe.
    await evaluate(`await (await getDB()).deleteBean('\\t');`);
    expected.beans=expected.beans.filter(bean=>bean.id!=='\t');
    expected.sessions=expected.sessions.filter(item=>item.bean_id!=='\t');
    const added = await evaluate(`const db=await getDB();const bean=await db.addBean({name:'After upgrade'});
      const session=await db.addBrewSession({bean_id:bean.id,dose_g:null,water_g:null,time_str:null,temp_c:null,grind_um:null,comment:'new',yield_g:null,tds_pct:null,extraction_pct:null});return {bean,session};`);
    assert.equal(await knowsEditTimes(),true,'new records have a known edit time');
    expected.beans.unshift(added.bean); expected.sessions.unshift({...added.session, bean_name:added.bean.name});
    await evaluate(`const db=await getDB();await db.updateBean(${JSON.stringify(added.bean.id)},{...${JSON.stringify(added.bean)},name:'Edited after upgrade'});`);
    expected.beans=expected.beans.map(bean=>bean.id===added.bean.id?{...bean,name:'Edited after upgrade'}:bean);
    expected.sessions=expected.sessions.map(item=>item.bean_id===added.bean.id?{...item,bean_name:'Edited after upgrade'}:item);
    await api('/refresh',{});await ready();assert.deepEqual(await state(),expected);
    // Archiving after the upgrade persists, hides only the feed sessions and reverses exactly.
    const archivedAfter=await evaluate(`const db=await getDB();return await db.setBeanArchived(${JSON.stringify(added.bean.id)},true);`);
    assert.ok(archivedAfter.archived_at,'archive after upgrade');
    expected.beans=expected.beans.map(bean=>bean.id===added.bean.id?{...bean,archived_at:archivedAfter.archived_at}:bean);
    await api('/refresh',{});await ready();assert.deepEqual(await state(),expected);
    assert.deepEqual(await evaluate(`return (await (await getDB()).getBrewSessions(undefined,undefined,{excludeArchived:true})).map(s=>s.id);`),
      expected.sessions.filter(item=>item.bean_id!==added.bean.id).map(item=>item.id),'feed excludes archived sessions after reload');
    await evaluate(`await (await getDB()).setBeanArchived(${JSON.stringify(added.bean.id)},false);`);
    expected.beans=expected.beans.map(bean=>bean.id===added.bean.id?{...bean,archived_at:null}:bean);
    await api('/refresh',{});await ready();assert.deepEqual(await state(),expected);
    await evaluate(`await (await getDB()).deleteBean(${JSON.stringify(added.bean.id)});`);
    expected.beans=expected.beans.filter(bean=>bean.id!==added.bean.id);
    expected.sessions=expected.sessions.filter(item=>item.bean_id!==added.bean.id);
    await api('/refresh',{});await ready();assert.deepEqual(await state(),expected);
    console.log('PASS', mode, 'previous-build compatibility, exact fields/recoveries, old CSV/Parquet, failed migration/open, lock and edit/archive/write/delete/reload');
    await browser.close();
  }
} finally {
  try {await browser.close();} finally {await host.close();}
}
if (stalls.length) {
  // Every record check above passed, but this was not a clean run.
  console.log(`UNSTABLE: ${stalls.length} of this suite's starts needed a reload because the database worker never loaded (${stalls.join(', ')})`);
  process.exitCode = unstableExitCode;
}
