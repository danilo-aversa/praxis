import { deflateRawSync } from 'node:zlib';
import { crc32,zipLimits } from '../learning/zip.ts';
import { insist } from '../learning/schema.ts';
// Deterministic entry order, no timestamps or platform-dependent metadata.
// Export of already installed revisions copies original bytes, never this writer.
export function encodeArchive(entries:{name:string;bytes:Buffer}[]):Buffer{
  insist(entries.length<=zipLimits.count,'Too many archive entries');
  const chunks:Buffer[]=[],directory:Buffer[]=[];let offset=0,total=0;
  for(const entry of entries){
    const name=Buffer.from(entry.name),bytes=entry.bytes;total+=bytes.length;
    insist(bytes.length<=zipLimits.entry&&total<=zipLimits.expanded,'Course expansion limit exceeded');
    const packed=deflateRawSync(bytes),crc=crc32(bytes),h=Buffer.alloc(30),c=Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(bytes.length,22);h.writeUInt16LE(name.length,26);
    c.writeUInt32LE(0x02014b50);c.writeUInt16LE(0x314,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x800,8);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(bytes.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(0x81a40000,38);c.writeUInt32LE(offset,42);
    chunks.push(h,name,packed);directory.push(c,name);offset+=h.length+name.length+packed.length;
    insist(offset<=zipLimits.archive,'Compressed course limit exceeded');
  }
  const cd=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);
  insist(offset+cd.length+22<=zipLimits.archive,'Compressed course limit exceeded');
  return Buffer.concat([...chunks,cd,end]);
}
