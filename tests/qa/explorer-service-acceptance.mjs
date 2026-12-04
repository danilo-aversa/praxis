import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {dropExplorerSchema} from './explorer-migration.mjs';
import {readFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {searchReference,sequenceReference,graphReference} from './explorer-oracle.mjs';
import {definition,searchConfig,sequenceConfig,graphConfig,explorerCourse,authoredExplorer,lessonReference,modelRef,templateRef,submission,startExplorerSession,callForExplorer,commandSession,finish,ledger,reportFor,closeReport} from './explorer-session.mjs';
import {allAttempts,assertPublicLesson} from './learning-session.mjs';
import {token,createAuthored,pickExport} from './content-session.mjs';
import {courseFixture} from './learning-fixture.mjs';
import {inputFor} from './progression-session.mjs';

const output=process.env.PRAXIS_QA_EXPLORER_OUTPUT??'qa-output/explorer';
const report=reportFor('service');let s,fresh,active='startup',embedded,f,r,accepted,initialLedger;
const check=async(name,fn)=>{active=name;console.log('EXPLORER SERVICE BEGIN '+name);await fn();report.scenarios.push(name);console.log('EXPLORER SERVICE PASS '+name);};
const steps=n=>Array.from({length:n},()=>({kind:'step'}));
const lane=(actual,expected)=>{assert.equal(actual.done,true);assert.equal(actual.found,expected.found?expected.index:null);assert.deepEqual(actual.visited,expected.visited);assert.equal(actual.comparisons,expected.comparisons);};
const observation=(frame,metric)=>{const a=frame.observations.filter(o=>o.metric===metric);assert.equal(a.length,1,'observation absent or duplicate: '+metric);assert.equal(typeof a[0].unit,'string');return a[0].value;};
try{
 s=await startExplorerSession({output});const call=callForExplorer(s);initialLedger=await ledger(call);
 const preview=(config,actions=[])=>call('previewExplorer',definition(config),actions);
 const command=(ss,c)=>commandSession(call,ss,c);
 await check('native registered templates and catalog; bounded pages, original demo provenance',async()=>{
   const ts=await call('listModelTemplates');assert.deepEqual(ts.map(x=>x.type).sort(),['graph-traversal','search-comparison','stack-queue']);
   for(const t of ts){assert.equal(t.defaultDefinition.config.type,t.type);assert.equal(t.defaultDefinition.schemaVersion,1);assert.ok(t.assumptions&&t.metrics.length);assert.equal((await call('previewExplorer',t.defaultDefinition,[])).state.type,t.type);}
   const all=[],seen=new Set();let offset=0;
   for(let i=0;i<20;i++){const p=await call('listExplorerModels','',offset,2);assert.ok(p.items.length<=2);for(const m of p.items){const key=JSON.stringify(m.ref);assert.ok(!seen.has(key));seen.add(key);all.push(m);}if(p.nextOffset===null)break;assert.ok(p.nextOffset>offset);offset=p.nextOffset;}
   assert.equal(all.filter(m=>m.origin==='personal-demo'&&m.available).length,3);assert.ok(all.every(m=>m.author&&m.license));assert.deepEqual(await ledger(call),initialLedger);
 });
 await check('actual native search first-match, empty, absent, duplicates, endpoints and exact operation counts',async()=>{
   for(const values of [[],[-1000000],[1,1,1,2,2,5],[1,3,5,7,9,11,13],Array.from({length:64},(_,i)=>i-32)]){
     for(const target of [...new Set([values[0]??0,values.at(-1)??0,values[Math.floor(values.length/2)]??0,1000000,-1000000])]){
       const config={type:'search-comparison',values,target},l=searchReference(values,target,'linear'),b=searchReference(values,target,'binary',{first:true});
       const actions=steps(Math.max(l.comparisons,b.comparisons)),frame=await preview(config,actions);
       assert.equal(frame.state.type,'search-comparison');assert.equal(frame.state.done,true);assert.equal(frame.step,actions.length);lane(frame.state.linear,l);lane(frame.state.binary,b);
       assert.equal(observation(frame,'linear-comparisons'),l.comparisons);assert.equal(observation(frame,'binary-comparisons'),b.comparisons);
       assert.deepEqual(await preview(config,actions),frame,'non-deterministic preview');
     }
   }
 });
 await check('native stack/queue LIFO/FIFO with explicit full/empty, mutation counts and deterministic state',async()=>{
   const actions=[{kind:'remove'},{kind:'insert',value:10},{kind:'insert',value:20},{kind:'insert',value:30},{kind:'remove'},{kind:'remove'},{kind:'remove'}];
   for(const mode of ['stack','queue']){
     const expected=sequenceReference([],2,mode,actions);let operations=0,lastRemoved=null;
     for(let i=0;i<actions.length;i++){const a=expected[i],frame=await preview(sequenceConfig(mode),actions.slice(0,i+1));if(a.status==='ok'){operations++;if(actions[i].kind==='remove')lastRemoved=a.output;}
       assert.equal(frame.state.type,'stack-queue');assert.deepEqual(frame.state.values,a.items);assert.equal(frame.state.removed,lastRemoved);assert.equal(frame.state.operations,operations);
       assert.equal(frame.state.message,a.status==='ok'?(actions[i].kind==='insert'?'inserted':'removed'):a.status);
       assert.equal(observation(frame,'size'),a.items.length);assert.deepEqual(await preview(sequenceConfig(mode),actions.slice(0,i+1)),frame);
     }
   }
 });
 await check('directed BFS follows edge order, visits cycle once and excludes disconnected nodes',async()=>{
   for(const config of [graphConfig,{...graphConfig,start:'f'},{type:'graph-traversal',nodes:['a'],edges:[],start:'a'}]){
     const pairs=config.edges.map(e=>[e.from,e.to]),expected=graphReference(config.nodes,pairs,config.start,'bfs',{directed:true});
     for(let i=0;i<=expected.length;i++){
       const frame=await preview(config,steps(i));assert.equal(frame.state.type,'graph-traversal');assert.deepEqual(frame.state.visited,expected.slice(0,i));
       assert.equal(frame.state.edgeChecks,pairs.filter(([from])=>expected.slice(0,i).includes(from)).length);assert.equal(frame.state.done,i===expected.length);
       assert.equal(observation(frame,'visited-count'),i);assert.deepEqual(await preview(config,steps(i)),frame);
     }
   }
 });
 await check('reject unsupported, executable, nonfinite, unordered, oversized and incompatible inputs/actions',async()=>{
   const invalid=[
    {...searchConfig,values:[2,1]}, {...searchConfig,values:[NaN]}, {...searchConfig,target:Infinity}, {...searchConfig,values:[1.5]}, {...searchConfig,target:1000001}, {...searchConfig,values:Array.from({length:65},(_,i)=>i)},
    {...sequenceConfig(),capacity:0},{...sequenceConfig(),capacity:33},{...sequenceConfig(),capacity:1,values:[1,2]},
    {...graphConfig,start:'missing'},{...graphConfig,nodes:['a','a']},{...graphConfig,edges:[{from:'a',to:'missing'}]},{...graphConfig,edges:[graphConfig.edges[0],graphConfig.edges[0]]},
    {...graphConfig,nodes:Array.from({length:25},(_,i)=>'n'+i),start:'n0',edges:[]},{type:'script',code:'throw new Error("never execute")'},{...searchConfig,script:'process.exit(1)'}
   ];
   for(const config of invalid)await assert.rejects(preview(config),JSON.stringify(config));
   await assert.rejects(call('previewExplorer',{...definition(searchConfig),schemaVersion:2},[]));
   await assert.rejects(call('previewExplorer',{...definition(searchConfig),html:'<script>throw 1</script>'},[]));
   await assert.rejects(preview(searchConfig,[{kind:'insert',value:1}]));await assert.rejects(preview(sequenceConfig(),[{kind:'step'}]));await assert.rejects(preview(graphConfig,[{kind:'execute',code:'throw 1'}]));await assert.rejects(preview(sequenceConfig(),Array.from({length:129},()=>({kind:'remove'}))));
   assert.deepEqual(await ledger(call),initialLedger);
 });
 await check('real durable session CAS, back/forward, branch, reset/configure and bounded history',async()=>{
   let ss=await call('openExplorer',templateRef('search-comparison'));ss=await command(ss,{kind:'configure',config:searchConfig});const start=ss.frame;
   const version=ss.version;ss=await command(ss,{kind:'step'});const one=ss.frame;assert.deepEqual(one,await preview(searchConfig,steps(1)));
   await assert.rejects(call('commandExplorer',ss.id,version,{kind:'step'}));assert.deepEqual(await call('getExplorerSession',ss.id),ss);
   ss=await command(ss,{kind:'step'});const two=ss.frame;ss=await command(ss,{kind:'back'});assert.deepEqual(ss.frame,one);ss=await command(ss,{kind:'forward'});assert.deepEqual(ss.frame,two);
   ss=await command(ss,{kind:'back'});ss=await command(ss,{kind:'step'});assert.deepEqual(ss.frame,two);assert.equal(ss.historyLength,2);
   await s.restart();assert.deepEqual((await call('getExplorerSession',ss.id)).frame,two);
   assert.equal((await call('openExplorer',templateRef('search-comparison'))).id,ss.id);
   ss=await command(ss,{kind:'reset'});assert.deepEqual(ss.frame,start);assert.equal(ss.historyLength,0);
   await assert.rejects(call('commandExplorer',ss.id,ss.version,{kind:'configure',config:sequenceConfig()}));
   let seq=await call('openExplorer',templateRef('stack-queue'));seq=await command(seq,{kind:'configure',config:sequenceConfig()});
   for(let i=0;i<128;i++)seq=await command(seq,i%2?{kind:'remove'}:{kind:'insert',value:i});assert.equal(seq.historyLength,128);
   await assert.rejects(call('commandExplorer',seq.id,seq.version,{kind:'remove'}));assert.deepEqual(await call('getExplorerSession',seq.id),seq);
   seq=await command(seq,{kind:'back'});seq=await command(seq,{kind:'insert',value:99});assert.equal(seq.historyLength,128);assert.equal(seq.cursor,128);
   seq=await command(seq,{kind:'reset'});assert.equal(seq.historyLength,0);assert.deepEqual(await ledger(call),initialLedger);
 });
 await check('actual v1 progress survives v5-to-v6 migration with exact C ledger and history',async()=>{
   const m=courseFixture({courseId:'qa-pre-d-v1'});await s.close();fresh=await startExplorerSession({output:join(output,'v5')});const c=callForExplorer(fresh),ref=lessonReference(m);
   assert.equal((await fresh.importBytes('legacy-v1',m.archive)).status,'imported');
   const receipt=await c('submitActivity',inputFor(ref,m.lessons[0].tasks[0]));assert.equal(receipt.attempt.passed,true);
   const old=await allAttempts(fresh.page,ref),before=await ledger(c);assert.equal(before.level.xp,20);
   await fresh.close();const db=new DatabaseSync(join(fresh.state.paths.database,'praxis.sqlite'));try{dropExplorerSchema(db);}finally{db.close();}
   await fresh.restart();assert.deepEqual(await ledger(c),before);assert.deepEqual(await allAttempts(fresh.page,ref),old);
   const upgraded=new DatabaseSync(join(fresh.state.paths.database,'praxis.sqlite'),{readOnly:true});try{assert.equal(upgraded.prepare('PRAGMA user_version').get().user_version,6);assert.equal(upgraded.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{upgraded.close();}
   assert.equal((await c('listModelTemplates')).length,3);assert.deepEqual(fresh.errors,[]);assert.deepEqual(fresh.requests,[]);await fresh.dispose();fresh=null;await s.restart();
 });
 await check('old v1 content remains usable; invalid v2 references, predicates and active data rejected without import',async()=>{
   const legacy=courseFixture({courseId:'qa-d-old-v1'});assert.equal((await s.importBytes('old-v1',legacy.archive)).status,'imported');assertPublicLesson(await call('getLesson',lessonReference(legacy)));
   const cases=[
    {mutateManifest:m=>m.schemaVersion=1},
    {mutateLesson:ls=>ls[0].tasks[0].scenario.blockId='missing'},
    {mutateLesson:ls=>ls[0].tasks[0].scenario.objectiveId='missing'},
    {mutateLesson:ls=>ls[0].tasks[0].scenario.metric='visited-count'},
    {mutateLesson:ls=>ls[0].tasks[0].scenario.operator='eval'},
    {mutateLesson:ls=>ls[0].blocks[2].definition.config={type:'script',source:'throw 1'}},
    {mutateLesson:ls=>ls[0].blocks[2].definition.schemaVersion=99}
   ];
   const library=await call('listCourses');
   for(let i=0;i<cases.length;i++){const bad=explorerCourse({courseId:'qa-invalid-d-'+i,...cases[i]});const receipt=await s.importBytes('invalid-'+i,bad.archive);assert.equal(receipt.status,'rejected','invalid D case '+i+': '+JSON.stringify(receipt));assert.deepEqual(await call('listCourses'),library);}
   assert.deepEqual(await ledger(call),initialLedger);
 });
 await check('actual embedded model discovery, exact ref, preview and free exploration cannot award',async()=>{
   f=explorerCourse();r=lessonReference(f);assert.equal((await s.importBytes('explorer',f.archive)).status,'imported');assert.equal((await s.importBytes('duplicate',f.archive)).status,'duplicate');
   const found=await call('listExplorerModels','QA search comparison',0,20);assert.ok(found.items.some(x=>x.ref.kind==='lesson'&&x.ref.courseId===r.courseId&&x.ref.blockId===modelRef(r).blockId&&x.available));
   const lesson=await call('getLesson',r);assertPublicLesson(lesson);assert.equal(lesson.progress.completed,false);
   embedded=await call('openExplorer',modelRef(r));assert.equal(embedded.available,true);assert.deepEqual(embedded.ref,modelRef(r));
   await assert.rejects(call('submitActivity',{...r,submissionId:randomUUID(),activityId:'core',answers:{}}));
   embedded=await finish(call,embedded);assert.deepEqual(embedded.frame,await preview(searchConfig,steps(6)));
   assert.deepEqual(await ledger(call),initialLedger);assert.equal((await call('getLesson',r)).progress.coreSucceeded.length,0);
   await call('saveAnchor',r,modelRef(r).blockId);await s.restart();const reopened=await call('openExplorer',modelRef(r));assert.equal(reopened.id,embedded.id);assert.deepEqual(reopened.frame,embedded.frame);assert.equal((await call('getLesson',r)).anchor.blockId,modelRef(r).blockId);embedded=reopened;
 });
 await check('qualifying numeric scenario, idempotent receipts, replay/restart/fork no duplicate grant or practical mastery',async()=>{
   const initial=await call('openExplorer',templateRef('search-comparison'));await assert.rejects(call('submitExplorerScenario',submission(initial)));
   embedded=await command(embedded,{kind:'reset'});const incomplete=await call('submitExplorerScenario',submission(embedded));assert.equal(incomplete.attempt.passed,false);assert.equal((await call('getProfile')).level.xp,0);
   embedded=await command(embedded,{kind:'configure',config:{...searchConfig,target:7}});embedded=await finish(call,embedded);const changed=await call('submitExplorerScenario',submission(embedded,3));assert.equal(changed.attempt.passed,false);assert.equal((await call('getProfile')).level.xp,0);
   embedded=await command(embedded,{kind:'configure',config:searchConfig});embedded=await finish(call,embedded);
   const wrong=await call('submitExplorerScenario',submission(embedded,4));assert.equal(wrong.attempt.passed,false);assert.equal((await call('getProfile')).level.xp,0);
   const payload=submission(embedded);accepted=await call('submitExplorerScenario',payload);assert.equal(accepted.attempt.passed,true);assert.equal(accepted.progression.grants.length,1);assert.equal(accepted.progression.grants[0].kind,'core');assert.equal(accepted.progression.grants[0].xp,20);
   assert.ok(accepted.evidence.some(e=>e.kind==='theory'&&e.objectiveId==='objective'));
   const detail=accepted.attempt.criteria.find(c=>c.modelObservation)?.modelObservation;assert.ok(detail,'missing persisted scenario observation');assert.equal(detail.metric,'binary-index');assert.equal(detail.observed,5);assert.equal(detail.prediction,5);assert.equal(detail.predicateSatisfied,true);assert.equal(detail.steps,6);assert.match(detail.definitionDigest,/^[a-f0-9]{64}$/);assert.match(detail.traceDigest,/^[a-f0-9]{64}$/);
   const first=await ledger(call);assert.equal(first.level.xp,20);assert.equal(first.grants.length,1);
   const replay=await call('submitExplorerScenario',payload);assert.equal(replay.replayed,true);assert.equal(replay.attempt.id,accepted.attempt.id);assert.deepEqual(await ledger(call),first);
   await assert.rejects(call('submitExplorerScenario',{...payload,prediction:0}));
   const history=await allAttempts(s.page,r);embedded=await command(embedded,{kind:'back'});embedded=await command(embedded,{kind:'forward'});embedded=await command(embedded,{kind:'reset'});embedded=await finish(call,embedded);
   assert.deepEqual(await allAttempts(s.page,r),history);assert.deepEqual(await ledger(call),first);
   const immutable=await call('submitExplorerScenario',payload);assert.equal(immutable.replayed,true);assert.equal(immutable.attempt.id,accepted.attempt.id);
   const repeat=await call('submitExplorerScenario',submission(embedded));assert.equal(repeat.attempt.passed,true);assert.deepEqual(repeat.progression.grants,[]);assert.equal((await call('getProfile')).level.xp,20);
   await s.restart();assert.equal((await call('getProfile')).level.xp,20);assert.equal((await allAttempts(s.page,r)).find(a=>a.id===accepted.attempt.id).passed,true);
   // Final remains a real MCQ and cannot be bypassed by scenario alone.
   assert.equal((await call('getLesson',r)).progress.completed,false);const final=await call('submitActivity',inputFor(r,f.lessons[0].finalAssessment));assert.equal(final.progress.completed,true);assert.equal((await call('getProfile')).level.xp,120);
   const copy=explorerCourse({courseId:'qa-explorer-copy'});assert.equal((await s.importBytes('copy',copy.archive)).status,'imported');let copySession=await call('openExplorer',modelRef(lessonReference(copy)));copySession=await finish(call,copySession);const repeated=await call('submitExplorerScenario',submission(copySession));assert.equal(repeated.attempt.passed,true);assert.deepEqual(repeated.progression.grants,[]);assert.equal((await call('getProfile')).level.xp,120,'copy farmed reward');
 });
 await check('missing authoritative source retains saved history and immutable rewards, recovery restores same session',async()=>{
   const before=await ledger(call),history=await allAttempts(s.page,r);const ss=await call('openExplorer',modelRef(r));await s.close();
   const db=new DatabaseSync(join(s.state.paths.database,'praxis.sqlite'),{readOnly:true});let fileId;
   try{fileId=String(db.prepare('SELECT file_id FROM learning_revisions WHERE course_id=? AND revision_id=?').get(r.courseId,r.revisionId).file_id);}finally{db.close();}
   const archive=join(s.state.paths.library,'praxis-courses',fileId+'.praxis-course'),moved=archive+'.qa-displaced';
   await rename(archive,moved);let restored=false;
   try{
     await s.restart();const unavailable=await call('getExplorerSession',ss.id);assert.equal(unavailable.available,false);assert.equal(unavailable.status,'unavailable');assert.deepEqual(unavailable.frame,ss.frame);
     await assert.rejects(call('commandExplorer',ss.id,ss.version,{kind:'reset'}));await assert.rejects(call('submitExplorerScenario',submission(ss)));
     assert.deepEqual(await allAttempts(s.page,r),history);assert.deepEqual(await ledger(call),before);
     await s.close();await rename(moved,archive);restored=true;await s.restart();const actual=await call('getExplorerSession',ss.id);assert.equal(actual.available,true);assert.deepEqual(actual.frame,ss.frame);assert.deepEqual(await ledger(call),before);
   }finally{if(!restored){await s.close();await rename(moved,archive);await s.restart();}}
 });
 await check('native draft template configuration, validate/commit/preview, export/import excludes private state',async()=>{
   const a=authoredExplorer(),ts=await call('listModelTemplates'),t=ts.find(x=>x.type==='search-comparison');
   a.lessons[0].blocks[2].definition={...t.defaultDefinition,title:'QA authored comparison',config:searchConfig};
   let d=await createAuthored(s,a);assert.equal((await call('validateDraft',token(d))).valid,true);assert.deepEqual(await call('previewExplorer',a.lessons[0].blocks[2].definition,steps(6)),await preview(searchConfig,steps(6)));
   const receipt=await call('commitDraft',token(d)),c=receipt.course,ref={courseId:c.id,revisionId:c.revisionId,lessonId:a.lessons[0].id};
   let model=await call('openExplorer',modelRef(ref));model=await finish(call,model);const privateId=model.id;
   const result=await call('submitExplorerScenario',submission(model));assert.equal(result.attempt.passed,true);
   const beforeRevision=await ledger(call);
   d=await call('openRevisionDraft',c.id,c.revisionId);
   const doc=await call('getDraftLesson',d.id,ref.lessonId);d=await call('saveDraftLesson',token(d),{...doc,title:'Compatible QA retitle'});
   assert.equal((await call('validateDraft',token(d))).valid,true);const compatible=(await call('commitDraft',token(d))).course;
   const compatibleRef={...ref,revisionId:compatible.revisionId};const continued=await call('openExplorer',modelRef(compatibleRef));
   assert.notEqual(continued.id,model.id);assert.equal(continued.cursor,model.cursor);assert.equal(continued.historyLength,model.historyLength);assert.deepEqual(continued.frame,model.frame);
   const sameTask=await call('submitExplorerScenario',submission(continued));assert.equal(sameTask.attempt.passed,true);assert.deepEqual(sameTask.progression.grants,[]);assert.equal((await ledger(call)).level.xp,beforeRevision.level.xp);
   d=await call('openRevisionDraft',c.id,compatible.revisionId);const changedDoc=await call('getDraftLesson',d.id,ref.lessonId);const changedBlock=changedDoc.blocks.find(b=>b.id===modelRef(ref).blockId);
   changedBlock.definition.config={...searchConfig,values:[0,2,4,6,8,11,14]};
   d=await call('saveDraftLesson',token(d),changedDoc);assert.equal((await call('validateDraft',token(d))).valid,true);const incompatible=(await call('commitDraft',token(d))).course;
   const newRevision=await call('openExplorer',modelRef({...ref,revisionId:incompatible.revisionId}));
   assert.notEqual(newRevision.id,continued.id);assert.equal(newRevision.cursor,0);assert.equal(newRevision.historyLength,0);assert.deepEqual(newRevision.config,changedBlock.definition.config);
   const old=await call('getExplorerSession',model.id);assert.deepEqual(old.frame,model.frame);assert.equal(old.historyLength,model.historyLength);assert.equal((await ledger(call)).level.xp,beforeRevision.level.xp);
   const path=join(s.dir,'authored-explorer.praxis-course');await pickExport(s.app,path);const exp=await call('exportCourse',c.id,c.revisionId);assert.equal(exp.status,'exported');const bytes=await readFile(path);assert.equal(exp.sha256,createHash('sha256').update(bytes).digest('hex'));
   const original=(await call('getLesson',ref)).blocks;await s.close();fresh=await startExplorerSession({output:join(output,'fresh')});const c2=callForExplorer(fresh);
   assert.equal((await fresh.importBytes('actual-export',bytes)).status,'imported');assert.deepEqual((await c2('getLesson',ref)).blocks,original);assert.deepEqual(await allAttempts(fresh.page,ref),[]);assert.equal((await c2('getProfile')).level.xp,0);
   await assert.rejects(c2('getExplorerSession',privateId));const newSession=await c2('openExplorer',modelRef(ref));assert.notEqual(newSession.id,privateId);assert.equal(newSession.historyLength,0);assert.deepEqual(newSession.frame,await c2('previewExplorer',a.lessons[0].blocks[2].definition,[]));
   assert.deepEqual(fresh.errors,[]);assert.deepEqual(fresh.requests,[]);await fresh.dispose();fresh=null;await s.restart();
 });
 await check('graph and queue embedded scenario grading requires authentic authored state and awards at most once',async()=>{
   for(const [kind,config,metric,value] of [
      ['graph',graphConfig,'visited-count',5],['queue',{...sequenceConfig(),values:[7,9]},'removed',7]
   ]){
     const f=explorerCourse({courseId:'qa-d-'+kind,mutateLesson:ls=>{
       const l=ls[0];l.objectives[0].text='Observe '+kind+' native model '+metric+' and report its deterministic result.';
       l.blocks[2].definition=definition(config,'QA '+kind+' observation');
       l.tasks[0].scenario.metric=metric;l.tasks[0].scenario.value=value;
     }});
     assert.equal((await s.importBytes(kind,f.archive)).status,'imported');const ref=lessonReference(f);let ss=await call('openExplorer',modelRef(ref));const before=await ledger(call);
     const incomplete=await call('submitExplorerScenario',submission(ss,value));assert.equal(incomplete.attempt.passed,false);assert.equal((await ledger(call)).level.xp,before.level.xp);
     if(kind==='graph')ss=await finish(call,ss);else{ss=await command(ss,{kind:'remove'});ss=await command(ss,{kind:'insert',value:3});const wrongLast=await call('submitExplorerScenario',submission(ss,value));assert.equal(wrongLast.attempt.passed,false);assert.equal((await ledger(call)).level.xp,before.level.xp);ss=await command(ss,{kind:'back'});}
     assert.equal((await ledger(call)).level.xp,before.level.xp);
     const receipt=await call('submitExplorerScenario',submission(ss,value));assert.equal(receipt.attempt.passed,true);assert.equal(receipt.progression.grants.length,1);assert.equal(receipt.progression.grants[0].xp,20);
     const after=await ledger(call);assert.equal(after.level.xp,before.level.xp+20);const obs=receipt.attempt.criteria.find(c=>c.modelObservation)?.modelObservation;assert.equal(obs.metric,metric);assert.equal(obs.observed,value);
     const repeat=await call('submitExplorerScenario',submission(ss,value));assert.equal(repeat.attempt.passed,true);assert.deepEqual(repeat.progression.grants,[]);assert.equal((await ledger(call)).level.xp,after.level.xp);
   }
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);
 console.log('PRAXIS_EXPLORER_SERVICE_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length}));
}catch(error){report.failedStep=active;report.errors.push(String(error));console.error('EXPLORER SERVICE FAILURE '+active,error);throw error;}
finally{try{if(fresh)await fresh.dispose();}finally{await closeReport(s,output,'service',report);}}
