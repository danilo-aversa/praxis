// Independent ZIP32 fixture writer. Test-only; never use as a production importer.
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^table[(c^b)&255];return (c^0xffffffff)>>>0;}
export function zipFixture(entries){
  const local=[],central=[];let offset=0;
  assert.ok(entries.length<65535);
  for(const entry of entries){
    const name=Buffer.from(entry.name,'utf8');
    const data=Buffer.isBuffer(entry.data)?entry.data:Buffer.from(entry.data??'');
    const method=entry.method??0;
    assert.ok(method===0||method===8);
    const compressed=method===8?deflateRawSync(data):data;
    const crc=entry.crc??crc32(data);
    const a=Buffer.alloc(30),b=Buffer.alloc(46);
    a.writeUInt32LE(0x04034b50,0);a.writeUInt16LE(20,4);a.writeUInt16LE(0x800,6);a.writeUInt16LE(method,8);
    a.writeUInt16LE(33,12); // deterministic 1980-01-01
    a.writeUInt32LE(crc,14);a.writeUInt32LE(compressed.length,18);a.writeUInt32LE(data.length,22);a.writeUInt16LE(name.length,26);
    b.writeUInt32LE(0x02014b50,0);b.writeUInt16LE(0x314,4);b.writeUInt16LE(20,6);b.writeUInt16LE(0x800,8);b.writeUInt16LE(method,10);b.writeUInt16LE(33,14);
    b.writeUInt32LE(crc,16);b.writeUInt32LE(compressed.length,20);b.writeUInt32LE(data.length,24);b.writeUInt16LE(name.length,28);
    b.writeUInt32LE(((entry.mode??0o100644)<<16)>>>0,38);b.writeUInt32LE(offset,42);
    local.push(a,name,compressed);central.push(b,name);offset+=a.length+name.length+compressed.length;
  }
  const directory=Buffer.concat(central),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);
  end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}
export function archiveCases(entries){
  assert.ok(entries.length>0);
  const valid=zipFixture(entries);
  const extra=(name,data='QA sentinel',mode)=>zipFixture([...entries,{name,data,mode}]);
  return {
    valid,
    traversal:extra('../qa-outside.txt'),
    windowsTraversal:extra('..\\qa-outside.txt'),
    absolute:extra('/qa-outside.txt'),
    driveAbsolute:extra('C:\\qa-outside.txt'),
    duplicate:zipFixture([...entries,{...entries[0]}]),
    symlink:extra('qa-symlink','../qa-outside.txt',0o120777),
    badCrc:zipFixture([{...entries[0],crc:(crc32(Buffer.from(entries[0].data??''))^1)>>>0},...entries.slice(1)]),
    truncated:valid.subarray(0,valid.length-11),
    nonZip:Buffer.from('not a Praxis archive')
  };
}
