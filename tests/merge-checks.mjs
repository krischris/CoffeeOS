import assert from 'node:assert/strict';

// Shared by every check below; runs in the page. Edit times are compared through CSV
// exports because the app never exposes them.
const helpers = String.raw`
  const db=await getDB(),b=await getBackups();
  const check=(value,message)=>{if(!value)throw Error(message);};
  const same=(actual,expected,message)=>{const [a,e]=[actual,expected].map(value=>JSON.stringify(value)??'undefined');if(a===e)return;
    let at=0;while(a[at]===e[at])at++;at=Math.max(0,at-200);throw Error(message+'\n actual …'+a.slice(at,at+400)+'\n expected …'+e.slice(at,at+400));};
  const rejects=async(action,message)=>{try{await action();}catch(error){return error;}throw Error(message);};
  const beanKeys=['id','name','roast_date','freeze_date','created_at','photo_jpeg','photo_webp','archived_at','updated_at'];
  const sessionKeys=['id','bean_id','brewed_at','dose_g','water_g','time_str','temp_c','grind_um','comment','yield_g','tds_pct','extraction_pct','updated_at'];
  const encode=(keys,rows)=>new TextEncoder().encode([keys.join(','),...rows.map(row=>keys.map(key=>row[key]==null?'\\N':'"'+String(row[key]).replaceAll('"','""')+'"').join(','))].join('\n')+'\n');
  const load=(beans,sessions=[],options={})=>db.importData([{target:'beans',name:'beans.csv',data:encode(beanKeys,beans)},{target:'brew_sessions',name:'sessions.csv',data:encode(sessionKeys,sessions)}],{preserveLegacyPhotos:true,...options});
  // No fixture value contains a line break or a quote.
  const rows=async()=>Object.fromEntries((await db.exportData('csv')).map((file,index)=>{
    const [head,...lines]=new TextDecoder().decode(file.data).trimEnd().split('\n').map(line=>[...line.matchAll(/\\N|"[^"]*"/g)].map(([value])=>value==='\\N'?null:value.slice(1,-1)));
    return [index?'sessions':'beans',Object.fromEntries(lines.map(line=>[line[0],Object.fromEntries(head.map((key,i)=>[key,line[i]]))]))];
  }));
  const hash=async()=>db.hashBackupContents((await db.captureDriveSnapshot()).snapshot.data);
  const Connection=window.__testConnection;
  /** A backup written by an older release: the same records without the later columns. */
  const saveOld=async(...missing)=>{
    const query=Connection.prototype.query;
    Connection.prototype.query=function(sql){
      for(const table of ['beans','brew_sessions']){
        const drop=missing.filter(name=>name==='updated_at'||table==='beans');
        if(drop.length)sql=sql.replace('COPY '+table+' TO ','COPY (SELECT * EXCLUDE ('+drop.join(', ')+') FROM '+table+') TO ');
      }
      return query.call(this,sql);
    };
    try{return (await b.packageBackup((await db.captureDriveSnapshot()).snapshot)).data;}finally{Connection.prototype.query=query;}
  };
  const webp='data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
  const paint=color=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=8;const context=canvas.getContext('2d');context.fillStyle=color;context.fillRect(0,0,8,8);return canvas.toDataURL('image/jpeg');};
  // "unreadable" has valid start and end markers but no image data (REV-20261230-06-F2).
  const jpeg=paint('#321'),otherJPEG=paint('#876'),unreadable='data:image/jpeg;base64,/9j/4AECAwT/2Q==',damaged='data:image/jpeg;base64,/9j/';
  const start=await b.saveBackup();
  for(const bean of await db.getBeans())await db.deleteBean(bean.id);
  const empty=await b.saveBackup();
  const clear=async()=>{await b.replaceBackup(await b.prepareBackup(empty.data));};
  const restore=async()=>{await b.replaceBackup(await b.prepareBackup(start.data));};
  const created='2026-01-01 00:00:00.000001',T1='2026-02-01 10:00:00.123456',T2='2026-02-01 10:00:00.123457';
  const bean=(id,name,updated_at,photo_webp=null,photo_jpeg=null,archived_at=null)=>({id,name,roast_date:null,freeze_date:null,created_at:created,photo_jpeg,photo_webp,archived_at,updated_at});
  const session=(id,bean_id,comment,updated_at)=>({id,bean_id,brewed_at:created,dose_g:18.123456789012345,water_g:0,time_str:'',temp_c:null,grind_um:null,comment,yield_g:null,tds_pct:null,extraction_pct:null,updated_at});`;

