import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { firefoxAdapter } from './firefox-upgrade-adapter.mjs';
import { checkBackups, checkBackupStress } from './backup-checks.mjs';
const endpoint = process.env.SAFARI_WEBDRIVER_URL ?? 'http://127.0.0.1:4444';
const base = process.env.TEST_BASE_URL ?? 'http://127.0.0.1:5173/';
const output = process.env.TEST_BACKUP_DIR ?? '.cache/backups';
const firefox = process.env.TEST_FIREFOX ? await firefoxAdapter() : null;
let session;
async function request(path, body, method = body === undefined ? 'GET' : 'POST') {
  if (firefox) return firefox(path, body, method);
  const response = await fetch(endpoint + path, {method, headers:{'Content-Type':'application/json'}, body:body === undefined ? undefined : JSON.stringify(body)});
  const {value} = await response.json();
  if (!response.ok || value?.error) throw new Error(JSON.stringify(value));
  return value;
}
const api = (path, body, method) => request(`/session/${session}${path}`,body,method);
const sync = script => api('/execute/sync', {script,args:[]});
const evaluate = script => api('/execute/async', {script:`const done=arguments[arguments.length-1];(async()=>{
 const getDB=()=>import(performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname==='/src/db.ts')?.name ?? '/src/db.ts');
 const getBackups=()=>import(performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname==='/src/backups.ts')?.name ?? '/src/backups.ts');
 const getZIP=()=>import('/node_modules/fflate/esm/browser.js');
 ${script}
 })().then(value=>done({value}),error=>done({error:String(error),stack:error.stack}));`,args:[]}).then(r=>{if(r.error)throw new Error(JSON.stringify(r));return r.value;});
async function waitFor(expression) {
 for(let i=0;i<150;i++){if(await sync(`return Boolean(${expression});`))return;await new Promise(r=>setTimeout(r,100));}
 throw new Error('Timed out: '+expression);
}
try {
 session=(await request('/session',{capabilities:{alwaysMatch:{browserName:'safari'}}})).sessionId;
 await api('/timeouts',{script:120000,pageLoad:45000});
 if(!firefox)await api('/window/rect',{width:393,height:852});
 await api('/url',{url:base});
 await waitFor(`document.querySelector('#app')?.getAttribute('aria-busy') === 'false'`);
 if(existsSync(output+'/python-deflate.zip')) {
   const bytes=Array.from(readFileSync(output+'/python-deflate.zip'));
   await evaluate(`await (await getBackups()).prepareBackup(new Uint8Array(${JSON.stringify(bytes)}));`);
   console.log('PASS Python zipfile DEFLATE repack imported');
 }
 if(existsSync(output+'/invalid')) {
   // REV-20261230-06-F4: every archive is valid up to its tables, so only its one defect can
   // reject it, for the named reason. The control has no defect and is accepted.
   const reasons=JSON.parse(readFileSync(output+'/invalid/reasons.json','utf8'));
   assert.deepEqual(readdirSync(output+'/invalid').sort(),[...Object.keys(reasons).map(label=>label+'.coffeeos'),'reasons.json'].sort());
   for(const [label,reason] of Object.entries(reasons)) {
     const bytes=Array.from(readFileSync(output+'/invalid/'+label+'.coffeeos'));
     const outcome=await evaluate(`const db=await getDB(),b=await getBackups();const read=async()=>db.hashBackupContents((await db.captureDriveSnapshot()).snapshot.data);const before=await read(),data=new Uint8Array(${JSON.stringify(bytes)});
       await b.unpackBackup(data);let error=null;try{await b.prepareBackup(data);}catch(failure){error=failure.message;}return {error,unchanged:before===await read()};`);
     if(reason===null)assert.equal(outcome.error,null,label);else assert.ok(outcome.error?.includes(reason),`${label}: ${outcome.error}`);
     assert.equal(outcome.unchanged,true,label);
   }
   console.log('PASS independent PyArrow invalid-value/schema archives rejected for their own reason before mutation',Object.keys(reasons).length-1);
 }
 console.log('Browser storage:',await evaluate('return (await getDB()).getStorageMode();'));
 const result = process.env.TEST_MEMORY_ONLY ? {measurements:await checkBackupStress(evaluate)} : await checkBackups({sync,evaluate,waitFor,reload:async()=>{await api('/refresh',{});await waitFor(`document.querySelector('#app')?.getAttribute('aria-busy') === 'false'`);}});
 if(!process.env.TEST_MEMORY_ONLY){
   result.measurements.stress=await checkBackupStress(evaluate);
   console.log('PASS unique-photo STORE/DEFLATE backup stress',result.measurements.stress);
   assert.ok(result.example?.length>0,'Candidate archive was generated');
   assert.ok(result.roundtrip?.length>0,'Round-trip archive was generated');
 }
 mkdirSync(output,{recursive:true});
 if(result.example)writeFileSync(output+'/example-v6.coffeeos',new Uint8Array(result.example));
 console.log('Measurements:',result.measurements);
 if(result.roundtrip)writeFileSync(output+'/roundtrip.coffeeos',new Uint8Array(result.roundtrip));
 writeFileSync(output+(process.env.TEST_MEMORY_ONLY ? '/stress.json' : '/measured.json'),JSON.stringify(result.measurements,null,2)+'\n');
} finally {if(session)await api('',undefined,'DELETE');}
