import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/renderer/ui/tokens.css',import.meta.url),'utf8');
const families=['Spectrum','Blueprint','Botanical','Graphite','Aurora'];
function luminance(hex:string){const c=hex.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
function contrast(a:string,b:string){const [hi,lo]=[luminance(a),luminance(b)].sort((a,b)=>b-a);return (hi+.05)/(lo+.05);}
describe('Technical Atlas theme tokens',()=>{
  for(const name of families)for(const mode of ['light','dark'])it(name+' '+mode+' contrast',()=>{
    const selector=':root[data-theme="'+name+'"][data-mode="'+mode+'"]';
    const start=css.indexOf(selector);expect(start).toBeGreaterThanOrEqual(0);
    const block=css.slice(css.indexOf('{',start)+1,css.indexOf('}',start));
    const tokens=Object.fromEntries([...block.matchAll(/--([\w-]+):(#[\da-fA-F]{6})/g)].map(m=>[m[1],m[2]]));
    for(const fg of ['text','muted','accent','danger','success'])for(const bg of ['canvas','surface'])expect(contrast(tokens[fg],tokens[bg]),fg+'/'+bg).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens.accent,tokens.tint)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens['on-accent'],tokens.accent)).toBeGreaterThanOrEqual(4.5);
    for(const bg of ['canvas','surface'])expect(contrast(tokens.line,tokens[bg])).toBeGreaterThanOrEqual(3);
  });
});