/** Both choices, for beans and sessions, through every file type. */
export async function checkMergeRules({evaluate}) {
  const result = await evaluate(helpers + String.raw`
    // [case, this device's edit time, backup's edit time, winner of "Keep latest changes"].
    const times=[['later',T1,T2,'backup'],['earlier',T2,T1,'device'],['equal',T1,T1,'device'],
      ['known-unknown',T1,null,'device'],['unknown-known',null,T1,'backup'],['unknown-unknown',null,null,'device']];
    // A session never follows its bean: each belongs to a bean with the opposite result.
    const partner={later:'earlier',earlier:'later',equal:'unknown-known','known-unknown':'later','unknown-known':'equal','unknown-unknown':'later'};
    const local={beans:[],sessions:[]},backup={beans:[],sessions:[]},winners={beans:{},sessions:{}};
    const pair=(table,id,mine,theirs,winner)=>{if(mine)local[table].push(mine);if(theirs)backup[table].push(theirs);winners[table][id]=winner;};
    for(const [id,mine,theirs,winner] of times){
      pair('beans',id,bean(id,'Device',mine,webp),bean(id,'Backup',theirs,null,jpeg,T1),winner);
      pair('sessions',id,session(id,partner[id],'Device',mine),session(id,partner[id],'Backup',theirs),winner);
    }
    // A session can also move to another bean.
    pair('sessions','moved',session('moved','later','Same',T1),session('moved','earlier','Same',T2),'backup');
    // Photos: only two unknown edit times let a bean without one take a usable photo.
    pair('beans','photo-later-removed',bean('photo-later-removed','Same',T1,webp),bean('photo-later-removed','Same',T2),'backup');
    pair('beans','photo-kept',bean('photo-kept','Same',null,webp),bean('photo-kept','Same',null),'device');
    pair('beans','photo-known',bean('photo-known','Device',T1),bean('photo-known','Backup',null,webp),'device');
    pair('beans','photo-taken',bean('photo-taken','Device',null),bean('photo-taken','Backup',null,null,jpeg),'photo');
    pair('beans','photo-only',bean('photo-only','Same',null),bean('photo-only','Same',null,webp),'photo');
    pair('beans','photo-damaged',bean('photo-damaged','Device',null),bean('photo-damaged','Backup',null,null,damaged),'device');
    pair('beans','photo-unreadable',bean('photo-unreadable','Device',null),bean('photo-unreadable','Backup',null,null,unreadable),'device');
    pair('beans','photo-both',bean('photo-both','Device',null),bean('photo-both','Backup',null,webp,damaged),'photo');
    // Equal content is unchanged and keeps the later known edit time.
    for(const [id,mine,theirs] of [['same-later',T1,T2],['same-earlier',T2,T1],['same-gains',null,T1],['same-keeps',T1,null],['same-unknown',null,null]]){
      pair('beans',id,bean(id,'Same',mine,webp),bean(id,'Same',theirs,webp),'same');
      pair('sessions',id,session(id,'later','Same',mine),session(id,'later','Same',theirs),'same');
    }
    pair('beans','device-only',bean('device-only','Device',T1),null,'only');pair('sessions','device-only',session('device-only','device-only','Device',null),null,'only');
    pair('beans','new-known',null,bean('new-known','Backup',T1,null,jpeg),'new');pair('beans','new-unknown',null,bean('new-unknown','Backup',null),'new');
    pair('sessions','new-known',null,session('new-known','new-known','Backup',T1),'new');pair('sessions','new-unknown',null,session('new-unknown','later','Backup',null),'new');

    await load(backup.beans,backup.sessions);
    const theirs=await rows(),archive=await b.saveBackup(),files={};
    check((await b.unpackBackup(archive.data)).manifest.format_version===6,'edit times use backup format 6');
    for(const format of ['csv','parquet'])for(const combined of [false,true])files[format+(combined?' combined':'')]=
      (await db.exportData(format,combined)).map((file,i)=>({target:combined?'combined':i?'brew_sessions':'beans',name:file.name,data:file.data}));
    await clear();await load(local.beans,local.sessions);
    const mine=await rows(),localArchive=await b.saveBackup(),localHash=await hash();
    const latest=(a,z)=>a===null?z:z===null||a>z?a:z;
    const expected=choice=>Object.fromEntries(['beans','sessions'].map(table=>[table,Object.fromEntries(Object.entries(winners[table]).map(([id,winner])=>{
      const here=mine[table][id],there=theirs[table][id];
      if(winner==='only')return [id,here];
      if(winner==='new')return [id,there];
      if(winner==='same')return [id,{...here,updated_at:latest(here.updated_at,there.updated_at)}];
      if(choice==='backup')return [id,{...there,updated_at:'now'}];
      if(winner==='photo')return [id,{...here,photo_webp:there.photo_webp,photo_jpeg:there.photo_jpeg===damaged?null:there.photo_jpeg}];
      return [id,winner==='backup'?there:here];
    }))]));
    const count=(table,...values)=>Object.values(winners[table]).filter(winner=>values.includes(winner)).length;
    const counts=table=>({new:count(table,'new'),updated:count(table,'backup','photo'),kept:count(table,'device'),unchanged:count(table,'same')});
    const applied=choice=>Object.fromEntries([['beans','beans'],['brew_sessions','sessions']].map(([name,table])=>{const c=counts(table);
      return [name,choice==='backup'?{new:c.new,updated:c.updated+c.kept,kept:0,unchanged:c.unchanged}:c];}));
    const byId=value=>Object.fromEntries(Object.entries(value).map(([table,records])=>[table,Object.keys(records).sort().map(id=>records[id])]));
    const importFrom=async(source,choice)=>source==='archive'?b.confirmBackup(await b.prepareBackup(archive.data),choice):db.importData(files[source],{preserveLegacyPhotos:true,choice});
    const results=[];
    for(const source of ['archive',...Object.keys(files)])for(const choice of ['latest','backup']){
      const label=source+', '+choice+': ';
      await b.replaceBackup(await b.prepareBackup(localArchive.data));
      same(await hash(),localHash,label+'replacement restores exact records and edit times');
      if(source==='archive'){
        const {preview}=await b.prepareBackup(archive.data);
        for(const [name,table] of [['beans','beans'],['brew_sessions','sessions']])same(preview[name],{...counts(table),localOnly:1},label+'preview of '+name);
      }
      const copies=new Set((await db.listImportRecoveries()).map(copy=>copy.key)),before=new Date().toISOString().replace('T',' ').slice(0,-1);
      const outcome=await importFrom(source,choice);
      same(outcome.applied,applied(choice),label+'result matches the preview');
      same(outcome.skippedPhotos,choice==='latest'?{unreadable:2,unchecked:0}:undefined,label+'photos that cannot be shown');
      const after=await rows();
      if(choice==='backup')for(const [table,records] of Object.entries(after))for(const [id,record] of Object.entries(records)){
        if(!['only','new','same'].includes(winners[table][id])){check(record.updated_at>=before,label+id+' counts as edited now');record.updated_at='now';}
      }
      same(byId(after),byId(expected(choice)),label+'records');
      const added=(await db.listImportRecoveries()).filter(copy=>!copies.has(copy.key));
      check(added.length===(source==='archive'||choice==='backup'?1:0),label+'recovery copies '+added.length);
      if(added.length)same(await db.hashBackupContents((await db.readImportRecovery(added[0].key)).data),localHash,label+'recovery copy holds the collection from before');
      // Repeating the import changes nothing and says so.
      const settled=await hash(),repeat=(await importFrom(source,choice)).applied;
      for(const name of ['beans','brew_sessions'])check(repeat[name].new===0&&repeat[name].updated===0,label+'repeat changes no '+name);
      same(await hash(),settled,label+'repeat leaves every value');
      check((await db.listImportRecoveries()).length===copies.size+added.length,label+'repeat needs no recovery copy');
      if(choice==='backup'){
        // The decision stands: the versions it replaced do not come back by themselves.
        const undone=(await b.confirmBackup(await b.prepareBackup(localArchive.data))).applied;
        check(undone.beans.updated===0&&undone.brew_sessions.updated===0,label+'a later merge does not undo the override');
      }
      results.push(source+'/'+choice);
    }
    // Without a saved recovery copy an override imports nothing, whatever the file type.
    await b.replaceBackup(await b.prepareBackup(localArchive.data));
    const add=IDBObjectStore.prototype.add;
    for(const source of ['archive',...Object.keys(files)]){
      IDBObjectStore.prototype.add=()=>{throw Error('Injected recovery failure');};
      try{await rejects(()=>importFrom(source,'backup'),source+' override needs a recovery copy');}finally{IDBObjectStore.prototype.add=add;}
      same(await hash(),localHash,source+' failed override leaves the collection unchanged');
    }
    // A changed collection asks for another review under either choice.
    for(const choice of ['latest','backup']){
      const prepared=await b.prepareBackup(archive.data);
      await db.updateBean('device-only',{name:'Changed after preview '+choice,roast_date:null,freeze_date:null});
      const changed=await hash(),refreshed=await b.confirmBackup(prepared,choice);
      check('revision' in refreshed&&refreshed.revision!==prepared.preview.revision,choice+' requires a new review');
      same(await hash(),changed,choice+' imports nothing under an outdated preview');
    }
    // Recovery into an empty collection is exact, and an exact copy has the same edit times.
    await clear();
    const {files:cloud,manifest}=await b.unpackBackup(archive.data),total={beans:backup.beans.length,brew_sessions:backup.sessions.length};
    const revision=async()=>(await db.captureDriveSnapshot()).revision,signal=new AbortController().signal,legacy=b.preservesLegacyPhotos(manifest);
    await db.recoverEmptyBackup(cloud,total,await revision(),signal,undefined,legacy);
    same(byId(await rows()),byId(theirs),'empty-collection recovery is exact');
    await db.verifyDriveRoundTrip(cloud,total,await revision(),signal,legacy);
    await clear();await load(backup.beans.map(item=>item.id==='same-later'?{...item,updated_at:T1}:item),backup.sessions);
    const current=await revision();
    await rejects(()=>db.verifyDriveRoundTrip(cloud,total,current,signal,legacy),'a round trip notices a different edit time');
    await restore();return results;`);
  assert.equal(result.length, 10);
  console.log('PASS both import choices for every edit-time and photo case, previews, repeats, recovery copies and failures:', result.join(', '));
}

