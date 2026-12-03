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
    if(version>2)throw new Error('Database was created by a newer Praxis version.');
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
