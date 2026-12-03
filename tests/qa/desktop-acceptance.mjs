import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdtemp, mkdir, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspectScreen } from './visual-harness.mjs';

const dir=await mkdtemp(join(tmpdir(),'praxis-qa-desktop-'));
const bootstrap=join(dir,'bootstrap');
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:bootstrap};
const root=join(dir,'learning data');
const shared=join(dir,'shared');
const overrides={database:shared,session:shared,logs:shared,crashes:shared};
let app,page;
const errors=[];
async function launch(){
  app=await electron.launch({args:['.'],env,timeout:30000});
  page=await app.firstWindow();
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.waitForFunction(()=>Boolean(window.praxis?.getStorage));
  return page.evaluate(()=>window.praxis.getStorage());
}
async function close(){if(app){await app.close();app=undefined;page=undefined;}}
async function missing(path){await assert.rejects(stat(path),{code:'ENOENT'});}
try {
  await mkdir(shared);
  const sentinel=join(shared,'unrelated.txt');
  await writeFile(sentinel,'keep unrelated data');
  const first=await launch();
  assert.equal(first.configured,false);
  await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();
  const use=page.getByRole('button',{name:'Use this directory'});
  await use.waitFor();
  const choose=page.getByRole('button',{name:'Choose directory'});
  await inspectScreen(app,page,'first-run',[{role:'heading',name:'Praxis'},{role:'button',name:'Choose directory'},{role:'button',name:'Use this directory'}]);
  await choose.focus();
  await page.keyboard.press('Tab');
  assert.equal(await use.evaluate(el=>document.activeElement===el),true);
  await assert.rejects(page.evaluate(()=>window.praxis.configureStorage({root:'relative',overrides:{}})),/absolute/);
  await missing(join(bootstrap,'storage.json'));
  // Existing category data must never be taken over or removed.
  const collision=join(dir,'collision');
  await mkdir(join(collision,'library'),{recursive:true});
  await writeFile(join(collision,'library','keep'),'durable');
  await assert.rejects(page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),collision),/already exists/);
  assert.equal(await readFile(join(collision,'library','keep'),'utf8'),'durable');
  await missing(join(bootstrap,'storage.json'));
  const saved=await page.evaluate(config=>window.praxis.configureStorage(config),{root,overrides});
  assert.equal(saved.restartRequired,true);
  assert.equal(saved.root,root);
  for(const name of Object.keys(overrides)) assert.equal(saved.paths[name],join(shared,'Praxis-'+name));
  const pointer=JSON.parse(await readFile(join(bootstrap,'storage.json'),'utf8'));
  assert.deepEqual(pointer,{root,overrides});
  await close();
  const state=await launch();
  assert.equal(state.configured,true);
  assert.equal(state.restartRequired,false);
  assert.deepEqual(state.overrides,overrides);
  assert.deepEqual(state.paths,saved.paths);
  await page.getByRole('heading',{name:'Your library is empty'}).waitFor();
  await inspectScreen(app,page,'configured',[{role:'heading',name:'Praxis'},{role:'heading',name:'Your library is empty'}]);
  const runtime=await app.evaluate(({app})=>({
    userData:app.getPath('userData'),sessionData:app.getPath('sessionData'),
    logs:app.getPath('logs'),crashes:app.getPath('crashDumps')
  }));
  assert.deepEqual(runtime,{userData:state.paths.session,sessionData:state.paths.session,logs:state.paths.logs,crashes:state.paths.crashes});
  const dbPath=join(state.paths.database,'qa-probe.sqlite');
  const write=await app.evaluate((_,path)=>{
    const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
    const db=new DatabaseSync(path);
    try {
      db.exec("CREATE VIRTUAL TABLE sample USING fts5(value); INSERT INTO sample VALUES ('praxis durable');");
      return db.prepare("SELECT value FROM sample WHERE sample MATCH 'durable'").get()?.value;
    }finally{db.close();}
  },dbPath);
  assert.equal(write,'praxis durable');
  await close();
  await launch();
  const reopened=await app.evaluate((_,path)=>{
    const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
    const db=new DatabaseSync(path,{readOnly:true});
    try{return {value:db.prepare("SELECT value FROM sample WHERE sample MATCH 'durable'").get()?.value,integrity:db.prepare('PRAGMA integrity_check').get()?.integrity_check};}
    finally{db.close();}
  },dbPath);
  assert.deepEqual(reopened,{value:'praxis durable',integrity:'ok'});
  assert.equal(await readFile(sentinel,'utf8'),'keep unrelated data');
  assert.deepEqual(errors,[]);
  console.log('PASS: real Electron setup, invalid/colliding paths, keyboard focus, four overrides, restart, runtime paths, SQLite/FTS5 probe and unrelated file preservation');
  console.log(JSON.stringify({runtime,sqlite:reopened,platform:process.platform}));
} catch(error) {
  if(page) {
    await mkdir('qa-output',{recursive:true});
    await page.screenshot({path:'qa-output/desktop-failure.png',animations:'disabled'}).catch(()=>{});
  }
  throw error;
} finally {
  try{await close();}finally{await rm(dir,{recursive:true,force:true});}
}