/** Formats 1, 4 and 5 and files without later columns: unknown edit times, one photo per bean. */
export async function checkOldBackupMerges({evaluate}) {
  const result = await evaluate(helpers + String.raw`
    const shown=record=>record.photo_webp??record.photo_jpeg,formats=[];
    const columns={1:['photo_webp','archived_at','updated_at'],4:['archived_at','updated_at'],5:['updated_at']};
    for(const [format,missing] of Object.entries(columns)){
      // The backup knows photos for "kept" and "taken"; "cleared" had none.
      await clear();await load([bean('kept','Backup',null,null,jpeg),bean('taken','Backup',null,null,otherJPEG),bean('cleared','Backup',null)],[session('s','kept','Backup',null)]);
      const archive=await saveOld(...missing);
      check((await b.unpackBackup(archive)).manifest.format_version===Number(format),'fixture format '+format);
      const device=[bean('kept','Device',null,webp,null,T1),bean('taken','Device',null),bean('cleared','Device',T1,webp,null,T1)];
      await clear();await load(device,[session('s','kept','Device',null)]);
      const before=await rows(),prepared=await b.prepareBackup(archive);
      same([prepared.preview.beans,prepared.preview.brew_sessions],[{new:0,updated:1,kept:2,unchanged:0,localOnly:0},{new:0,updated:0,kept:1,unchanged:0,localOnly:0}],'format '+format+' preview');
      await b.confirmBackup(prepared);
      same(await rows(),{...before,beans:{...before.beans,taken:{...before.beans.taken,photo_jpeg:otherJPEG}}},'format '+format+' keeps this device and only adds a missing photo');
      await clear();await load(device,[session('s','kept','Device',null)]);
      await b.confirmBackup(await b.prepareBackup(archive),'backup');
      const over=await rows();
      check(Object.values(over.beans).every(record=>record.name==='Backup')&&over.sessions.s.comment==='Backup','format '+format+' override takes every field');
      same([shown(over.beans.kept),shown(over.beans.taken),shown(over.beans.cleared)],[jpeg,otherJPEG,null],'format '+format+' override shows the photos of the backup');
      // Only format 5 has a column for archived state, so only it can disagree about it.
      check((over.beans.kept.archived_at===null)===(format==='5'),'format '+format+' override and archived state');
      formats.push(format);
    }
    // Two old backups in either order never leave a bean without a photo it had.
    const orders=[];
    for(const missing of [columns[1],columns[4]]){
      await clear();await load([bean('one','Old',null,null,jpeg),bean('two','Old',null)]);const first=await saveOld(...missing);
      await clear();await load([bean('one','Older',null),bean('two','Older',null,null,otherJPEG)]);const second=await saveOld(...missing);
      for(const order of [[first,second],[second,first],[first,second,first]]){
        await clear();for(const archive of order)await b.confirmBackup(await b.prepareBackup(archive));
        const {beans}=await rows();same([shown(beans.one),shown(beans.two)],[jpeg,otherJPEG],'merged old backups keep both photos');orders.push(order.length);
      }
    }
    // REV-20261230-06-F2: a photo that cannot be shown never takes the place of a good one.
    const slot=async photos=>{const webpPhoto=photos.webp??null;await clear();await load([bean('slot','Backup',null,webpPhoto,photos.jpeg??null)]);return saveOld(...columns[4]);};
    const blank=await slot({jpeg:unreadable}),broken=await slot({jpeg:damaged}),good=await slot({webp}),goodJPEG=await slot({jpeg});
    // A WebP can also have a valid structure without decodable data.
    const brokenWebP='data:image/webp;base64,'+btoa('RIFF\x18\0\0\0WEBPVP8L\x0b\0\0\0\x2f\xff\xff\xff\xff'+'\xff'.repeat(6)+'\0');
    const emptyWebP=await slot({webp:brokenWebP});
    const merge=async archive=>b.confirmBackup(await b.prepareBackup(archive)),slotPhoto=async()=>shown((await rows()).beans.slot);
    const reset=async()=>{await clear();await load([bean('slot','Device',null)]);};
    for(const [bad,photo,expected] of [[blank,good,webp],[broken,goodJPEG,jpeg],[emptyWebP,good,webp]])for(const order of [[bad,photo],[photo,bad],[bad,bad,photo,bad]]){
      await reset();for(const archive of order)await merge(archive);
      check(await slotPhoto()===expected,'a good photo is kept or added whatever the order');
    }
    await reset();const refused=await b.prepareBackup(blank);
    same([refused.preview.beans.updated,refused.preview.beans.kept,refused.preview.skippedPhotos],[0,1,{unreadable:1,unchecked:0}],'the preview explains an unreadable photo');
    // Override and Replace still restore the exact bytes.
    await b.confirmBackup(refused,'backup');check(await slotPhoto()===unreadable,'override restores the exact photo bytes');
    await reset();await b.replaceBackup(await b.prepareBackup(broken));check(await slotPhoto()===damaged,'replace restores the exact photo bytes');
    // A decoder that fails for now stores nothing and marks nothing; the next import adds the photo.
    const decode=HTMLImageElement.prototype.decode;
    for(const failure of [()=>Promise.reject(new DOMException('No memory','EncodingError')),()=>Promise.reject(Error('Decoder unavailable'))]){
      await reset();const before=await hash();
      HTMLImageElement.prototype.decode=failure;
      let blocked;try{blocked=await merge(good);}finally{HTMLImageElement.prototype.decode=decode;}
      same([blocked.applied.beans.kept,blocked.skippedPhotos],[1,{unreadable:0,unchecked:1}],'a failing decoder is not a damaged photo');
      check(await hash()===before,'a failing decoder changes nothing');
      await merge(good);check(await slotPhoto()===webp,'a later import adds the photo');
    }
    // One brief failure is not taken for damage.
    let calls=0;HTMLImageElement.prototype.decode=function(){return ++calls===1?Promise.reject(new DOMException('Busy','EncodingError')):decode.call(this);};
    try{await reset();await merge(good);}finally{HTMLImageElement.prototype.decode=decode;}
    check(await slotPhoto()===webp,'a brief decoder failure is retried');
    // REV-20261230-06-F7: a JPEG hidden behind a WebP never stands in for it.
    const pairOf=['one','two','three'].map(id=>bean(id,'Backup',null,webp,jpeg));
    await clear();await load(pairOf);
    const hidden={archive:await saveOld(...columns[5]),files:(await db.exportData('parquet')).map((file,i)=>({target:i?'brew_sessions':'beans',name:file.name,data:file.data}))};
    const resetPair=async()=>{await clear();await load(pairOf.map(item=>bean(item.id,'Device',null)));};
    const mergePair=async source=>source==='archive'?merge(hidden.archive):db.importData(hidden.files,{preserveLegacyPhotos:true});
    const stored=async()=>Object.values((await rows()).beans).map(item=>[item.photo_webp,item.photo_jpeg]);
    const empties=pairOf.map(()=>[null,null]),webpOnly=pairOf.map(()=>[webp,null]);
    for(const source of ['archive','files']){
      const isWebP=image=>image.src.startsWith('data:image/webp');
      for(const [kind,failure] of [['error',()=>Promise.reject(Error('Decoder unavailable'))],['stall',()=>new Promise(()=>{})]]){
        await resetPair();
        // The preview is healthy; the WebP decoder fails before confirmation.
        const prepared=source==='archive'?await b.prepareBackup(hidden.archive):null;
        if(prepared)check(prepared.preview.beans.updated===3,'healthy preview');
        const timer=window.setTimeout;let waits=0;
        window.setTimeout=(run,delay,...args)=>{if(delay===10000){waits++;delay=20;}return timer(run,delay,...args);};
        HTMLImageElement.prototype.decode=function(){return isWebP(this)?failure():decode.call(this);};
        let result;try{result=prepared?await b.confirmBackup(prepared):await mergePair(source);if('revision' in result)result=await b.confirmBackup({...prepared,preview:result});}
        finally{HTMLImageElement.prototype.decode=decode;window.setTimeout=timer;}
        same([result.applied.beans.kept,result.skippedPhotos],[3,{unreadable:0,unchecked:3}],source+' '+kind+': reported as unchecked');
        same(await stored(),empties,source+' '+kind+': no hidden photo is installed');
        check(kind!=='stall'||waits<=2,source+': one wait per import, not per photo: '+waits);
        await mergePair(source);same(await stored(),webpOnly,source+' '+kind+': a healthy retry adds the right photo');
      }
    }
    // REV-20261230-06-F8: an override or replacement never depends on the decoder. The default
    // merge asks again when the photo check gives another result.
    const broken2=()=>Promise.reject(Error('Decoder unavailable')),withDecoder=async(replacement,action)=>{let calls=0;
      HTMLImageElement.prototype.decode=function(){calls++;return (replacement??decode).call(this);};
      try{return [await action(),calls];}finally{HTMLImageElement.prototype.decode=decode;}};
    for(const [reviewed,confirmed] of [[null,broken2],[broken2,null],[null,()=>new Promise(()=>{})]]){
      for(const [name,confirm] of [['override',p=>b.confirmBackup(p,'backup')],['replace',p=>b.replaceBackup(p)]]){
        await resetPair();const [prepared]=await withDecoder(reviewed,()=>b.prepareBackup(hidden.archive)),copies=(await db.listImportRecoveries()).length;
        const [result,calls]=await withDecoder(confirmed,()=>confirm(prepared));
        check(!('revision' in result)&&calls===0,name+' completes at once without the decoder');
        same(await stored(),pairOf.map(()=>[webp,jpeg]),name+' restores both photo columns exactly');
        check((await db.listImportRecoveries()).length===copies+1,name+' keeps a recovery copy');
        // A real change still needs another review.
        await resetPair();const [stale]=await withDecoder(reviewed,()=>b.prepareBackup(hidden.archive));
        await db.updateBean('one',{name:'Changed since the review',roast_date:null,freeze_date:null});
        const changed=await hash(),refreshed=await confirm(stale);
        check('revision' in refreshed&&refreshed.beans.updated===2&&refreshed.beans.kept===1&&await hash()===changed,name+' asks again after a real change');
      }
    }
    for(const [reviewed,confirmed] of [[null,broken2],[broken2,null]]){
      await resetPair();const [prepared]=await withDecoder(reviewed,()=>b.prepareBackup(hidden.archive)),before=await hash();
      const [refreshed]=await withDecoder(confirmed,()=>b.confirmBackup(prepared));
      check('revision' in refreshed&&refreshed.revision===prepared.preview.revision&&await hash()===before,'the default merge asks again when the photo check changes');
    }
    // A CSV or Parquet override does not decode anything either.
    await resetPair();const [,fileCalls]=await withDecoder(broken2,()=>db.importData(hidden.files,{choice:'backup'}));
    check(fileCalls===0,'an override of files needs no decoder');same(await stored(),pairOf.map(()=>[webp,jpeg]),'override of files');
    // The WebP is conclusively damaged: still no hidden JPEG, and the slot stays free.
    await clear();await load([bean('slot','Backup',null,brokenWebP,jpeg)]);const damagedPair=await saveOld(...columns[5]);
    await reset();const refusedPair=await merge(damagedPair);
    same([refusedPair.skippedPhotos,await slotPhoto()],[{unreadable:1,unchecked:0},null],'a JPEG behind a damaged WebP is not used');
    await merge(good);check(await slotPhoto()===webp,'the slot is still free for a good photo');
    // A CSV from before photos has no photo column, so not even an override touches the photo.
    await clear();await load([bean('plain','Device',T1,webp,null,T1)]);
    const plain=[{target:'beans',name:'beans.csv',data:encode(beanKeys.slice(0,5),[bean('plain','File',null)])}];
    const kept=await db.importData(plain);check(kept.applied.beans.kept===1&&(await rows()).beans.plain.name==='Device','an old CSV keeps this device by default');
    await db.importData(plain,{choice:'backup'});const {plain:forced}=(await rows()).beans;
    same([forced.name,forced.photo_webp,forced.archived_at],['File',webp,T1],'an override never touches fields the file has no column for');
    await restore();return {formats,orders:orders.length};`);
  assert.deepEqual(result, {formats: ['1', '4', '5'], orders: 6});
  console.log('PASS formats 1, 4 and 5 and pre-photo CSV: unknown edit times, photos, archived state and any merge order');
}

