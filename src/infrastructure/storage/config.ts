import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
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
function canonical(value: string): string {
  let parent = value;
  const suffix: string[] = [];
  while (!existsSync(parent)) {
    suffix.unshift(relative(dirname(parent), parent));
    parent = dirname(parent);
  }
  if (!lstatSync(parent).isDirectory()) throw new Error('Storage parent must be a directory.');
  return resolve(realpathSync(parent), ...suffix);
}
function key(path: string) { return process.platform === 'win32' ? path.toLowerCase() : path; }
function overlaps(a: string, b: string) {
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
export function pathsFor(config: StorageConfig): Record<Category,string> {
  const result = Object.fromEntries(categories.map(category => [category, config.overrides[category] ?
    join(config.overrides[category]!, 'Praxis-' + category) : join(config.root, category)])) as Record<Category,string>;
  const actual = Object.values(result).map(canonical);
  for (let i=0;i<actual.length;i++) for (let j=i+1;j<actual.length;j++) {
    if (overlaps(actual[i]!, actual[j]!)) throw new Error('Storage categories must not overlap.');
  }
  return result;
}
export function loadConfig(file: string): StorageConfig | null {
  if (!existsSync(file)) return null;
  const config = validateConfig(JSON.parse(readFileSync(file,'utf8')));
  pathsFor(config);
  if (!existsSync(config.root)) throw new Error('Configured data root is unavailable; reconnect it before starting Praxis.');
  for (const path of Object.values(config.overrides)) if (path && !existsSync(path)) throw new Error('Configured override is unavailable.');
  return config;
}
export function status(config: StorageConfig | null, defaultRoot: string, restartRequired = false): StorageStatus {
  const current = config ?? {root:defaultRoot,overrides:{}};
  return {...current,configured:config !== null,defaultRoot,paths:pathsFor(current),restartRequired};
}
export function initializeConfig(file: string, input: unknown): StorageConfig {
  if (existsSync(file)) throw new Error('Storage already configured; relocation is not implemented yet.');
  const config = validateConfig(input);
  const paths = pathsFor(config);
  // Only directories newly created by this operation may receive managed data.
  for (const path of Object.values(paths)) if (existsSync(path)) throw new Error('A managed directory already exists: ' + path);
  for (const path of Object.values(paths)) mkdirSync(path,{recursive:true});
  mkdirSync(dirname(file),{recursive:true});
  const temporary = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temporary,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
  renameSync(temporary,file);
  return config;
}
