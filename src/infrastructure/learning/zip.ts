import { closeSync,openSync,fstatSync,readSync,lstatSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
const MiB=1024*1024;
export const zipLimits={archive:16*MiB,expanded:32*MiB,entry:4*MiB,count:256};
const utf8=new TextDecoder('utf-8',{fatal:true});
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
export function crc32(b:Uint8Array){let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]!^(c>>>8);return (c^0xffffffff)>>>0;}
type Entry={name:string;offset:number;compressed:number;size:number;crc:number;method:number};
function requireZip(ok:unknown,message:string):asserts ok {if(!ok)throw new Error('Invalid ZIP: '+message);}
export class CourseZip{
  private readonly fd:number;
  private readonly entries=new Map<string,Entry>();
  readonly size:number;
  constructor(path:string){
    const l=lstatSync(path);requireZip(l.isFile()&&!l.isSymbolicLink(),'source must be a regular file');
    this.fd=openSync(path,'r');
    try{
      const s=fstatSync(this.fd);this.size=s.size;
      requireZip(s.isFile()&&s.size>=22&&s.size<=zipLimits.archive,'archive size');
      const tail=this.read(Math.max(0,s.size-65557),Math.min(s.size,65557));
      let end=-1;
      for(let i=tail.length-22;i>=0;i--)if(tail.readUInt32LE(i)===0x06054b50&&i+22+tail.readUInt16LE(i+20)===tail.length){end=i;break;}
      requireZip(end>=0,'missing end record');
      requireZip(tail.readUInt16LE(end+4)===0&&tail.readUInt16LE(end+6)===0,'multi-disk');
      const count=tail.readUInt16LE(end+10),size=tail.readUInt32LE(end+12),offset=tail.readUInt32LE(end+16);
      requireZip(count>0&&count<=zipLimits.count&&count===tail.readUInt16LE(end+8),'entry count');
      requireZip(size<=zipLimits.archive&&offset+size===s.size-tail.length+end,'central directory bounds');
      const central=this.read(offset,size);
      let cursor=0,total=0;
      const spans:{start:number;end:number}[]=[];
      for(let i=0;i<count;i++){
        requireZip(cursor+46<=central.length&&central.readUInt32LE(cursor)===0x02014b50,'central header');
        const flags=central.readUInt16LE(cursor+8),method=central.readUInt16LE(cursor+10),crc=central.readUInt32LE(cursor+16);
        const compressed=central.readUInt32LE(cursor+20),expanded=central.readUInt32LE(cursor+24);
        const n=central.readUInt16LE(cursor+28),extra=central.readUInt16LE(cursor+30),comment=central.readUInt16LE(cursor+32),disk=central.readUInt16LE(cursor+34);
        const attrs=central.readUInt32LE(cursor+38),local=central.readUInt32LE(cursor+42);
        requireZip((flags&~0x800)===0&&(method===0||method===8)&&disk===0,'unsupported flags/method/disk');
        requireZip(cursor+46+n+extra+comment<=central.length&&n>0&&extra===0,'entry header/extra fields');
        const name=utf8.decode(central.subarray(cursor+46,cursor+46+n));cursor+=46+n+extra+comment;
        requireZip(/^(manifest\.json|lessons\/[a-z][a-z0-9-]{0,63}\.json)$/.test(name)&&!this.entries.has(name),'unsafe or duplicate entry '+name);
        const mode=(attrs>>>16)&0xf000;
        requireZip((mode===0||mode===0x8000)&&(attrs&0x10)===0,'non-regular entry');
        total+=expanded;requireZip(expanded<=zipLimits.entry&&total<=zipLimits.expanded&&compressed<=zipLimits.archive&&(method!==0||compressed===expanded),'expansion bounds');
        requireZip(local+30<=offset,'local header bounds');
        const h=this.read(local,30);
        requireZip(h.readUInt32LE(0)===0x04034b50&&h.readUInt16LE(6)===flags&&h.readUInt16LE(8)===method&&h.readUInt32LE(14)===crc&&h.readUInt32LE(18)===compressed&&h.readUInt32LE(22)===expanded,'local/central mismatch');
        const ln=h.readUInt16LE(26),le=h.readUInt16LE(28),start=local+30+ln+le;
        requireZip(ln===n&&le===0&&start+compressed<=offset&&utf8.decode(this.read(local+30,ln))===name,'local name/bounds');
        spans.push({start:local,end:start+compressed});
        this.entries.set(name,{name,offset:start,compressed,size:expanded,crc,method});
      }
      requireZip(cursor===central.length,'unexpected central bytes');
      spans.sort((a,b)=>a.start-b.start);
      let previous=0;for(const span of spans){requireZip(span.start===previous,'overlapping or unclaimed data');previous=span.end;}
      requireZip(previous===offset&&this.entries.has('manifest.json'),'missing manifest or unclaimed bytes');
    }catch(error){closeSync(this.fd);throw error;}
  }
  private read(offset:number,size:number){const b=Buffer.alloc(size);let done=0;while(done<size){const n=readSync(this.fd,b,done,size-done,offset+done);requireZip(n>0,'truncated data');done+=n;}return b;}
  names(){return [...this.entries.keys()];}
  entry(name:string):Buffer{
    const e=this.entries.get(name);requireZip(e,'missing '+name);
    const compressed=this.read(e.offset,e.compressed);
    const result=e.method===0?compressed:inflateRawSync(compressed,{maxOutputLength:Math.max(1,e.size)});
    requireZip(result.length===e.size&&crc32(result)===e.crc,'payload checksum '+name);return result;
  }
  close(){closeSync(this.fd);}
}
export function parseJSON(bytes:Uint8Array):unknown{return JSON.parse(utf8.decode(bytes));}
