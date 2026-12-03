import { _electron as electron } from 'playwright';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'praxis-smoke-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
let app;
try {
  app=await electron.launch({args:['.'],env,timeout:30000});
  const page=await app.firstWindow();
  await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();
  assert.equal((await page.evaluate(()=>window.praxis.getStorage())).configured,false);
  const root=join(dir,'custom');
  const result=await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),root);
  assert.equal(result.restartRequired,true);
  await app.close();app=undefined;
  app=await electron.launch({args:['.'],env,timeout:30000});
  const next=await app.firstWindow();
  const state=await next.evaluate(()=>window.praxis.getStorage());
  assert.equal(state.root,root);assert.equal(state.configured,true);assert.equal(state.restartRequired,false);
  const embedded=await app.evaluate(async({app})=>{
    const { DatabaseSync }=process.getBuiltinModule('node:sqlite');
    const db=new DatabaseSync(':memory:');
    try{db.exec("CREATE VIRTUAL TABLE sample USING fts5(value); INSERT INTO sample VALUES ('praxis');");
      return {versions:process.versions,userData:app.getPath('userData'),match:db.prepare("SELECT value FROM sample WHERE sample MATCH 'praxis'").get()?.value};
    }finally{db.close();}
  });
  assert.equal(embedded.userData,state.paths.session);assert.equal(embedded.match,'praxis');
  console.log(JSON.stringify(embedded));
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
