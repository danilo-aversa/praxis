import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {courseFixture,courseCases,ids} from './learning-fixture.mjs';
test('independent learning fixture has two lessons, complete instructional structure and exact hashes',()=>{
 const f=courseFixture();
 assert.equal(f.lessons.length,2);
 for(const l of f.lessons){
  assert.deepEqual(new Set(l.blocks.map(x=>x.type)),new Set(['heading','text','code','diagram','quiz']));
  assert.ok(l.tasks.some(t=>t.kind==='core'));assert.ok(l.tasks.some(t=>t.kind==='advanced'));
  assert.equal(l.finalAssessment.passPercent,80);assert.equal(l.finalAssessment.questions.length,5);
  assert.equal(l.finalAssessment.questions.filter(q=>q.critical).length,1);
 }
 for(const ref of f.manifest.modules[0].lessons){
  const entry=f.entries.find(x=>x.name===ref.path);assert.equal(createHash('sha256').update(entry.data).digest('hex'),ref.sha256);
 }
 assert.deepEqual(f.archive,courseFixture().archive);
 const long=courseFixture({courseId:ids.long,long:true});assert.equal(long.lessons[0].blocks.length,125);
 const variants=courseCases();assert.notDeepEqual(variants.conflict,variants.valid);assert.notDeepEqual(variants.successor,variants.valid);
});
