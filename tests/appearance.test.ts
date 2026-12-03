import { afterEach,it,expect } from 'vitest';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readAppearance,writeAppearance,defaultAppearance } from '../src/infrastructure/storage/appearance.ts';
const roots:string[]=[];
afterEach(()=>{for(const root of roots.splice(0))rmSync(root,{recursive:true,force:true});});
it('persists validated appearance patches independently of configured storage',()=>{
  const root=mkdtempSync(join(tmpdir(),'praxis-appearance-'));roots.push(root);
  const file=join(root,'appearance.json');
  expect(readAppearance(file)).toEqual(defaultAppearance);
  writeAppearance(file,{theme:'Aurora',textScale:1.25});
  expect(writeAppearance(file,{mode:'dark',resourceSaver:true})).toEqual({theme:'Aurora',mode:'dark',textScale:1.25,resourceSaver:true});
  expect(()=>writeAppearance(file,{theme:'fake'})).toThrow();
  expect(()=>writeAppearance(file,{textScale:3})).toThrow();
  expect(readAppearance(file).theme).toBe('Aurora');
});