/** Only a user's change sets the edit time, and it always moves forward. */
export async function checkEditTimes({evaluate}) {
  await evaluate(helpers + String.raw`
    await clear();
    const time=async(table,id)=>(await rows())[table][id].updated_at;
    const details={roast_date:'2026-01-02',freeze_date:null},values={dose_g:15.1,water_g:null,time_str:'',temp_c:null,grind_um:null,comment:'note',yield_g:null,tds_pct:null,extraction_pct:null};
    const added=await db.addBean({name:'Edited',photo_webp:webp,...details});
    const brewed=await db.addBrewSession({...values,bean_id:added.id});
    const beanTimes=[await time('beans',added.id)],sessionTimes=[await time('sessions',brewed.id)];
    check(beanTimes[0]!==null&&sessionTimes[0]!==null,'new records have an edit time');
    // Saving without a change, and repeating an archive state, are not edits.
    let current=(await db.getBeans())[0];
    current=await db.updateBean(current.id,{name:'Edited',photo_webp:webp,photo_jpeg:null,...details},current);
    await db.setBeanArchived(current.id,false,current);
    const [saved]=await db.getBrewSessions();
    await db.updateBrewSession(saved.id,{...values,bean_id:added.id,brewed_at:saved.brewed_at},saved);
    await db.updateBrewSession(saved.id,{...values,bean_id:added.id});
    same([await time('beans',added.id),await time('sessions',brewed.id)],[beanTimes[0],sessionTimes[0]],'an unchanged save keeps the edit time');
    // REV-20261230-05-F1: the engine can bind such numbers one unit off, so they are never sent back.
    const digits=[466.10546112060547,18.123456789012345,0.1+0.2,1.4300000000000002,19.999999999999996];let seed=7;
    while(digits.length<120)digits.push((seed=seed*1103515245%2147483648+12345)/2147483648*500);
    await load([],digits.map((value,i)=>({...session('digits-'+i,added.id,'Imported',i%2?T1:null),extraction_pct:value,tds_pct:value})));
    const imported=(await rows()).sessions,numbers=async()=>Object.fromEntries((await db.getBrewSessions()).map(item=>[item.id,item]));
    const values2=item=>{const {id,brewed_at,bean_name,...rest}=item;return rest;},opened=await numbers();
    for(let i=0;i<digits.length;i++)await db.updateBrewSession('digits-'+i,values2(opened['digits-'+i]),opened['digits-'+i]);
    same((await rows()).sessions,imported,'saving unchanged sessions keeps every digit and edit time');
    for(let i=0;i<digits.length;i++)await db.updateBrewSession('digits-'+i,{...values2(opened['digits-'+i]),comment:'Only this'},opened['digits-'+i]);
    const commented=await numbers();
    for(const [i,value] of digits.entries()){const item=commented['digits-'+i];check(item.extraction_pct===value&&item.tds_pct===value&&item.comment==='Only this','another edit keeps the exact number '+value);}
    check((await time('sessions','digits-0'))>'2026-','that edit is stamped');
    for(let i=0;i<digits.length;i++)await db.deleteBrewSession('digits-'+i);
    // The clock went back to 1970, yet each edit is later than the one before.
    const RealDate=Date;
    globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[0]));}static now(){return 0;}};
    try{
      for(const change of [bean=>db.updateBean(bean.id,{name:'Renamed',photo_webp:webp,...details},bean),bean=>db.updateBean(bean.id,{name:'Renamed',photo_webp:null,...details},bean),
        bean=>db.setBeanArchived(bean.id,true,bean),bean=>db.setBeanArchived(bean.id,false,bean)]){
        current=await change((await db.getBeans())[0]);beanTimes.push(await time('beans',added.id));
      }
      const edited=await db.updateBrewSession(brewed.id,{...values,comment:'changed',bean_id:added.id},(await db.getBrewSessions())[0]);
      check(edited.comment==='changed'&&edited.brewed_at===brewed.brewed_at,'session edit returns the saved record');
      sessionTimes.push(await time('sessions',brewed.id));
    }finally{globalThis.Date=RealDate;}
    for(const times of [beanTimes,sessionTimes])for(let i=1;i<times.length;i++)check(times[i].padEnd(26,'0')>times[i-1].padEnd(26,'0'),'edit times move forward: '+times);
    check(await time('sessions',brewed.id)===sessionTimes.at(-1)&&beanTimes.length===5,'bean edits leave session edit times');
    // Imported times can lie in the future, up to the last value a backup accepts.
    await load([bean('future','Future',"2090-01-01 00:00:00.000001"),bean('last','Last','9999-12-31 23:59:59.999999'),bean('unknown','Unknown',null)]);
    for(const id of ['future','last','unknown'])await db.updateBean(id,{name:'Changed '+id,...details});
    check(await time('beans','future')==='2090-01-01 00:00:00.000002','an edit follows a future edit time');
    check(await time('beans','last')==='9999-12-31 23:59:59.999999'&&(await rows()).beans.last.name==='Changed last','the last valid time stays valid');
    check((await time('beans','unknown'))>'2026-','an edit makes an unknown time known');
    await b.prepareBackup((await b.saveBackup()).data);
    // The engine traps on more than about 1 MB of parameters; editing a bean with a larger photo sends none of it.
    const large='data:image/jpeg;base64,/9j/'+'A'.repeat(1200000)+'/9k=';
    await load([bean('large','Large',null,null,large)]);const big=(await db.getBeans()).find(item=>item.id==='large');
    check((await db.updateBean('large',{...big,name:'Renamed'},big)).photo_jpeg===large,'a large photo survives an edit');
    // An edit made elsewhere since the form opened is still a conflict.
    const stale=(await db.getBeans()).find(item=>item.id==='unknown');
    await load([bean('unknown','Imported meanwhile','2095-01-01')]);
    check(await rejects(()=>db.updateBean('unknown',{name:'Stale',...details},stale),'stale edit') instanceof db.EditConflictError,'stale edits are refused');
    check(await rejects(()=>db.setBeanArchived('unknown',true,stale),'stale archive') instanceof db.EditConflictError,'stale archiving is refused');
    // Deleting a bean rebuilds the session table; the other sessions keep their edit times.
    await load([],[session('kept-session','future','Kept',T1)]);
    await db.deleteBean(added.id);check(await time('sessions','kept-session')===T1,'deletion keeps other edit times');
    await db.updateBrewSession('kept-session',{...values,bean_id:'future'});check(await time('sessions','kept-session')>T1,'sessions stay editable after a deletion');
    // Unknown edit times leave the older Drive fingerprint; a known one is part of the content.
    await clear();await load([bean('one','One',null,webp)],[session('s','one','Note',null)]);
    const plain=await db.captureDriveSnapshot(),fingerprint=await hash(),query=Connection.prototype.query;
    Connection.prototype.query=function(sql){return query.call(this,sql.replace(/^COPY (beans|brew_sessions) TO /,'COPY (SELECT * EXCLUDE (updated_at) FROM $1) TO '));};
    let older;try{older=(await db.captureDriveSnapshot()).snapshot;}finally{Connection.prototype.query=query;}
    check(!plain.snapshot.editTimes&&await db.hashBackupContents(older.data)===fingerprint,'unknown edit times leave the fingerprint unchanged');
    await load([],[session('s','one','Note',T1)]);
    const known=await db.captureDriveSnapshot();check(known.snapshot.editTimes&&await db.hashBackupContents(known.snapshot.data)!==fingerprint,'a known edit time is backed up');
    await restore();`);
  console.log('PASS edit times: user changes only, always forward, stale edits refused, deletion, and Drive fingerprint');
}

