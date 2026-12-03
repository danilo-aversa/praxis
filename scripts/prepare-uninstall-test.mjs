import { _electron as electron } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root=join(process.env.RUNNER_TEMP,'praxis-uninstall-fixture');
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(root,'bootstrap')};
const launch=()=>electron.launch({executablePath:process.env.PRAXIS_EXECUTABLE,args:[],env,timeout:60000});
let app;
try{
  await mkdir(root,{recursive:true});
  app=await launch();const page=await app.firstWindow();
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),join(root,'data'));
  await app.close();app=undefined;
  app=await launch();const next=await app.firstWindow();
  const state=await next.evaluate(()=>window.praxis.getStorage());assert.equal(state.configured,true);assert.equal(state.recoveryError,undefined);
  await next.evaluate(()=>window.praxis.setAppearance({theme:'Graphite'}));
  await writeFile(join(state.paths.library,'preservation.txt'),'keep after uninstall');
  const backup=await next.evaluate(()=>window.praxis.backupDatabase());assert.ok(backup.endsWith('.sqlite'));
  await writeFile(join(root,'expected.json'),JSON.stringify({library:join(state.paths.library,'preservation.txt'),db:join(state.paths.database,'praxis.sqlite'),backup,appearance:join(env.PRAXIS_BOOTSTRAP_DIR,'appearance.json')}));
}finally{if(app)await app.close();}
