import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp,mkdir,writeFile,readFile,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { prepare,record,reviewLocal,validateReview } from './visual-critic.mjs';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLuoAAAAASUVORK5CYII=','base64');
const review={findings:[{category:'spacing',priority:'improvement',region:'fixture',evidence:'Fixture response, not real inference.',impact:'Test only.',change:'Test only.'}],intentional:[],uncertainty:['Synthetic protocol fixture.']};
async function fixture(t){
  const root=await mkdtemp(join(tmpdir(),'praxis-critic-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,'layout'));
  await writeFile(join(root,'layout/settings-dark-1024.png'),png);
  await writeFile(join(root,'layout/settings-dark-1024.json'),JSON.stringify({viewport:{width:640,height:480},counts:{errors:0,warnings:0},issues:[],context:{heading:['Settings'],controls:[],copy:[]}}));
  const manifest=await prepare(root,{revision:'abcdef0123456789',platform:'fixture'});
  return {root,manifest,entry:manifest.entries[0]};
}
test('pairs captures, renders local review packet and rejects stale evidence',async t=>{
  const {root,manifest,entry}=await fixture(t);
  assert.equal(manifest.entries.length,1);assert.equal(entry.contextAvailable,true);
  const receipt={screen:entry.id,revision:manifest.revision,imageSha256:entry.imageSha256,reportSha256:entry.reportSha256,reviewer:'assisted',reviewerLabel:'fixture',review};
  await record(root,receipt);
  const html=await readFile(join(root,'visual-review/index.html'),'utf8');
  assert.match(html,/Fixture response/);assert.match(html,/not visual acceptance/);
  await writeFile(join(root,entry.id+'.png'),Buffer.concat([png,Buffer.from('changed')]));
  await assert.rejects(record(root,receipt),/Screenshot changed/);
});
test('rejects missing pairs and invalid review schema',async t=>{
  const {root}=await fixture(t);
  await rm(join(root,'layout/settings-dark-1024.json'));
  await assert.rejects(prepare(root,{revision:'abcdef0',platform:'fixture'}));
  assert.throws(()=>validateReview({findings:[{category:'fake'}],intentional:[],uncertainty:[]}));
  assert.throws(()=>validateReview({...review,approved:true}));
});
test('explicit local model protocol sends actual image and validates receipt; no real inference claimed',async t=>{
  const {root,entry}=await fixture(t);
  let calls=0;
  const server=createServer(async(req,res)=>{
    res.setHeader('content-type','application/json');
    if(req.url==='/api/tags'){res.end(JSON.stringify({models:[{name:'fixture-vision',digest:'fixture'}]}));return;}
    if(req.url==='/api/chat'){
      calls++;
      let body='';for await(const chunk of req)body+=chunk;
      const request=JSON.parse(body);
      assert.equal(request.model,'fixture-vision');assert.equal(request.stream,false);
      assert.equal(request.messages[0].images[0],png.toString('base64'));assert.match(request.messages[0].content,/Settings/);
      assert.equal(request.format.type,'object');
      res.end(JSON.stringify({done:true,message:{content:JSON.stringify(review)}}));return;
    }
    res.statusCode=404;res.end('{}');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const endpoint='http://127.0.0.1:'+server.address().port;
  await assert.rejects(reviewLocal(root,{endpoint,model:'fixture-vision',screen:entry.id}),/synthetic-only/);
  await assert.rejects(reviewLocal(root,{endpoint:'http://example.com',model:'fixture-vision',screen:entry.id,syntheticOnly:true}),/loopback/);
  await assert.rejects(reviewLocal(root,{endpoint,model:'fixture-vision:cloud',screen:entry.id,syntheticOnly:true}),/non-cloud/);
  await assert.rejects(reviewLocal(root,{endpoint,model:'not-installed',screen:entry.id,syntheticOnly:true}),/installed list/);
  const result=await reviewLocal(root,{endpoint,model:'fixture-vision',screen:entry.id,syntheticOnly:true});
  assert.equal(calls,1);assert.equal(result.reviewer,'local-model');assert.deepEqual(result.review,review);
  assert.match(await readFile(join(root,'visual-review/index.html'),'utf8'),/fixture-vision/);
});
