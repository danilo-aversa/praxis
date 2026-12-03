import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdtemp,mkdir,writeFile,readFile,rm,stat,symlink,lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launchDesktop,readyPage,homeReady } from './desktop-session.mjs';
import { snapshot,assertPreserved,assertRemoved } from './storage-fixture.mjs';

const dir=await mkdtemp(join(tmpdir(),'praxis-qa-lifecycle-'));
const bootstrap=join(dir,'bootstrap'),root=join(dir,'data root'),shared=join(dir,'shared root');
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:bootstrap};
const overrides={database:shared,session:shared,logs:shared,crashes:shared};
let app,page,link;
const errors=[];
async function launch(){app=await launchDesktop(env);page=await readyPage(app);await page.context().setOffline(true);page.on('pageerror',e=>errors.push(String(e)));return page.evaluate(()=>window.praxis.getStorage());}
async function close(){if(app){await app.close();app=undefined;page=undefined;}}
const missing=path=>assert.rejects(stat(path),{code:'ENOENT'});
const call=(method,...args)=>page.evaluate(({method,args})=>window.praxis[method](...args),{method,args});
const readDb=(path,action)=>{const db=new DatabaseSync(path);try{db.exec('PRAGMA busy_timeout=5000');return action(db);}finally{db.close();}};
function checkDatabase(path){return readDb(path,db=>({
  version:db.prepare('PRAGMA user_version').get().user_version,
  integrity:db.prepare('PRAGMA integrity_check').get().integrity_check,
  record:db.prepare("SELECT value FROM learner_records WHERE id='qa-record'").get()?.value,
  search:db.prepare("SELECT content_id FROM library_search WHERE library_search MATCH 'regression'").get()?.content_id
}));}
try {
  await mkdir(shared);const sentinel=join(shared,'unrelated.txt');await writeFile(sentinel,'unrelated');
  assert.equal((await launch()).configured,false);
  const appearanceSupported=await page.evaluate(()=>typeof window.praxis.getAppearance==='function');
  const prefs={theme:'Aurora',mode:'dark',textScale:1.25,resourceSaver:true};
  assert.ok(appearanceSupported,'integrated appearance service missing');
  if(appearanceSupported){
    assert.deepEqual(await call('setAppearance',prefs),prefs);
    await assert.rejects(call('setAppearance',{textScale:3}),/scale|appearance|invalid/i);
    assert.deepEqual(await call('getAppearance'),prefs);
  }else console.log('PENDING durable appearance: not in this candidate');
  await page.getByRole('button',{name:'Use this directory'}).waitFor();
  await assert.rejects(call('configureStorage',{root:'relative',overrides:{}}),/absolute/);
  const collision=join(dir,'collision');await mkdir(join(collision,'library'),{recursive:true});await writeFile(join(collision,'library','keep'),'durable');
  await assert.rejects(call('configureStorage',{root:collision,overrides:{}}),/already exists/);
  assert.equal(await readFile(join(collision,'library','keep'),'utf8'),'durable');
  await missing(join(bootstrap,'storage.json'));
  const saved=await call('configureStorage',{root,overrides});assert.equal(saved.restartRequired,true);
  await close();const state=await launch();await homeReady(page);
  if(appearanceSupported)assert.deepEqual(await call('getAppearance'),prefs);
  assert.deepEqual(state.overrides,overrides);assert.deepEqual(state.paths,saved.paths);
  const runtime=await app.evaluate(({app})=>({userData:app.getPath('userData'),sessionData:app.getPath('sessionData'),logs:app.getPath('logs'),crashes:app.getPath('crashDumps')}));
  assert.deepEqual(runtime,{userData:state.paths.session,sessionData:state.paths.session,logs:state.paths.logs,crashes:state.paths.crashes});
  const dbPath=join(state.paths.database,'praxis.sqlite');
  const initialSchema=checkDatabase(dbPath).version;
  assert.ok(initialSchema>=2,'Foundation backup migration missing');
  const owned=join(state.paths.cache,'praxis-managed');await mkdir(owned,{recursive:true});
  const rows=[];const old=Date.now()-45*86400000;
  async function seed(label,active=0,pinned=0,referenced=0,created=old,category='cache'){
    const id=randomUUID(),folder=join(state.paths[category],'praxis-managed');await mkdir(folder,{recursive:true});
    const path=join(folder,id);await writeFile(path,label);
    rows.push({id,path,category,created,active,pinned,referenced,label});return rows.at(-1);
  }
  const eligible=await seed('expired');const active=await seed('active',1);const pinned=await seed('pinned',0,1);const referenced=await seed('referenced',0,0,1);
  const fresh=await seed('fresh',0,0,0,Date.now());
  const outside=join(dir,'external');await mkdir(outside);await writeFile(join(outside,'keep'),'external');
  const unsafe=await seed('unsafe');await rm(unsafe.path);
  try{await symlink(outside,unsafe.path,process.platform==='win32'?'junction':'dir');link=unsafe.path;}catch(error){if(!['EPERM','EACCES','ENOTSUP','ENOSYS','EOPNOTSUPP'].includes(error.code))throw error;console.log('SKIP link boundary: '+error.code);rows.splice(rows.indexOf(unsafe),1);}
  const unknown=join(owned,'unregistered.txt');await writeFile(unknown,'unknown');
  const durable=join(state.paths.library,'course.json');await writeFile(durable,'durable lesson');
  // Fixture-only writes into the actual application schema. All behavior under test goes through real IPC.
  readDb(dbPath,db=>{
    db.prepare('INSERT INTO learner_records VALUES (?,?)').run('qa-record','retained');
    db.prepare('INSERT INTO library_search VALUES (?,?)').run('qa-course','regression evidence');
    const insert=db.prepare('INSERT INTO artifacts(id,category,created,active,pinned,referenced) VALUES (?,?,?,?,?,?)');
    for(const x of rows)insert.run(x.id,x.category,x.created,x.active,x.pinned,x.referenced);
  });
  assert.equal(checkDatabase(dbPath).integrity,'ok');
  await call('setRetention','cache',{maxAgeMs:30*86400000,maxBytes:1024*1024});
  await assert.rejects(call('setRetention','cache',{maxAgeMs:-1,maxBytes:1}),/Invalid/);
  const before=await snapshot(state.paths.cache);
  const preview=await call('previewCleanup');
  assert.deepEqual(preview.entries.filter(x=>x.category==='cache').map(x=>x.id),[eligible.id]);
  if(link)assert.ok(preview.errors.length>0,'unsafe registered link must be reported');
  const clean=await call('cleanStorage');const after=await snapshot(state.paths.cache);
  assert.equal(assertRemoved(before,after,['praxis-managed/'+eligible.id]),clean.reclaimedBytes);
  assertPreserved(before,after,[active,pinned,referenced,fresh].map(x=>'praxis-managed/'+x.id).concat('praxis-managed/unregistered.txt'));
  if(link){assert.ok((await lstat(link)).isSymbolicLink());assert.equal(await readFile(join(outside,'keep'),'utf8'),'external');await rm(link,{recursive:true,force:true});link=undefined;}
  assert.equal(await readFile(durable,'utf8'),'durable lesson');
  assert.equal((await call('cleanStorage')).removed,0);
  await call('setRetention','cache',{maxAgeMs:30*86400000,maxBytes:0});
  assert.equal((await call('previewCleanup')).entries.some(x=>x.id===fresh.id),true);
  await call('cleanStorage');await missing(fresh.path);
  // Size pressure must not evict protected or active records even if the limit cannot be met.
  for(const x of [active,pinned,referenced])assert.equal(await readFile(x.path,'utf8'),x.label);
  for(let i=0;i<5;i++){
    const x=await seed('cycle-'+i,0,0,0,Date.now());
    readDb(dbPath,db=>db.prepare('INSERT INTO artifacts(id,category,created,active,pinned,referenced) VALUES (?,?,?,?,?,?)').run(x.id,x.category,x.created,0,0,0));
    await call('cleanStorage');await missing(x.path);
  }
  const usage=await call('inspectStorage');assert.equal(usage.categories.find(x=>x.category==='cache').policy.maxBytes,0);
  const backup=await call('backupDatabase');assert.ok(backup.startsWith(state.paths.backups));assert.deepEqual(checkDatabase(backup),checkDatabase(dbPath));
  const canceled=join(dir,'canceled');
  await call('scheduleRelocation',{root:canceled,overrides:{}});await call('cancelRelocation');await missing(canceled);
  const blocked=join(dir,'blocked');
  await call('scheduleRelocation',{root:blocked,overrides:{}});
  await mkdir(join(blocked,'library'),{recursive:true});await writeFile(join(blocked,'library','collision'),'keep');
  await close();const recovered=await launch();assert.ok(recovered.recoveryError);assert.equal(recovered.root,root);
  assert.equal(await readFile(durable,'utf8'),'durable lesson');
  assert.equal(await readFile(join(blocked,'library','collision'),'utf8'),'keep');
  await call('cancelRelocation');await close();await launch();await homeReady(page);
  const moved=join(dir,'relocated');await call('scheduleRelocation',{root:moved,overrides:{}});
  await close();let relocated=await launch();
  if(relocated.restartRequired){
    assert.equal(relocated.root,moved);assert.equal(relocated.recoveryError,undefined);
    const isolated=await app.evaluate(({app})=>app.getPath('userData'));
    assert.notEqual(isolated,relocated.paths.session,'relocation receipt must not claim live final session');
    await close();relocated=await launch();
  }
  await homeReady(page);
  if(appearanceSupported)assert.deepEqual(await call('getAppearance'),prefs);
  assert.equal(relocated.root,moved);assert.equal(await readFile(join(relocated.paths.library,'course.json'),'utf8'),'durable lesson');assert.equal(await readFile(durable,'utf8'),'durable lesson');
  const relocatedDb=join(relocated.paths.database,'praxis.sqlite');assert.deepEqual(checkDatabase(relocatedDb),{version:initialSchema,integrity:'ok',record:'retained',search:'qa-course'});
  assert.equal(checkDatabase(dbPath).record,'retained');assert.equal(await readFile(sentinel,'utf8'),'unrelated');
  await close();await rm(relocatedDb);const missingDb=await launch();assert.ok(missingDb.recoveryError);await missing(relocatedDb);
  assert.deepEqual(errors,[]);
  console.log('PRAXIS_QA_LIFECYCLE_PASS '+JSON.stringify({platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,linkTest:rows.includes(unsafe),backup:true,relocation:true,sqlite:'ok',boundedCycles:5,appearanceSupported}));
}finally{try{await close();}finally{if(link)await rm(link,{recursive:true,force:true});await rm(dir,{recursive:true,force:true});}}
