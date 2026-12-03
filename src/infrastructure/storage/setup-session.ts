import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync, unlinkSync } from 'node:fs';
import { dirname, basename, join } from 'node:path';
import { tmpdir } from 'node:os';
import { atomicJSON, canonical, key } from './config.ts';

const temporaryRoot=()=>realpathSync(tmpdir());
export function recoverSetupSession(pointer:string):void{
  if(!existsSync(pointer))return;
  const path:unknown=JSON.parse(readFileSync(pointer,'utf8'));
  if(typeof path!=='string'||key(dirname(path))!==key(temporaryRoot())||!/^praxis-setup-[a-zA-Z0-9]+$/.test(basename(path)))throw new Error('Invalid setup session pointer.');
  if(existsSync(path)){
    canonical(path);
    if(!lstatSync(path).isDirectory())throw new Error('Unsafe setup session.');
    rmSync(path,{recursive:true,force:true});
  }
  unlinkSync(pointer);
}
export function createSetupSession(pointer:string):string{
  recoverSetupSession(pointer);
  const path=mkdtempSync(join(temporaryRoot(),'praxis-setup-'));
  try{atomicJSON(pointer,path);return path;}
  catch(error){rmSync(path,{recursive:true,force:true});throw error;}
}