/** The review and the older-files form: default choice, visible counts and outdated previews. */
export async function checkMergeChoice({evaluate, sync, waitFor}) {
  await evaluate(helpers + String.raw`
    await clear();await load([bean('older','Backup',T1),bean('photo','Backup',null,null,unreadable)]);window.__mergeBackup=(await b.saveBackup()).data;
    await clear();await load([bean('older','Device',T2),bean('photo','Device',null)]);window.__mergeStart=start;`);
  const names = () => evaluate(`return Object.fromEntries((await (await getDB()).getBeans()).map(bean=>[bean.id,bean.name]));`);
  const idle = () => waitFor(`document.querySelector('#io > div').getAttribute('aria-busy') === 'false'`);
  const choose = async () => {
    await sync(`const transfer=new DataTransfer();transfer.items.add(new File([window.__mergeBackup],'backup.coffeeos'));
      const input=document.querySelector('#import-backup');input.files=transfer.files;input.dispatchEvent(new Event('change'));`);
    await idle();
  };
  const review = () => sync(`const preview=document.querySelector('.backup-preview');return {hidden:preview.hidden,
    choice:preview.querySelector('input:checked')?.value,counts:preview.querySelector('.merge-counts p')?.textContent,button:document.querySelector('.confirm-backup').textContent};`);
  const skipped = () => sync(`return document.querySelector('.backup-preview .merge-counts').textContent.includes('1 photo in the backup cannot be shown, so it is not added.');`);
  const pick = value => sync(`document.querySelector('.backup-preview input[value=${value}]').click();`);
  const submit = async () => {await sync(`document.querySelector('.io-import').requestSubmit();`); await idle();};
  const latest = {hidden: false, choice: 'latest', counts: '2 beans: 0 added, 0 updated, 2 kept from this device, 0 unchanged.', button: 'Import into collection'};
  const backup = {hidden: false, choice: 'backup', counts: '2 beans: 0 added, 2 overwritten, 0 unchanged.', button: 'Import and overwrite'};
  await sync(`document.querySelector('#tab-io').click();`);
  await choose(); assert.deepEqual(await review(), latest); assert.equal(await skipped(), true);
  await pick('backup'); assert.deepEqual(await review(), backup); assert.equal(await skipped(), false, 'an override restores that photo too');
  assert.match(await sync(`return document.querySelector('.backup-preview .merge-choice').textContent;`), /Newer changes and photos on this device can be lost/);
  // Going back to the default imports under the default, whatever was selected before.
  await pick('latest'); assert.deepEqual(await review(), latest);
  await submit(); assert.deepEqual(await names(), {older: 'Device', photo: 'Device'});
  assert.match(await sync(`return document.querySelector('.import-status').textContent;`), /Imported backup\. Beans: 0 added, 0 updated, 2 kept from this device.*cannot be shown/);
  // A change after the preview asks again, with fresh counts for the same choice.
  await choose(); await pick('backup');
  await evaluate(`await (await getDB()).deleteBean('photo');`);
  await submit();
  assert.deepEqual(await names(), {older: 'Device'});
  assert.deepEqual(await review(), {...backup, counts: '2 beans: 1 added, 1 overwritten, 0 unchanged.'});
  await submit(); assert.deepEqual(await names(), {older: 'Backup', photo: 'Backup'});
  // Neither a finished nor a cancelled import is remembered.
  await choose(); assert.equal((await review()).choice, 'latest');
  await pick('backup'); await sync(`document.querySelector('.cancel-backup').click();`);
  await choose(); assert.equal((await review()).choice, 'latest'); await sync(`document.querySelector('.cancel-backup').click();`);
  // Older files: the choice sits beside the button and starts over for each import.
  const older = async (id, name) => sync(`const transfer=new DataTransfer();
    transfer.items.add(new File([${JSON.stringify(`id,name,roast_date,freeze_date,created_at\n${id},${name},\\N,\\N,2026-01-01T00:00:00Z\n`)}],'beans.csv'));
    const input=document.querySelector('#import-beans');input.files=transfer.files;input.dispatchEvent(new Event('change'));`);
  const importOlder = async () => {await sync(`document.querySelector('.legacy-import').requestSubmit();`); await idle(); return sync(`return document.querySelector('.legacy-status').textContent;`);};
  const legacyChoice = () => sync(`return document.querySelector('.legacy-import .merge-choice input:checked').value;`);
  await sync(`document.querySelector('.io-legacy').open=true;`);
  await older('older', 'File'); assert.equal(await legacyChoice(), 'latest');
  assert.match(await importOlder(), /Beans: 0 added, 0 updated, 1 kept from this device, 0 unchanged.*Override with backup/);
  assert.equal((await names()).older, 'Backup');
  await older('older', 'File'); await sync(`document.querySelector('.legacy-import input[value=backup]').click();`);
  assert.match(await importOlder(), /Beans: 0 added, 1 overwritten, 0 unchanged/);
  assert.equal((await names()).older, 'File'); assert.equal(await legacyChoice(), 'latest');
  await sync(`document.querySelector('.legacy-import input[value=backup]').click();`);
  await older('older', 'Other file'); assert.equal(await legacyChoice(), 'latest', 'other files start on the default');
  const layout = await sync(`const content=document.querySelector('.app-content');return {overflow:content.scrollWidth>content.clientWidth,
    heights:[...document.querySelectorAll('.legacy-import .merge-choice input')].map(input=>input.getBoundingClientRect().height)};`);
  assert.equal(layout.overflow, false); assert.ok(layout.heights.every(height => height >= 44), JSON.stringify(layout));
  await evaluate(`const b=await getBackups();await b.replaceBackup(await b.prepareBackup(window.__mergeStart.data));delete window.__mergeStart;delete window.__mergeBackup;`);
  await sync(`document.querySelector('.legacy-import').reset();`);
  console.log('PASS import choice in the review and beside older files: default, visible counts, outdated previews and no memory');
}

