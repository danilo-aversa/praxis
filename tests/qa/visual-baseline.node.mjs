import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { compareVisual } from './visual-baseline.mjs';
test('reviewed baseline cannot silently approve changed or missing captures',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'praxis-visual-test-'));
  const referenceRoot=join(dir,'references'),actualRoot=join(dir,'actual'),profile='fixture';
  const options={referenceRoot,actualRoot};
  try{
    await mkdir(join(referenceRoot,profile,'layout'),{recursive:true});
    await mkdir(join(actualRoot,'layout'),{recursive:true});
    const bytes=Buffer.from('fixture reviewed image');
    const manifest={schema:1,profiles:{fixture:[{path:'layout/home.png',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}]}};
    await writeFile(join(referenceRoot,'manifest.json'),JSON.stringify(manifest));
    await writeFile(join(referenceRoot,profile,'layout','home.png'),bytes);
    assert.equal((await compareVisual(profile,options)).results[0].status,'missing');
    await writeFile(join(actualRoot,'layout','home.png'),bytes);
    assert.equal((await compareVisual(profile,options)).pass,true);
    const missing=await compareVisual(profile,{...options,required:['layout/home.png','progression/profile.png']});
    assert.equal(missing.pass,false);assert.equal(missing.results[1].status,'reference-missing');
    await writeFile(join(actualRoot,'layout','home.png'),'changed image');
    assert.equal((await compareVisual(profile,options)).results[0].status,'review-required');
    await assert.rejects(compareVisual('unknown',options),/unknown visual/);
    await writeFile(join(referenceRoot,profile,'layout','home.png'),'bad');
    await assert.rejects(compareVisual(profile,options),/reference length mismatch/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
