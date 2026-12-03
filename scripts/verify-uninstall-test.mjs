import { readFile,stat } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const root=join(process.env.RUNNER_TEMP,'praxis-uninstall-fixture');
const expected=JSON.parse(await readFile(join(root,'expected.json'),'utf8'));
assert.equal(await readFile(expected.library,'utf8'),'keep after uninstall');
assert.equal(JSON.parse(await readFile(expected.appearance,'utf8')).preferences.theme,'Graphite');
for(const path of [expected.db,expected.backup]){
  assert.ok((await stat(path)).size>0);
  const db=new DatabaseSync(path,{readOnly:true});try{assert.equal(db.prepare('PRAGMA quick_check').get().quick_check,'ok');}finally{db.close();}
}
console.log('PRAXIS_NSIS_UNINSTALL_PRESERVATION_PASS');
