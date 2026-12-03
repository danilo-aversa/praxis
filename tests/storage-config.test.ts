import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initializeConfig, loadConfig, pathsFor, validateConfig } from '../src/infrastructure/storage/config.ts';
const roots:string[]=[];
function fixture(){const dir=mkdtempSync(join(tmpdir(),'praxis-test-'));roots.push(dir);return dir;}
afterEach(()=>{for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});
describe('initial storage configuration',()=>{
  it('persists custom root and independent override',()=>{
    const dir=fixture(),file=join(dir,'bootstrap','storage.json'),root=join(dir,'data');
    const config=initializeConfig(file,{root,overrides:{database:join(dir,'external')}});
    expect(loadConfig(file)).toEqual(config);
    expect(existsSync(pathsFor(config).database)).toBe(true);
    expect(pathsFor(config).database).toBe(join(dir,'external','Praxis-database'));
    expect(()=>initializeConfig(file,{root,overrides:{}})).toThrow();
  });
  it('rejects unknown categories and relative paths',()=>{
    expect(()=>validateConfig({root:'relative',overrides:{}})).toThrow();
    expect(()=>validateConfig({root:fixture(),overrides:{unknown:fixture()}})).toThrow();
  });
  it('refuses existing managed directories without deleting content',()=>{
    const root=fixture(),path=join(root,'library');mkdirSync(path);writeFileSync(join(path,'keep'),'durable');
    expect(()=>initializeConfig(join(root,'bootstrap.json'),{root,overrides:{}})).toThrow();
    expect(existsSync(join(path,'keep'))).toBe(true);
  });
  it('does not silently replace unavailable configured data',()=>{
    const dir=fixture(),file=join(dir,'bootstrap.json'),root=join(dir,'data');
    initializeConfig(file,{root,overrides:{}});rmSync(root,{recursive:true});
    expect(()=>loadConfig(file)).toThrow(/unavailable/);
  });
});
