import { DatabaseSync, backup } from 'node:sqlite';
import { existsSync, lstatSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { canonical } from './config.ts';

export const databaseName='praxis.sqlite';
function validateDatabaseFiles(path:string){
  for(const name of [path,path+'-wal',path+'-shm',path+'-journal']){
    try{const st=lstatSync(name);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw new Error('Unsafe SQLite file: '+name);}
    catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  }
}
export function openDatabase(directory:string):DatabaseSync {
  canonical(directory);
  const path=join(directory,databaseName);
  validateDatabaseFiles(path);
  const db=new DatabaseSync(path);
  try{
    db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    const version=Number(db.prepare('PRAGMA user_version').get()?.user_version);
    if(version>6)throw new Error('Database was created by a newer Praxis version.');
    if(version===0){
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`
          CREATE TABLE preferences(key TEXT PRIMARY KEY, value TEXT NOT NULL);
          CREATE TABLE learner_records(id TEXT PRIMARY KEY, value TEXT NOT NULL);
          CREATE TABLE artifacts(id TEXT PRIMARY KEY, category TEXT NOT NULL, created INTEGER NOT NULL,
            active INTEGER NOT NULL DEFAULT 1, pinned INTEGER NOT NULL DEFAULT 0, referenced INTEGER NOT NULL DEFAULT 0);
          CREATE VIRTUAL TABLE library_search USING fts5(content_id UNINDEXED, text);
          PRAGMA user_version=1;
        `);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
    if(version<2){
      db.exec('BEGIN IMMEDIATE');
      try{db.exec('CREATE TABLE backup_jobs(id TEXT PRIMARY KEY); PRAGMA user_version=2;');db.exec('COMMIT');}
      catch(error){db.exec('ROLLBACK');throw error;}
    }
    if(version<3){
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`
          CREATE TABLE learning_courses(id TEXT PRIMARY KEY, active_revision TEXT NOT NULL);
          CREATE TABLE learning_revisions(course_id TEXT NOT NULL, revision_id TEXT NOT NULL, version INTEGER NOT NULL,
            digest TEXT NOT NULL, file_id TEXT NOT NULL UNIQUE, manifest TEXT NOT NULL,
            PRIMARY KEY(course_id,revision_id), UNIQUE(course_id,version));
          CREATE TABLE learning_imports(file_id TEXT PRIMARY KEY);
          CREATE TABLE learning_attempts(id TEXT PRIMARY KEY, course_id TEXT NOT NULL, revision_id TEXT NOT NULL,
            lesson_id TEXT NOT NULL, activity_id TEXT NOT NULL, passed INTEGER NOT NULL, payload TEXT NOT NULL, result TEXT NOT NULL,
            FOREIGN KEY(course_id,revision_id) REFERENCES learning_revisions(course_id,revision_id));
          CREATE INDEX learning_attempt_scope ON learning_attempts(course_id,revision_id,lesson_id,activity_id,passed);
          CREATE TABLE learning_evidence(id TEXT PRIMARY KEY, attempt_id TEXT NOT NULL REFERENCES learning_attempts(id),
            course_id TEXT NOT NULL, revision_id TEXT NOT NULL, lesson_id TEXT NOT NULL, activity_id TEXT NOT NULL,
            question_id TEXT NOT NULL, result TEXT NOT NULL, UNIQUE(course_id,revision_id,lesson_id,activity_id,question_id));
          CREATE TABLE learning_anchors(course_id TEXT NOT NULL, revision_id TEXT NOT NULL, lesson_id TEXT NOT NULL,
            block_id TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY(course_id,revision_id,lesson_id),
            FOREIGN KEY(course_id,revision_id) REFERENCES learning_revisions(course_id,revision_id));
          CREATE TABLE learning_resume(singleton INTEGER PRIMARY KEY CHECK(singleton=1), course_id TEXT NOT NULL, revision_id TEXT NOT NULL, lesson_id TEXT NOT NULL);
          PRAGMA user_version=3;
        `);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
    if(version<4){
      db.exec('BEGIN IMMEDIATE');
      try{
        db.exec(`
          CREATE TABLE content_owned(course_id TEXT PRIMARY KEY, fork_source TEXT);
          CREATE TABLE content_compatible(course_id TEXT NOT NULL, revision_id TEXT NOT NULL, lesson_id TEXT NOT NULL, source_revision TEXT NOT NULL, PRIMARY KEY(course_id,revision_id,lesson_id));
          CREATE TABLE content_drafts(id TEXT PRIMARY KEY, course_id TEXT NOT NULL, base_revision TEXT, version INTEGER NOT NULL, hash TEXT NOT NULL, updated TEXT NOT NULL, outline TEXT NOT NULL, fork_source TEXT);
          CREATE TABLE content_draft_lessons(draft_id TEXT NOT NULL REFERENCES content_drafts(id) ON DELETE CASCADE, lesson_id TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(draft_id,lesson_id));
          CREATE TABLE kb_topics(id TEXT PRIMARY KEY, version INTEGER NOT NULL, updated TEXT NOT NULL, label TEXT NOT NULL, description TEXT NOT NULL, parent_id TEXT REFERENCES kb_topics(id));
          CREATE TABLE kb_concepts(id TEXT PRIMARY KEY, version INTEGER NOT NULL, updated TEXT NOT NULL, payload TEXT NOT NULL);
          CREATE TABLE kb_memberships(concept_id TEXT NOT NULL REFERENCES kb_concepts(id) ON DELETE CASCADE, topic_id TEXT NOT NULL REFERENCES kb_topics(id), PRIMARY KEY(concept_id,topic_id));
          CREATE TABLE kb_relations(id TEXT PRIMARY KEY, from_id TEXT NOT NULL, to_id TEXT NOT NULL, kind TEXT NOT NULL, rationale TEXT NOT NULL, UNIQUE(from_id,to_id,kind));
          CREATE INDEX kb_relations_from ON kb_relations(from_id,kind);
          CREATE INDEX kb_relations_to ON kb_relations(to_id);
          CREATE TABLE kb_links(id TEXT PRIMARY KEY, concept_id TEXT NOT NULL, course_id TEXT NOT NULL, revision_id TEXT NOT NULL, lesson_id TEXT NOT NULL, objective_id TEXT NOT NULL, UNIQUE(concept_id,course_id,revision_id,lesson_id,objective_id));
          CREATE TABLE content_collections(id TEXT PRIMARY KEY, name TEXT NOT NULL, version INTEGER NOT NULL);
          CREATE TABLE content_memberships(collection_id TEXT NOT NULL, resource TEXT NOT NULL, PRIMARY KEY(collection_id,resource));
          CREATE VIRTUAL TABLE content_fts USING fts5(scope UNINDEXED, locator UNINDEXED, language UNINDEXED, title, identifiers, body, tokenize='unicode61 remove_diacritics 2');
          CREATE TABLE content_search_docs(rowid INTEGER PRIMARY KEY, scope TEXT NOT NULL, locator TEXT NOT NULL UNIQUE);
          CREATE INDEX content_search_scope ON content_search_docs(scope);
          CREATE TABLE content_exact(term TEXT NOT NULL, locator TEXT NOT NULL, scope TEXT NOT NULL, PRIMARY KEY(term,locator));
          CREATE INDEX content_exact_scope ON content_exact(scope);
          CREATE TABLE content_index_pending(scope TEXT PRIMARY KEY, error TEXT);
          INSERT INTO content_index_pending(scope) SELECT 'course:'||id FROM learning_courses;
          PRAGMA user_version=4;
        `);
        db.exec('COMMIT');
      }catch(error){db.exec('ROLLBACK');throw error;}
    }
    if(version<5){
      db.exec('BEGIN IMMEDIATE');
      try{db.exec(`CREATE TABLE progression_grants(slot TEXT PRIMARY KEY,id TEXT NOT NULL UNIQUE,attempt_id TEXT NOT NULL,kind TEXT NOT NULL,xp INTEGER NOT NULL CHECK(xp>=0 AND xp<=100),created TEXT NOT NULL,payload TEXT NOT NULL);
          CREATE INDEX progression_grants_attempt ON progression_grants(attempt_id);
          CREATE TABLE progression_allocations(slot TEXT NOT NULL REFERENCES progression_grants(slot),skill_id TEXT NOT NULL,xp INTEGER NOT NULL CHECK(xp>=0),PRIMARY KEY(slot,skill_id));
          CREATE TABLE progression_totals(id TEXT PRIMARY KEY,xp INTEGER NOT NULL CHECK(xp>=0));
          CREATE TABLE progression_unlocks(id TEXT PRIMARY KEY,created TEXT NOT NULL,source_id TEXT NOT NULL);
          CREATE TABLE progression_reserved(slot TEXT PRIMARY KEY);
          CREATE TABLE progression_claims(kind TEXT NOT NULL,objective_key TEXT NOT NULL,PRIMARY KEY(kind,objective_key));
          CREATE TABLE progression_deferred(slot TEXT PRIMARY KEY,payload TEXT NOT NULL,review_key TEXT);
          CREATE TABLE progression_history(course_id TEXT NOT NULL,revision_id TEXT NOT NULL,lesson_id TEXT NOT NULL,error INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(course_id,revision_id,lesson_id));
          CREATE TABLE progression_history_info(singleton INTEGER PRIMARY KEY CHECK(singleton=1),attempts INTEGER NOT NULL,cutoff INTEGER NOT NULL);
          INSERT INTO progression_history_info SELECT 1,count(*),coalesce(max(rowid),0) FROM learning_attempts;
          INSERT INTO progression_history(course_id,revision_id,lesson_id) SELECT DISTINCT course_id,revision_id,lesson_id FROM learning_attempts;
          CREATE TABLE progression_objective_totals(objective_key TEXT PRIMARY KEY,theory INTEGER NOT NULL,retention INTEGER NOT NULL);
          CREATE TABLE progression_observations(id TEXT PRIMARY KEY,objective_key TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL);
          CREATE INDEX progression_observations_objective ON progression_observations(objective_key,kind);
          CREATE INDEX progression_observations_kind ON progression_observations(kind);
          CREATE TABLE progression_reviews(id TEXT PRIMARY KEY,course_id TEXT NOT NULL,revision_id TEXT NOT NULL,lesson_id TEXT NOT NULL,objective_id TEXT NOT NULL,label TEXT NOT NULL,due INTEGER NOT NULL,stage INTEGER NOT NULL,cycle INTEGER NOT NULL,reason TEXT NOT NULL,last_result TEXT);
          CREATE INDEX progression_reviews_due ON progression_reviews(due,id);
          CREATE TABLE progression_review_seen(review_id TEXT NOT NULL,variant TEXT NOT NULL,PRIMARY KEY(review_id,variant));
          CREATE TABLE progression_sessions(id TEXT PRIMARY KEY,review_id TEXT NOT NULL,cycle INTEGER NOT NULL,started INTEGER NOT NULL,payload TEXT NOT NULL,result TEXT,choice_id TEXT);
          CREATE UNIQUE INDEX progression_sessions_cycle ON progression_sessions(review_id,cycle);
          CREATE TABLE progression_review_rewards(review_id TEXT NOT NULL,slot TEXT PRIMARY KEY REFERENCES progression_grants(slot));
          CREATE INDEX progression_review_rewards_objective ON progression_review_rewards(review_id);
          CREATE TABLE progression_paths(id TEXT PRIMARY KEY,version INTEGER NOT NULL,payload TEXT NOT NULL);
          CREATE TABLE progression_path_skips(path_id TEXT NOT NULL REFERENCES progression_paths(id) ON DELETE CASCADE,step_id TEXT NOT NULL,PRIMARY KEY(path_id,step_id));
          CREATE INDEX learning_evidence_attempt ON learning_evidence(attempt_id);
          PRAGMA user_version=5;`);db.exec('COMMIT');}
      catch(error){db.exec('ROLLBACK');throw error;}
    }
    if(version<6){
      db.exec('BEGIN IMMEDIATE');
      try{db.exec(`CREATE TABLE explorer_catalog(course_id TEXT NOT NULL,revision_id TEXT NOT NULL,lesson_id TEXT NOT NULL,block_id TEXT NOT NULL,definition TEXT NOT NULL,digest TEXT NOT NULL,title TEXT NOT NULL,search_text TEXT NOT NULL,PRIMARY KEY(course_id,revision_id,lesson_id,block_id),FOREIGN KEY(course_id,revision_id) REFERENCES learning_revisions(course_id,revision_id));
        CREATE TABLE explorer_sessions(id TEXT PRIMARY KEY,ref_key TEXT NOT NULL UNIQUE,version INTEGER NOT NULL,digest TEXT NOT NULL,payload TEXT NOT NULL,updated TEXT NOT NULL);
        PRAGMA user_version=6;`);db.exec('COMMIT');}catch(error){db.exec('ROLLBACK');throw error;}
    }
    return db;
  }catch(error){db.close();throw error;}
}
export function checkpointDatabase(directory:string):void {
  const path=join(directory,databaseName);
  if(!existsSync(path))return;
  canonical(directory);
  validateDatabaseFiles(path);
  const db=new DatabaseSync(path);
  try{
    const result=db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();
    if(Number(result?.busy)!==0)throw new Error('Database is busy; relocation cannot proceed.');
    if(db.prepare('PRAGMA quick_check').get()?.quick_check!=='ok')throw new Error('Database integrity check failed.');
  }finally{db.close();}
}
function backupPaths(directory:string,id:string){
  canonical(directory);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))throw new Error('Invalid backup identity.');
  const final=join(directory,'praxis-'+id+'.sqlite');
  return {final,temporary:final+'.partial'};
}
function clearPartial(db:DatabaseSync,directory:string,id:string):void{
  const {temporary}=backupPaths(directory,id);
  try{
    const st=lstatSync(temporary);
    if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw new Error('Unsafe partial backup: '+temporary);
    unlinkSync(temporary);
  }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  db.prepare('DELETE FROM backup_jobs WHERE id=?').run(id);
}
export function recoverBackupJobs(db:DatabaseSync,directory:string):string[]{
  const errors:string[]=[];
  for(const row of db.prepare('SELECT id FROM backup_jobs').all()){
    try{clearPartial(db,directory,String(row.id));}catch(error){errors.push(String(error));}
  }
  return errors;
}
export async function backupDatabase(db:DatabaseSync,directory:string):Promise<string>{
  canonical(directory);mkdirSync(directory,{recursive:true});
  const id=randomUUID(),{final,temporary}=backupPaths(directory,id);
  // A journal entry grants ownership of this particular incomplete file only.
  if(existsSync(final)||existsSync(temporary))throw new Error('Backup destination collision.');
  db.prepare('INSERT INTO backup_jobs VALUES (?)').run(id);
  try{
    await backup(db,temporary);
    const copy=new DatabaseSync(temporary,{readOnly:true});
    try{if(copy.prepare('PRAGMA quick_check').get()?.quick_check!=='ok')throw new Error('Backup integrity check failed.');}finally{copy.close();}
    renameSync(temporary,final);
    db.prepare('DELETE FROM backup_jobs WHERE id=?').run(id);
    return final;
  }catch(error){
    try{clearPartial(db,directory,id);}catch(cleanupError){console.warn('Incomplete backup retained for recovery:',cleanupError);}
    throw error;
  }
}
