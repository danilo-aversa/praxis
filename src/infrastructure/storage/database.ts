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
    if(version>1)throw new Error('Database was created by a newer Praxis version.');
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
export async function backupDatabase(db:DatabaseSync,directory:string):Promise<string>{
  canonical(directory);mkdirSync(directory,{recursive:true});
  const id=randomUUID(), final=join(directory,'praxis-'+id+'.sqlite'), temporary=final+'.partial';
  try{
    await backup(db,temporary);
    const copy=new DatabaseSync(temporary,{readOnly:true});
    try{if(copy.prepare('PRAGMA quick_check').get()?.quick_check!=='ok')throw new Error('Backup integrity check failed.');}finally{copy.close();}
    renameSync(temporary,final);return final;
  }catch(error){if(existsSync(temporary))unlinkSync(temporary);throw error;}
}