/** The Drive review offers the same choice for Merge; Google is mocked. */
export async function checkDriveMergeChoice({evaluate}) {
  await evaluate(helpers + String.raw`
    await clear();await load([bean('older','Backup',T1)]);const cloud=await b.saveBackup(),{manifest}=await b.unpackBackup(cloud.data),checksum=await b.sha256(cloud.data);
    const remote={id:'choice-fixture',createdTime:'2026-12-30T12:00:00Z',size:String(cloud.data.length),sha256Checksum:checksum,appProperties:{coffeeosKind:'snapshot-v1',backupId:manifest.backup_id,archiveSha256:checksum,contentSha256V4:await hash()}};
    await clear();await load([bean('older','Device',T2),bean('device-only','Device',T1)]);
    const nativeFetch=window.fetch,authorization='coffeeos-drive-authorization:'+new URL('.',location.href).pathname,saved=localStorage.getItem(authorization);
    const host=document.createElement('div');document.body.append(host);
    const find=selector=>host.querySelector(selector);
    const idle=async()=>{for(let i=0;i<1000;i++){if(host.getAttribute('aria-busy')==='false')return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Drive view stayed busy');};
    window.fetch=async(url,init={})=>{
      const target=new URL(url,location.href),json=value=>new Response(JSON.stringify(value));
      if(target.hostname==='openidconnect.googleapis.com')return json({sub:'choice',email:'choice@example.invalid',email_verified:true});
      if(target.hostname!=='www.googleapis.com')return nativeFetch(url,init);
      if(init.method&&init.method!=='GET')throw Error('A restore never uploads');
      return target.searchParams.get('alt')==='media'?new Response(cloud.data):json({files:[remote]});
    };
    const nativeOpen=window.open;
    window.open=url=>{
      const channel=new BroadcastChannel('coffeeos-drive-'+new URL(url).hash.slice(1));
      channel.onmessage=event=>{if(event.data.type==='configure')channel.postMessage({type:'authorized',token:'fake-choice',scope:'https://www.googleapis.com/auth/drive.file openid email',expiresAt:Date.now()+3600000});if(event.data.type==='cancel')channel.close();};
      setTimeout(()=>channel.postMessage({type:'ready'}),0);return null;
    };
    try{
      // Connecting would sync first; a pending account switch only connects.
      window.__testCreateDriveView(host,async()=>{});find('.drive-disconnect').click();find('.drive-connect').click();await idle();
      const review=async()=>{await idle();find('.drive-refresh').click();await idle();find('.drive-review').click();await idle();
        check(!find('.drive-preview').hidden,'Drive review: '+find('.drive-error').textContent);};
      const counts=()=>find('.merge-counts p').textContent;
      const names=async()=>Object.fromEntries((await db.getBeans()).map(item=>[item.id,item.name]));
      await review();
      check(find('.merge-choice input:checked').value==='latest'&&counts()==='Beans: cloud 1, local 2. Merge: 0 added, 0 updated, 1 kept from this device, 0 unchanged. Merge keeps 1 local-only records; Replace removes them.','default Drive counts: '+counts());
      find('.drive-merge').click();await idle();
      same(await names(),{older:'Device','device-only':'Device'},'Drive merge keeps the latest edit');
      await review();find('.merge-choice input[value=backup]').click();
      check(counts().includes('0 added, 1 overwritten, 0 unchanged')&&find('.drive-merge').textContent==='Merge and overwrite','override Drive counts: '+counts());
      await db.updateBean('device-only',{name:'Changed',roast_date:null,freeze_date:null});
      find('.drive-merge').click();await idle();
      same(await names(),{older:'Device','device-only':'Changed'},'an outdated Drive review imports nothing');
      check(find('.merge-choice input:checked').value==='backup'&&find('.drive-status').textContent.includes('confirm again'),'the refreshed review keeps the choice');
      find('.drive-merge').click();await idle();
      same(await names(),{older:'Backup','device-only':'Changed'},'Drive override takes the backup and keeps local-only records');
      check(find('.drive-status').textContent.includes('1 overwritten'),'Drive result');
      await review();check(find('.merge-choice input:checked').value==='latest','the next Drive review starts on the default');
      find('.merge-choice input[value=backup]').click();find('.drive-replace').click();await idle();
      same(await names(),{older:'Backup'},'Replace ignores the choice');same(await hash(),remote.appProperties.contentSha256V4,'Replace restores the snapshot exactly');
    }finally{
      window.fetch=nativeFetch;window.open=nativeOpen;find('.drive-disconnect').click();host.remove();if(saved!==null)localStorage.setItem(authorization,saved);
    }
    await restore();`);
  console.log('PASS Drive merge choice: default, override, outdated review and exact Replace');
}
