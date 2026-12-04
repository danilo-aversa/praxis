import assert from 'node:assert/strict';
// Only for explicitly closed disposable QA profiles. Preserve the C tables and
// evidence while reconstructing exactly a v5 database from the v6 schema.
export function dropExplorerSchema(db){
 assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);
 const names=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'explorer_%'").all().map(r=>r.name).sort();
 assert.deepEqual(names,['explorer_catalog','explorer_sessions'],'update explicit v6 downgrade fixture on schema change');
 db.exec('BEGIN IMMEDIATE');
 try{db.exec('DROP TABLE explorer_sessions; DROP TABLE explorer_catalog; PRAGMA user_version=5;');db.exec('COMMIT');}
 catch(e){db.exec('ROLLBACK');throw e;}
}
