import { lstatSync, realpathSync, mkdirSync, readdirSync, unlinkSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { categories, disposableCategories } from '../../shared/desktop.ts';
import type { Category, DisposableCategory, Retention, CleanupEntry, CleanupPreview, CleanupResult, StorageInspection } from '../../shared/desktop.ts';
import { canonical, key } from './config.ts';

const day=86400000, mib=1024*1024;
const defaults:Record<DisposableCategory,Retention>={
  cache:{maxAgeMs:30*day,maxBytes:1024*mib},
  staging:{maxAgeMs:day,maxBytes:1024*mib},
  downloads:{maxAgeMs:day,maxBytes:1024*mib},
  updates:{maxAgeMs:day,maxBytes:1024*mib},
  logs:{maxAgeMs:14*day,maxBytes:100*mib},
  crashes:{maxAgeMs:14*day,maxBytes:100*mib}
};
type Artifact={id:string;category:DisposableCategory;created:number;active:number;pinned:number;referenced:number};
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const missing=(error:unknown)=>(error as NodeJS.ErrnoException).code==='ENOENT';

export class Janitor {
  constructor(private readonly db:DatabaseSync,private readonly paths:Record<Category,string>){}
  private setting(name:string):unknown{
    const value=this.db.prepare('SELECT value FROM preferences WHERE key=?').get(name)?.value;
    return typeof value==='string'?JSON.parse(value):null;
  }
  private save(name:string,value:unknown){this.db.prepare('INSERT INTO preferences(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(name,JSON.stringify(value));}
  policy(category:DisposableCategory):Retention{
    return (this.setting('retention:'+category) as Retention|null)??defaults[category];
  }
  setRetention(category:DisposableCategory,policy:Retention):void{
    if(!disposableCategories.includes(category)||!policy||!Number.isSafeInteger(policy.maxAgeMs)||policy.maxAgeMs<0||!Number.isSafeInteger(policy.maxBytes)||policy.maxBytes<0)throw new Error('Invalid retention policy.');
    this.save('retention:'+category,{maxAgeMs:policy.maxAgeMs,maxBytes:policy.maxBytes});
  }
  private directory(category:DisposableCategory):string{
    if(!disposableCategories.includes(category))throw new Error('Category is not disposable.');
    canonical(this.paths[category]);
    const path=join(this.paths[category],'praxis-managed');canonical(path);return path;
  }
  private target(category:DisposableCategory,id:string):string{
    if(!validId.test(id))throw new Error('Invalid artifact identity.');
    return join(this.directory(category),id);
  }
  private rows():Artifact[]{return this.db.prepare('SELECT id,category,created,active,pinned,referenced FROM artifacts').all() as unknown as Artifact[];}
  private artifact(id:string):Artifact|undefined{return this.db.prepare('SELECT id,category,created,active,pinned,referenced FROM artifacts WHERE id=?').get(id) as unknown as Artifact|undefined;}
  private checked(row:Artifact):{path:string;bytes:number}{
    const path=this.target(row.category,row.id), st=lstatSync(path);
    if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||key(realpathSync(path))!==key(path))throw new Error('Unsafe managed artifact: '+row.id);
    return {path,bytes:st.size};
  }
  // Internal writers register before use. Renderer never receives arbitrary filesystem access.
  create(category:DisposableCategory,data:Uint8Array|string='',now=Date.now()):{id:string;path:string}{
    const id=randomUUID(),path=this.target(category,id);
    mkdirSync(this.directory(category),{recursive:true});
    this.db.prepare('INSERT INTO artifacts(id,category,created) VALUES(?,?,?)').run(id,category,now);
    try{writeFileSync(path,data,{flag:'wx'});return {id,path};}
    catch(error){this.db.prepare('DELETE FROM artifacts WHERE id=?').run(id);throw error;}
  }
  finish(id:string){this.db.prepare('UPDATE artifacts SET active=0 WHERE id=?').run(id);}
  protect(id:string,pinned:boolean,referenced:boolean){this.db.prepare('UPDATE artifacts SET pinned=?,referenced=? WHERE id=?').run(Number(pinned),Number(referenced),id);}
  recoverAbandoned(){this.db.exec('UPDATE artifacts SET active=0 WHERE active=1');}
  async withStaging<T>(fn:(path:string)=>Promise<T>|T):Promise<T>{
    const item=this.create('staging');
    try{return await fn(item.path);}
    finally{this.finish(item.id);const row=this.artifact(item.id);if(row)this.remove(row);}
  }
  preview(now=Date.now()):CleanupPreview{
    const entries:CleanupEntry[]=[],errors:string[]=[],rows=this.rows();
    for(const category of disposableCategories){
      const policy=this.policy(category);
      const owned:{row:Artifact;bytes:number}[]=[];
      for(const row of rows.filter(x=>x.category===category)){
        try{owned.push({row,bytes:this.checked(row).bytes});}catch(error){if(!missing(error))errors.push(String(error));}
      }
      let total=owned.reduce((sum,x)=>sum+x.bytes,0);
      for(const {row,bytes} of owned.sort((a,b)=>a.row.created-b.row.created||a.row.id.localeCompare(b.row.id))){
        if(row.active||row.pinned||row.referenced)continue;
        const reason=now-row.created>=policy.maxAgeMs?'age':total>policy.maxBytes?'size':null;
        if(reason){entries.push({id:row.id,category,bytes,reason});total-=bytes;}
      }
    }
    return {entries,bytes:entries.reduce((sum,x)=>sum+x.bytes,0),errors};
  }
  private remove(row:Artifact):{removed:boolean;bytes:number;error?:string}{
    try{
      const latest=this.artifact(row.id);
      if(!latest||latest.active||latest.pinned||latest.referenced)return {removed:false,bytes:0};
      const {path,bytes}=this.checked(latest);
      unlinkSync(path);
      this.db.prepare('DELETE FROM artifacts WHERE id=?').run(row.id);
      return {removed:true,bytes};
    }catch(error){
      if(missing(error)){this.db.prepare('DELETE FROM artifacts WHERE id=?').run(row.id);return {removed:false,bytes:0};}
      return {removed:false,bytes:0,error:String(error)};
    }
  }
  sweep(now=Date.now(),limit=Number.POSITIVE_INFINITY):CleanupResult{
    const preview=this.preview(now),result:CleanupResult={removed:0,reclaimedBytes:0,errors:[...preview.errors],completedAt:new Date(now).toISOString()};
    for(const item of preview.entries.slice(0,limit)){const row=this.artifact(item.id);if(!row)continue;const done=this.remove(row);if(done.removed){result.removed++;result.reclaimedBytes+=done.bytes;}if(done.error)result.errors.push(done.error);}
    // Missing records (e.g. crash between file removal and registry deletion) are harmless.
    for(const row of this.rows()){if(row.active||row.pinned||row.referenced)continue;try{this.checked(row);}catch(error){if(missing(error))this.db.prepare('DELETE FROM artifacts WHERE id=?').run(row.id);}}
    this.save('lastCleanup',result);return result;
  }
  inspect(check:()=>void=()=>{}):StorageInspection{
    const rows=this.rows();
    const usage=categories.map(category=>{
      check();
      const path=this.paths[category],errors:string[]=[];
      let bytes=0,ownedBytes=0;
      const walk=(dir:string)=>{
        check();
        try{
          canonical(dir);
          for(const name of readdirSync(dir)){check();const child=join(dir,name);try{const st=lstatSync(child);if(st.isSymbolicLink())continue;if(st.isDirectory())walk(child);else if(st.isFile())bytes+=st.size;}catch(error){check();errors.push(String(error));}}
        }catch(error){check();errors.push(String(error));}
      };
      walk(path);
      for(const row of rows.filter(x=>x.category===category)){check();try{ownedBytes+=this.checked(row).bytes;}catch(error){if(!missing(error))errors.push(String(error));}}
      return {category,path,bytes,ownedBytes,errors,policy:disposableCategories.includes(category as DisposableCategory)?this.policy(category as DisposableCategory):undefined};
    });
    return {categories:usage,lastCleanup:this.setting('lastCleanup') as CleanupResult|null};
  }
}
