import { readFileSync,writeFileSync,mkdirSync } from 'node:fs';
import { dirname,join,resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
const root=new URL('../fixtures/iteration-a/',import.meta.url);
function crc32(bytes){let c=0xffffffff;for(const byte of bytes){c^=byte;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;}return (c^0xffffffff)>>>0;}
// Original synthetic fixture writer; no third-party archive library or runtime execution.
export function zipFixture(entries,{deflate=true}={}){
  const local=[],central=[];let offset=0;
  for(const entry of entries){
    const name=Buffer.from(entry.name),bytes=Buffer.from(entry.bytes),packed=deflate?deflateRawSync(bytes):bytes;
    const crc=crc32(bytes),h=Buffer.alloc(30),c=Buffer.alloc(46),method=deflate?8:0;
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(method,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(bytes.length,22);h.writeUInt16LE(name.length,26);
    c.writeUInt32LE(0x02014b50);c.writeUInt16LE(0x314,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(entry.attrs??0x81a40000,38);c.writeUInt32LE(offset,42);
    local.push(h,name,packed);central.push(c,name);offset+=h.length+name.length+packed.length;
  }
  const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,cd,end]);
}
export function fixtureEntries({revision=1,long=false,mutate}={}){
  const m=JSON.parse(readFileSync(new URL('course.json',root),'utf8'));
  m.revisionId='r'+revision;m.version=revision;m.parentRevisionId=revision===1?null:'r'+(revision-1);
  const docs=new Map();
  for(const entry of m.modules.flatMap(m=>m.lessons)){
    const lesson=JSON.parse(readFileSync(new URL(entry.path,root),'utf8'));
    if(long&&entry.id==='linear')for(let i=0;i<180;i++)lesson.blocks.push({id:'extra-'+i,type:'text',text:'Worked example '+(i+1)+': '+lesson.blocks[1].text});
    docs.set(entry.id,lesson);
  }
  mutate?.(m,docs);
  const entries=[];
  for(const entry of m.modules.flatMap(m=>m.lessons)){
    const bytes=Buffer.from(JSON.stringify(docs.get(entry.id)));
    entry.sha256=createHash('sha256').update(bytes).digest('hex');entries.push({name:entry.path,bytes});
  }
  return [{name:'manifest.json',bytes:Buffer.from(JSON.stringify(m))},...entries];
}
export function writeFixture(path,options={}){mkdirSync(dirname(path),{recursive:true});writeFileSync(path,zipFixture(fixtureEntries(options),options));return path;}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){const path=resolve(process.argv[2]??'release/algorithm-fundamentals.praxis-course');writeFixture(path,{long:process.argv.includes('--long')});console.log(path);}
