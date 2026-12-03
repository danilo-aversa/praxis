import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync, rmdirSync, unlinkSync, readdirSync } from 'node:fs';
import { dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { categories } from '../../shared/desktop.ts';
import type { Category, StorageConfig, StorageStatus } from '../../shared/desktop.ts';

function absolute(value: unknown): string {
  if (typeof value !== 'string' || !isAbsolute(value) || value.includes('\0')) throw new Error('Choose an absolute local path.');
  const result = normalize(value);
  if (dirname(result) === result || result.startsWith('\\\\')) throw new Error('Choose a local directory, not a drive root or network path.');
  return result;
}
export function key(path: string) { return process.platform === 'win32' ? normalize(path).toLowerCase() : normalize(path); }
export function canonical(value: string): string {
  let parent = value;
  const suffix: string[] = [];
  while (!existsSync(parent)) {
    // lstat detects dangling links that existsSync ignores.
    try { lstatSync(parent); throw new Error('Unsafe existing path: ' + parent); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
    if(dirname(parent)===parent)throw new Error('Storage volume is unavailable: '+parent);
    suffix.unshift(relative(dirname(parent), parent));
    parent = dirname(parent);
  }
  if (!lstatSync(parent).isDirectory() || key(realpathSync(parent)) !== key(parent)) throw new Error('Storage path must not traverse a symbolic link or junction: ' + parent);
  return resolve(parent, ...suffix);
}
export function overlaps(a: string, b: string) {
  const x = key(a), y = key(b);
  return x === y || x.startsWith(y + sep) || y.startsWith(x + sep);
}
export function validateConfig(input: unknown): StorageConfig {
  if (!input || typeof input !== 'object') throw new Error('Invalid storage configuration.');
  const value = input as Record<string,unknown>;
  if (!value.overrides || typeof value.overrides !== 'object' || Array.isArray(value.overrides)) throw new Error('Invalid overrides.');
  const overrides: Partial<Record<Category,string>> = {};
  for (const [category, path] of Object.entries(value.overrides)) {
    if (!categories.includes(category as Category)) throw new Error('Unknown storage category.');
    overrides[category as Category] = absolute(path);
  }
  return {root:absolute(value.root),overrides};
}
export function resolvedPaths(config: StorageConfig): Record<Category,string> {
  return Object.fromEntries(categories.map(category => [category, config.overrides[category] ?
    join(config.overrides[category]!, 'Praxis-' + category) : join(config.root, category)])) as Record<Category,string>;
}
export function pathsFor(config: StorageConfig): Record<Category,string> {
  const result = resolvedPaths(config);
  const actual = Object.values(result).map(canonical);
  for (let i=0;i<actual.length;i++) for (let j=i+1;j<actual.length;j++) {
    if (overlaps(actual[i]!, actual[j]!)) throw new Error('Storage categories must not overlap.');
  }
  return result;
}
export function readConfig(file: string): StorageConfig | null {
  if (!existsSync(file)) return null;
  return validateConfig(JSON.parse(readFileSync(file,'utf8')));
}
export function loadConfig(file: string): StorageConfig | null {
  const config = readConfig(file);
  if (!config) return null;
  for (const path of Object.values(pathsFor(config))) if (!existsSync(path)) throw new Error('Configured directory is unavailable: ' + path + '. Reconnect it before restarting Praxis.');
  return config;
}
export function status(config: StorageConfig | null, defaultRoot: string, restartRequired = false): StorageStatus {
  const current = config ?? {root:defaultRoot,overrides:{}};
  return {...current,configured:config !== null,defaultRoot,paths:resolvedPaths(current),restartRequired};
}
export function atomicJSON(file: string, input: unknown): void {
  mkdirSync(dirname(file),{recursive:true});
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temporary,JSON.stringify(input,null,2)+'\n',{flag:'wx',mode:0o600,flush:true});
    renameSync(temporary,file);
  } finally { if(existsSync(temporary))unlinkSync(temporary); }
}
export function initializeConfig(file: string, input: unknown): StorageConfig {
  if (existsSync(file)) throw new Error('Storage already configured; use relocation.');
  const config = validateConfig(input);
  const paths = pathsFor(config);
  const journal = file + '.setup';
  let plan: {config:StorageConfig; created:string[]};
  if(existsSync(journal)){
    plan=JSON.parse(readFileSync(journal,'utf8'));
    if(JSON.stringify(resolvedPaths(validateConfig(plan.config)))!==JSON.stringify(paths))throw new Error('An interrupted setup exists. Retry with the original directories.');
    if(!Array.isArray(plan.created)||plan.created.some(p=>!Object.values(paths).includes(p)))throw new Error('Invalid setup recovery record.');
  } else {
    for(const path of Object.values(paths))if(existsSync(path))throw new Error('A managed directory already exists: '+path);
    plan={config,created:[]};atomicJSON(journal,plan);
  }
  try {
    for(const path of Object.values(paths)){
      if(existsSync(path)){
        if(!plan.created.includes(path))throw new Error('Unowned directory appeared during setup: '+path);
        canonical(path);
        if(readdirSync(path).length)throw new Error('Interrupted setup directory is not empty: '+path);
        continue;
      }
      mkdirSync(dirname(path),{recursive:true});
      // Record intent before creation; never remove a non-empty directory on failure.
      if(!plan.created.includes(path)){plan.created.push(path);atomicJSON(journal,plan);}
      mkdirSync(path);
    }
    atomicJSON(file,config);
    try{unlinkSync(journal);}catch{/* committed pointer is authoritative */}
    return config;
  }catch(error){
    for(const path of plan.created){try{canonical(path);rmdirSync(path);}catch{/* preserve contents and recovery record */}}
    throw error;
  }
}
