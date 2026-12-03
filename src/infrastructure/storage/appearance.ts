import { existsSync, readFileSync } from 'node:fs';
import { appearanceThemes } from '../../shared/desktop.ts';
import type { AppearancePreferences } from '../../shared/desktop.ts';
import { atomicJSON } from './config.ts';

export const defaultAppearance:AppearancePreferences={theme:'Spectrum',mode:'system',textScale:1,resourceSaver:false};
function validated(value:unknown,base:AppearancePreferences):AppearancePreferences{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid appearance preferences.');
  const patch=value as Record<string,unknown>;
  for(const name of Object.keys(patch))if(!Object.hasOwn(defaultAppearance,name))throw new Error('Unknown appearance setting.');
  const next={...base,...patch} as AppearancePreferences;
  if(!appearanceThemes.includes(next.theme)||!['system','light','dark'].includes(next.mode)||typeof next.textScale!=='number'||!Number.isFinite(next.textScale)||next.textScale<0.8||next.textScale>2||typeof next.resourceSaver!=='boolean')throw new Error('Invalid appearance preference value.');
  return next;
}
export function readAppearance(file:string):AppearancePreferences{
  if(!existsSync(file))return {...defaultAppearance};
  const data=JSON.parse(readFileSync(file,'utf8'));
  if(data.version!==1)throw new Error('Unsupported appearance preferences version.');
  return validated(data.preferences,defaultAppearance);
}
export function writeAppearance(file:string,patch:unknown):AppearancePreferences{
  const next=validated(patch,readAppearance(file));
  atomicJSON(file,{version:1,preferences:next});return next;
}
