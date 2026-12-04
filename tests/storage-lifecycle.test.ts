import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { initializeConfig, loadConfig, pathsFor, readConfig } from '../src/infrastructure/storage/config.ts';
import { backupDatabase, openDatabase, databaseName, recoverBackupJobs } from '../src/infrastructure/storage/database.ts';
import { Janitor } from '../src/infrastructure/storage/janitor.ts';
import { applyRelocation, readPlan, scheduleRelocation, cancelRelocation } from '../src/infrastructure/storage/relocation.ts';
import { createSetupSession, recoverSetupSession } from '../src/infrastructure/storage/setup-session.ts';

const roots:string[]=[];
const dbs:DatabaseSync[]=[];
function fixture(){
  const dir=mkdtempSync(join(tmpdir(),'praxis-lifecycle-'));roots.push(dir);
  const file=join(dir,'bootstrap','storage.json'),config=initializeConfig(file,{root:join(dir,'data'),overrides:{}});
  const paths=pathsFor(config);
  return {dir,file,config,paths};
}
function open(path:string){const db=openDatabase(path);dbs.push(db);return db;}
afterEach(()=>{for(const db of dbs.splice(0)){try{db.close();}catch{}}for(const dir of roots.splice(0))rmSync(dir,{recursive:true,force:true});});
describe('persistent SQLite',()=>{
  it('migrates, stores records, indexes FTS5 and makes a consistent backup of a live WAL database',async()=>{
    const f=fixture(),db=open(f.paths.database);
    db.prepare('INSERT INTO learner_records VALUES (?,?)').run('lesson-1','progress');
    db.prepare('INSERT INTO library_search VALUES (?,?)').run('lesson-1','computer architecture');
    expect(db.prepare("SELECT content_id FROM library_search WHERE library_search MATCH 'architecture'").get()?.content_id).toBe('lesson-1');
    const path=await backupDatabase(db,f.paths.backups);
    const copy=new DatabaseSync(path,{readOnly:true});
    try{expect(copy.prepare('SELECT value FROM learner_records').get()?.value).toBe('progress');expect(copy.prepare('PRAGMA quick_check').get()?.quick_check).toBe('ok');}finally{copy.close();}
    db.close();const again=open(f.paths.database);
    expect(again.prepare('PRAGMA user_version').get()?.user_version).toBe(6);
    expect(again.prepare('SELECT value FROM learner_records').get()?.value).toBe('progress');
  });
});
describe('backup recovery',()=>{
  it('migrates schema v1 and removes only recorded incomplete backups',()=>{
    const f=fixture(),db=open(f.paths.database);
    db.exec('DROP TABLE explorer_sessions; DROP TABLE explorer_catalog; DROP TABLE progression_review_rewards; DROP TABLE progression_path_skips; DROP TABLE progression_paths; DROP TABLE progression_sessions; DROP TABLE progression_review_seen; DROP TABLE progression_reviews; DROP TABLE progression_objective_totals; DROP TABLE progression_observations; DROP TABLE progression_history_info; DROP TABLE progression_history; DROP TABLE progression_deferred; DROP TABLE progression_claims; DROP TABLE progression_reserved; DROP TABLE progression_unlocks; DROP TABLE progression_totals; DROP TABLE progression_allocations; DROP TABLE progression_grants; DROP TABLE content_index_pending; DROP TABLE content_search_docs; DROP TABLE content_compatible; DROP TABLE content_exact; DROP TABLE content_fts; DROP TABLE content_memberships; DROP TABLE content_collections; DROP TABLE kb_links; DROP TABLE kb_relations; DROP TABLE kb_memberships; DROP TABLE kb_concepts; DROP TABLE kb_topics; DROP TABLE content_draft_lessons; DROP TABLE content_drafts; DROP TABLE content_owned; DROP TABLE learning_resume; DROP TABLE learning_anchors; DROP TABLE learning_evidence; DROP TABLE learning_attempts; DROP TABLE learning_imports; DROP TABLE learning_revisions; DROP TABLE learning_courses; DROP TABLE backup_jobs; PRAGMA user_version=1');
    db.close();const migrated=open(f.paths.database);
    expect(migrated.prepare('PRAGMA user_version').get()?.user_version).toBe(6);
    const id='00000000-0000-4000-8000-000000000001';
    migrated.prepare('INSERT INTO backup_jobs VALUES (?)').run(id);
    const partial=join(f.paths.backups,'praxis-'+id+'.sqlite.partial');
    const unknown=join(f.paths.backups,'unowned.sqlite.partial');
    const durable=join(f.paths.backups,'praxis-'+id+'.sqlite');
    for(const path of [partial,unknown,durable])writeFileSync(path,'preserve unless recorded partial');
    expect(recoverBackupJobs(migrated,f.paths.backups)).toEqual([]);
    expect(existsSync(partial)).toBe(false);expect(existsSync(unknown)).toBe(true);expect(existsSync(durable)).toBe(true);
    expect(recoverBackupJobs(migrated,f.paths.backups)).toEqual([]);
  });
});
describe('registered artifact lifecycle',()=>{
  it('applies age and size; preserves active, pinned, referenced, unknown and durable files',()=>{
    const f=fixture(),db=open(f.paths.database),j=new Janitor(db,f.paths);
    j.setRetention('cache',{maxAgeMs:100,maxBytes:8});
    const old=j.create('cache','old!',0),large=j.create('cache','12345',100),active=j.create('cache','active',0),pinned=j.create('cache','pin',0),reference=j.create('cache','ref',0);
    for(const a of [old,large,pinned,reference])j.finish(a.id);
    j.protect(pinned.id,true,false);j.protect(reference.id,false,true);
    const unknown=join(f.paths.cache,'unowned');writeFileSync(unknown,'keep');
    const durable=join(f.paths.library,'course');writeFileSync(durable,'course');
    expect(j.preview(150).entries.map(x=>x.id)).toEqual([old.id,large.id]);
    const result=j.sweep(150);
    expect(result.reclaimedBytes).toBe(9);expect(result.removed).toBe(2);
    for(const path of [active.path,pinned.path,reference.path,unknown,durable,join(f.paths.database,databaseName)])expect(existsSync(path)).toBe(true);
    expect(j.sweep(150).reclaimedBytes).toBe(0);
    expect(j.inspect().categories.find(x=>x.category==='cache')?.ownedBytes).toBe(12);
  });
  it('cleans successful and failed staging operations and recovers abandoned ownership after restart',async()=>{
    const f=fixture(),db=open(f.paths.database),j=new Janitor(db,f.paths);
    let path='';
    await j.withStaging(p=>{path=p;writeFileSync(p,'work');});expect(existsSync(path)).toBe(false);
    await expect(j.withStaging(p=>{path=p;throw new Error('failed');})).rejects.toThrow('failed');expect(existsSync(path)).toBe(false);
    const abandoned=j.create('staging','interrupted',0);
    expect(j.sweep(2*86400000).removed).toBe(0);
    db.close();const recovered=new Janitor(open(f.paths.database),f.paths);recovered.recoverAbandoned();
    expect(recovered.sweep(2*86400000).reclaimedBytes).toBe(11);expect(existsSync(abandoned.path)).toBe(false);
  });
  it('refuses traversal through a junction or symlink substituted for managed directory',()=>{
    const f=fixture(),j=new Janitor(open(f.paths.database),f.paths),a=j.create('logs','owned',0);
    j.finish(a.id);
    const outside=join(f.dir,'outside');mkdirSync(outside);const target=join(outside,a.id);writeFileSync(target,'external');
    const managed=join(f.paths.logs,'praxis-managed');rmSync(managed,{recursive:true});
    symlinkSync(outside,managed,process.platform==='win32'?'junction':'dir');
    expect(j.sweep(30*86400000).removed).toBe(0);expect(readFileSync(target,'utf8')).toBe('external');
  });
});
describe('relocation',()=>{
  it('copies durable files and consistent SQLite, preserves source, resumes after an interruption',()=>{
    const f=fixture(),db=open(f.paths.database);
    db.prepare('INSERT INTO learner_records VALUES (?,?)').run('x','preserve');db.close();
    writeFileSync(join(f.paths.library,'course.json'),'course');
    const to={root:join(f.dir,'new'),overrides:{library:join(f.dir,'custom')}};
    scheduleRelocation(f.file,f.config,to);
    expect(()=>applyRelocation(f.file,f.config,()=>{throw new Error('simulated interruption');})).toThrow('simulated interruption');
    expect(readConfig(f.file)).toEqual(f.config);expect(readPlan(f.file)?.ready.length).toBe(1);
    const next=applyRelocation(f.file,f.config),paths=pathsFor(next);
    expect(loadConfig(f.file)).toEqual(to);expect(readPlan(f.file)).toBeNull();
    expect(readFileSync(join(paths.library,'course.json'),'utf8')).toBe('course');
    expect(readFileSync(join(f.paths.library,'course.json'),'utf8')).toBe('course');
    expect(open(paths.database).prepare('SELECT value FROM learner_records').get()?.value).toBe('preserve');
  });
  it('fails closed on existing destination or unavailable source and permits cancel',()=>{
    const f=fixture(),to={root:join(f.dir,'new'),overrides:{}};
    mkdirSync(join(to.root,'library'),{recursive:true});
    expect(()=>scheduleRelocation(f.file,f.config,to)).toThrow('already exists');
    rmSync(to.root,{recursive:true});
    scheduleRelocation(f.file,f.config,to);rmSync(f.paths.library,{recursive:true});
    expect(()=>applyRelocation(f.file,f.config)).toThrow('unavailable');
    expect(readConfig(f.file)).toEqual(f.config);cancelRelocation(f.file);expect(readPlan(f.file)).toBeNull();
  });
  it('rejects source symlinks without touching external files or configuration',()=>{
    const f=fixture(),outside=join(f.dir,'external');mkdirSync(outside);writeFileSync(join(outside,'keep'),'safe');
    symlinkSync(outside,join(f.paths.library,'link'),process.platform==='win32'?'junction':'dir');
    scheduleRelocation(f.file,f.config,{root:join(f.dir,'new'),overrides:{}});
    expect(()=>applyRelocation(f.file,f.config)).toThrow(/symbolic links|junctions/);
    expect(readConfig(f.file)).toEqual(f.config);expect(readFileSync(join(outside,'keep'),'utf8')).toBe('safe');
  });
});
describe('cooperative cancellation',()=>{
  it('cancels relocation before committing the new root and resumes intact',()=>{
    const f=fixture();writeFileSync(join(f.paths.library,'keep'),'durable');
    const target={root:join(f.dir,'new'),overrides:{}};
    scheduleRelocation(f.file,f.config,target);
    let calls=0;
    expect(()=>applyRelocation(f.file,f.config,undefined,()=>{if(++calls===3)throw new Error('cancelled');})).toThrow('cancelled');
    expect(readConfig(f.file)).toEqual(f.config);
    expect(readFileSync(join(f.paths.library,'keep'),'utf8')).toBe('durable');
    expect(applyRelocation(f.file,f.config)).toEqual(target);
  });
  it('does not swallow cancellation during recursive inspection',()=>{
    const f=fixture(),j=new Janitor(open(f.paths.database),f.paths);
    writeFileSync(join(f.paths.library,'keep'),'durable');
    expect(()=>j.inspect(()=>{throw new Error('cancelled');})).toThrow('cancelled');
    expect(readFileSync(join(f.paths.library,'keep'),'utf8')).toBe('durable');
  });
});
describe('setup session recovery',()=>{
  it('removes previously recorded abandoned setup session without touching unrelated data',()=>{
    const f=fixture(),pointer=join(f.dir,'setup.json'),old=createSetupSession(pointer);
    try{
      writeFileSync(join(old,'abandoned'),'temporary');
      const current=createSetupSession(pointer);
      expect(existsSync(old)).toBe(false);expect(existsSync(current)).toBe(true);
      recoverSetupSession(pointer);expect(existsSync(current)).toBe(false);
    }finally{if(existsSync(pointer))recoverSetupSession(pointer);if(existsSync(old))rmSync(old,{recursive:true,force:true});}
  });
});
