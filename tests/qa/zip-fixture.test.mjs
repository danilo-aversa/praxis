import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {zipFixture,crc32,archiveCases} from './zip-fixture.mjs';
// Verify byte layout independently of any production archive implementation.
test('standard CRC32 check vector and deterministic fixture encoding',()=>{
 assert.equal(crc32(Buffer.from('123456789')),0xcbf43926);
 const entries=[{name:'manifest.json',data:'{"version":1}'},{name:'lessons/é.json',data:'example',method:8}];
 const zip=zipFixture(entries);assert.deepEqual(zip,zipFixture(entries));
 const end=zip.length-22,central=zip.readUInt32LE(end+16);assert.equal(zip.readUInt32LE(end),0x06054b50);assert.equal(zip.readUInt16LE(end+10),2);
 let p=central;
 for(const entry of entries){
  assert.equal(zip.readUInt32LE(p),0x02014b50);
  const length=zip.readUInt16LE(p+28),offset=zip.readUInt32LE(p+42),size=zip.readUInt32LE(p+20);
  assert.equal(zip.subarray(p+46,p+46+length).toString(),entry.name);
  assert.equal(zip.readUInt32LE(offset),0x04034b50);
  const start=offset+30+zip.readUInt16LE(offset+26);const payload=zip.subarray(start,start+size);
  const actual=entry.method===8?inflateRawSync(payload):payload;
  assert.equal(actual.toString(),entry.data);assert.equal(zip.readUInt32LE(p+16),crc32(actual));
  p+=46+length;
 }
 assert.equal(p,end);
});
test('negative fixtures encode distinct archive attacks rather than sanitizing them',()=>{
 const entries=[{name:'manifest.json',data:'{}'}];const c=archiveCases(entries);
 assert.equal(Object.keys(c).length,10);
 assert.ok(c.traversal.includes(Buffer.from('../qa-outside.txt')));
 assert.ok(c.windowsTraversal.includes(Buffer.from('..\\qa-outside.txt')));
 assert.ok(c.absolute.includes(Buffer.from('/qa-outside.txt')));
 assert.ok(c.driveAbsolute.includes(Buffer.from('C:\\qa-outside.txt')));
 const end=c.symlink.length-22,central=c.symlink.readUInt32LE(end+16);
 const next=central+46+c.symlink.readUInt16LE(central+28);
 assert.equal(c.symlink.readUInt32LE(next+38)>>>16,0o120777);
 assert.equal(c.duplicate.readUInt16LE(c.duplicate.length-12),2);
 assert.notEqual(c.badCrc.readUInt32LE(14),crc32(Buffer.from('{}')));
 assert.ok(c.truncated.length<c.valid.length);assert.equal(c.nonZip.toString(),'not a Praxis archive');
});
