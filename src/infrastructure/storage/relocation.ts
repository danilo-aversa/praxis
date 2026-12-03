import { createHash, randomUUID } from 'node:crypto';
import { closeSync, copyFileSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, renameSync, statfsSync, statSync, unlinkSync, constants } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { categories } from '../../shared/desktop.ts';
import type { Category, StorageConfig } from '../../shared/desktop.ts';
import { atomicJSON, canonical, key, overlaps, pathsFor, validateConfig } from './config.ts';
import { checkpointDatabase } from './database.ts';

type Entry={name:string;kind:'file'|'dir';size:number;hash?:string};
type Plan={id:string;from:StorageConfig;to:StorageConfig;started:boolean;ready:Category[]};
const uuid=/^[0-9a-f-]{36}$/;
const same=(a:StorageConfig,b:StorageConfig)=>JSON.stringify(pathsFor(a))===JSON.stringify(pathsFor(b));
function digest(path:string,check:()=>void=()=>{}):string{
  const hash=createHash('sha256'),fd=openSync(path,'r'),buf=Buffer.alloc(1024*1024);
  try{for(;;){check();const n=readSync(fd,buf,0,buf.length,null);if(!n)break;hash.update(buf.subarray(0,n));}}finally{closeSync(fd);}
  return hash.digest('hex');
}
function manifest(root:string,check:()=>void=()=>{}):Entry[]{
  canonical(root);const result:Entry[]=[];
  function walk(dir:string){
    for(const name of readdirSync(dir).sort()){
      check();
      const path=join(dir,name),s=lstatSync(path),rel=relative(root,path);
      if(s.isSymbolicLink())throw new Error('Relocation refuses symbolic links and junctions: '+path);
      if(s.isDirectory()){canonical(path);result.push({name:rel,kind:'dir',size:0});walk(path);}
      else if(s.isFile()){result.push({name:rel,kind:'file',size:s.size,hash:digest(path,check)});}
      else throw new Error('Relocation refuses special files: '+path);
    }
  }
  walk(root);return result;
}
function equal(a:Entry[],b:Entry[]){return JSON.stringify(a)===JSON.stringify(b);}
function journal(file:string){return file+'.relocation';}
export function readPlan(file:string):Plan|null{
  if(!existsSync(journal(file)))return null;
  const value=JSON.parse(readFileSync(journal(file),'utf8')) as Plan;
  if(!uuid.test(value.id)||typeof value.started!=='boolean'||!Array.isArray(value.ready)||value.ready.some(c=>!categories.includes(c)))throw new Error('Invalid relocation record.');
  return {...value,from:validateConfig(value.from),to:validateConfig(value.to)};
}
function changed(from:StorageConfig,to:StorageConfig):Category[]{
  const a=pathsFor(from),b=pathsFor(to),result=categories.filter(c=>key(a[c])!==key(b[c]));
  for(const c of result)for(const d of categories)if(overlaps(a[d],b[c]))throw new Error('Relocation destination overlaps current storage: '+b[c]);
  return result;
}
export function scheduleRelocation(file:string,from:StorageConfig,input:unknown):StorageConfig{
  if(readPlan(file))throw new Error('A relocation is already pending.');
  const to=validateConfig(input),dest=pathsFor(to),changes=changed(from,to);
  if(!changes.length)throw new Error('No directory changes.');
  for(const c of changes)if(existsSync(dest[c]))throw new Error('Destination already exists: '+dest[c]);
  const id=randomUUID();
  for(const c of changes)for(const path of [dest[c]+'.praxis-relocate-'+id,dest[c]+'.praxis-relocate-'+id+'.file'])if(existsSync(path))throw new Error('Relocation staging path already exists.');
  atomicJSON(journal(file),{id,from,to,started:false,ready:[]} satisfies Plan);
  return to;
}
export function cancelRelocation(file:string):void{
  const plan=readPlan(file);if(!plan)return;
  // Never delete source or copies, even if a failed relocation already copied data.
  unlinkSync(journal(file));
}
function available(path:string):{device:number;bytes:number}{
  let parent=dirname(path);while(!existsSync(parent)){if(dirname(parent)===parent)throw new Error('Destination volume is unavailable: '+path);parent=dirname(parent);}
  canonical(parent);const s=statfsSync(parent);return {device:statSync(parent).dev,bytes:s.bavail*s.bsize};
}
// Called before Electron opens session files, while the single-instance lock is held.
export function applyRelocation(file:string,current:StorageConfig,afterCopy?:(category:Category)=>void,check:()=>void=()=>{}):StorageConfig{
  const plan=readPlan(file);if(!plan)return current;
  if(same(current,plan.to)){unlinkSync(journal(file));return current;}
  if(!same(current,plan.from))throw new Error('Relocation source no longer matches configuration.');
  const from=pathsFor(plan.from),to=pathsFor(plan.to),changes=changed(plan.from,plan.to);
  for(const path of Object.values(from))if(!existsSync(path))throw new Error('Relocation source unavailable: '+path);
  checkpointDatabase(from.database);
  const snapshots=new Map<Category,Entry[]>(),volumes=new Map<number,{required:number;available:number}>();
  for(const c of changes){
    const snapshot=manifest(from[c],check);snapshots.set(c,snapshot);
    if(existsSync(to[c])){
      if(!plan.ready.includes(c)||!equal(snapshot,manifest(to[c],check)))throw new Error('Destination is not a verified relocation copy: '+to[c]);
      continue;
    }
    const volume=available(to[c]), prior=volumes.get(volume.device)??{required:0,available:volume.bytes};
    prior.required+=snapshot.reduce((sum,e)=>sum+e.size,0);volumes.set(volume.device,prior);
  }
  for(const v of volumes.values())if(v.required>v.available)throw new Error('Insufficient free space for relocation.');
  plan.started=true;atomicJSON(journal(file),plan);
  for(const c of changes){
    const snapshot=snapshots.get(c)!;
    if(existsSync(to[c]))continue;
    const staging=to[c]+'.praxis-relocate-'+plan.id;
    mkdirSync(dirname(staging),{recursive:true});
    if(!existsSync(staging))mkdirSync(staging);
    canonical(staging);
    const temporary=staging+'.file';
    // The journal reserves this exact temporary file; remove incomplete copy only.
    try{const st=lstatSync(temporary);if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1)throw new Error('Unsafe relocation temporary file.');unlinkSync(temporary);}
    catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    // Resume only from matching copies. Unknown files or mismatches stop recovery; nothing is deleted.
    const expected=new Map(snapshot.map(e=>[e.name,e]));
    for(const entry of manifest(staging,check)){if(JSON.stringify(entry)!==JSON.stringify(expected.get(entry.name)))throw new Error('Unverified partial relocation data: '+staging);}
    for(const entry of snapshot){
      check();
      const dest=join(staging,entry.name);canonical(dirname(dest));
      if(entry.kind==='dir'){if(!existsSync(dest))mkdirSync(dest);}
      else if(!existsSync(dest)){
        copyFileSync(join(from[c],entry.name),temporary,constants.COPYFILE_EXCL);
        if(digest(temporary,check)!==entry.hash)throw new Error('Relocation file verification failed.');
        renameSync(temporary,dest);
      }
    }
    if(!equal(snapshot,manifest(staging,check)))throw new Error('Relocation copy verification failed.');
    if(!plan.ready.includes(c)){plan.ready.push(c);atomicJSON(journal(file),plan);}
    renameSync(staging,to[c]);afterCopy?.(c);
  }
  for(const c of changes){
    const expected=snapshots.get(c)!;
    if(!equal(expected,manifest(to[c],check))||!equal(expected,manifest(from[c],check)))throw new Error('Final relocation verification failed; source or destination changed.');
  }
  check();atomicJSON(file,plan.to);
  unlinkSync(journal(file));return plan.to;
}
