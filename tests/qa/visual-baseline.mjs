import assert from 'node:assert/strict';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join,resolve } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';

const root=fileURLToPath(new URL('./visual-baselines/',import.meta.url));
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function compareVisual(profile,{referenceRoot=root,actualRoot='qa-output'}={}){
  const manifest=JSON.parse(await readFile(join(referenceRoot,'manifest.json'),'utf8'));
  assert.equal(manifest.schema,1);
  assert.ok(Object.hasOwn(manifest.profiles,profile),'unknown visual baseline profile '+profile);
  const items=manifest.profiles[profile];
  assert.ok(Array.isArray(items)&&items.length>0,'empty visual baseline profile');
  const results=[];
  for(const item of items){
    assert.match(item.path,/^(layout|studio|learning|content|progression)\/[a-zA-Z0-9-]+\.png$/);
    const reference=await readFile(join(referenceRoot,profile,item.path));
    assert.equal(reference.length,item.size,'reference length mismatch '+item.path);
    assert.equal(sha256(reference),item.sha256,'reviewed reference corrupted '+item.path);
    let actual;
    try{actual=await readFile(join(actualRoot,item.path));}
    catch(error){if(error.code!=='ENOENT')throw error;}
    const observed=actual?sha256(actual):null;
    results.push({path:item.path,reference:item.sha256,actual:observed,status:observed===item.sha256?'identical':actual?'review-required':'missing'});
  }
  return {profile,sourceSha:manifest.sourceSha,sourceRun:manifest.sourceRun,results,pass:results.every(r=>r.status==='identical')};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const report=await compareVisual(process.argv[2]);
  await mkdir('qa-output/visual',{recursive:true});
  await writeFile('qa-output/visual/comparison.json',JSON.stringify(report,null,2));
  console.log('PRAXIS_VISUAL_BASELINE '+JSON.stringify(report));
  assert.ok(report.pass,'Missing or changed reviewed capture; inspect the actual screenshot and reference, never auto-update');
}
