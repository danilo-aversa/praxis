// Diagnostic only. Existing QA Reader workload remains unchanged and independent.
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { mkdir,writeFile } from 'node:fs/promises';
import { startLearningSession,ipc } from '../tests/qa/learning-session.mjs';
import { courseCases } from '../tests/qa/learning-fixture.mjs';
import { summary } from '../tests/qa/performance-metrics.mjs';
const output=process.env.PRAXIS_STAGE_OUTPUT??'qa-output/reader-stage.json';
const s=await startLearningSession({prefix:'praxis-reader-stage-',output:'qa-output/reader-stage'});
const raw=[];let tail='';
const collect=chunk=>{tail+=String(chunk);const lines=tail.split('\n');tail=lines.pop()??'';for(const line of lines){const marker='PRAXIS_READER_STAGE ',at=line.indexOf(marker);if(at>=0){try{raw.push(JSON.parse(line.slice(at+marker.length)));}catch{}}}};
const stdout=s.app.process().stdout;stdout?.on('data',collect);
try{
  assert.equal((await s.importBytes('small',courseCases().valid)).status,'imported');
  const courses=await ipc(s.page,'listCourses');const course=await ipc(s.page,'getCourse',courses.items[0].id);
  const refs=course.modules.flatMap(m=>m.lessons.map(l=>({courseId:course.id,revisionId:course.revisionId,lessonId:l.id})));
  assert.equal(refs.length,2);
  const samples={getLesson:[],saveAnchor:[],unchangedAnchor:[]};
  for(let i=0;i<40;i++){
    const ref=refs[i%2];let t=performance.now();const doc=await ipc(s.page,'getLesson',ref);samples.getLesson.push(performance.now()-t);
    const block=doc.anchor?.blockId??doc.blocks[0].id;
    t=performance.now();const a=await ipc(s.page,'saveAnchor',ref,block);samples.saveAnchor.push(performance.now()-t);assert.equal(a.blockId,block);
    t=performance.now();const replay=await ipc(s.page,'saveAnchor',ref,block);samples.unchangedAnchor.push(performance.now()-t);assert.deepEqual(a,replay);
  }
  const report={sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scope:'same original two lessons, 40 direct IPC read+anchor+unchanged anchor, trace on only diagnostic',samples,summary:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,summary(v)])),workerStages:raw};
  assert.deepEqual(s.errors,[]);await mkdir('qa-output',{recursive:true});await writeFile(output,JSON.stringify(report,null,2));
  console.log('PRAXIS_READER_STAGE_PROFILE '+JSON.stringify({summary:report.summary,workerStageCount:raw.length}));
}finally{stdout?.off('data',collect);await s.dispose();}
