import { randomUUID } from 'node:crypto';
import { insist,obj,id } from '../learning/schema.ts';
import { pagination } from '../learning/service.ts';
export { insist,obj,id,pagination };
export const newId=(prefix:string)=>prefix+'-'+randomUUID();
export const now=()=>new Date().toISOString();
export function text(v:unknown,max=4000,empty=false):string{insist(typeof v==='string'&&v.length<=max&&!v.includes('\0')&&(empty||v.trim().length>0),'Invalid text');return v;}
export function array<T>(v:unknown,max:number,fn:(v:unknown)=>T):T[]{insist(Array.isArray(v)&&v.length<=max,'Invalid list');return v.map(fn);}
export function distinct<T>(v:T[],key:(v:T)=>string):T[]{insist(new Set(v.map(key)).size===v.length,'Duplicate identity');return v;}
export function lang(v:unknown){const s=text(v,32);insist(/^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{1,8})*$/.test(s),'Invalid language');return s;}
export function version(v:unknown){insist(typeof v==='number'&&Number.isSafeInteger(v)&&v>0,'Invalid version');return v;}
export function expected(v:unknown){const o=obj(v,['id','version']);return {id:id(o.id),version:version(o.version)};}
export function page<T>(rows:T[],offset:number,limit:number){return {items:rows.slice(0,limit),nextOffset:rows.length>limit?offset+limit:null};}
export const normalized=(v:string)=>v.normalize('NFKC').trim().toLowerCase();
