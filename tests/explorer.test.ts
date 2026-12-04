import {afterEach,expect,it} from 'vitest';
import {mkdtempSync,readFileSync,rmSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {AuthoredLesson} from '../src/shared/content.ts';
import type {ModelAction,ModelDefinition,ExplorerRef,ExplorerSession} from '../src/shared/explorer.ts';
import {config,definition,preview,templates,maxHistory} from '../src/infrastructure/explorer/models.ts';
import {ExplorerService} from '../src/infrastructure/explorer/service.ts';
import {LearningService} from '../src/infrastructure/learning/service.ts';
import {AuthoringService} from '../src/infrastructure/content/authoring.ts';
import {SearchService} from '../src/infrastructure/content/search.ts';
import {openDatabase} from '../src/infrastructure/storage/database.ts';
import {initializeConfig,pathsFor} from '../src/infrastructure/storage/config.ts';
import {Janitor} from '../src/infrastructure/storage/janitor.ts';
import {CourseZip} from '../src/infrastructure/learning/zip.ts';
import {lesson} from '../src/infrastructure/learning/schema.ts';
// @ts-expect-error Original fixture script is JavaScript.
import {writeFixture} from '../scripts/create-course-fixture.mjs';
const roots:string[]=[],dbs:DatabaseSync[]=[];
const setup=()=>{
 const root=mkdtempSync(join(tmpdir(),'praxis-explorer-'));roots.push(root);
 const paths=pathsFor(initializeConfig(join(root,'bootstrap','storage.json'),{root:join(root,'data'),overrides:{}}));
 const open=()=>{const db=openDatabase(paths.database);dbs.push(db);const janitor=new Janitor(db,paths),learning=new LearningService(db,paths.library,janitor,()=>Date.UTC(2026,0,1));return {db,learning,explorer:new ExplorerService(db,learning),author:new AuthoringService(db,learning,janitor),search:new SearchService(db,learning)};};
 return {root,paths,open,...open()};
};
afterEach(()=>{for(const db of dbs.splice(0))try{db.close();}catch{};for(const dir of roots.splice(0))rmSync(dir,{recursive:true,force:true});});
const search=(values:number[],target:number):ModelDefinition=>({schemaVersion:1,title:'Search model',description:'Original deterministic probe fixture',config:{type:'search-comparison',values,target}});
const step:ModelAction={kind:'step'};
function finish(d:ModelDefinition){const actions:ModelAction[]=[];let f=preview(d);while(f.canStep){actions.push(step);f=preview(d,actions);}return {f,actions};}
const sample=()=>{const doc=JSON.parse(readFileSync(new URL('../fixtures/iteration-a/lessons/linear.json',import.meta.url),'utf8')) as AuthoredLesson;
 doc.blocks.push({id:'search-model',type:'explorer',definition:search([1,3,3,5,8,13,21],3)});
 doc.tasks[0]={...doc.tasks[0]!,questions:[],passPercent:100,scenario:{id:'trace-observation',blockId:'search-model',objectiveId:'trace',metric:'binary-index',operator:'eq',value:1}};return doc;};
const token=(d:{id:string;hash:string})=>({id:d.id,hash:d.hash});
async function author(f:ReturnType<typeof setup>){
 let draft=f.author.createDraft({title:'Original D model course',language:'en',author:'Praxis test',license:'CC0-1.0'});
 draft=f.author.saveDraftOutline(token(draft),{...draft.outline,summary:'Native model observations',modules:[{id:'m',title:'Models',lessons:[{id:'linear',title:sample().title}]}]});
 draft=f.author.saveDraftLesson(token(draft),sample());expect(f.author.validateDraft(token(draft)).valid).toBe(true);
 return (await f.author.commitDraft(token(draft))).course;
}
function advance(e:ExplorerService,s:ExplorerSession){while(s.frame.canStep)s=e.commandExplorer(s.id,s.version,step);return s;}
it('search matches first index for duplicates, absent, empty, edge positions and bounded probes',()=>{
 for(const [values,target] of [[[],0],[[1],1],[[1],2],[[1,3,3,3,5],3],[[0,1,2,3,4],0],[[0,1,2,3,4],4],[[0,1,2,3,4],8]] as [number[],number][]){
   const {f,actions}=finish(search(values,target));expect(f.state.type).toBe('search-comparison');if(f.state.type!=='search-comparison')throw Error('wrong state');
   const expected=values.indexOf(target);expect(f.state.linear.found??-1).toBe(expected);expect(f.state.binary.found??-1).toBe(expected);
   expect(f.state.linear.comparisons).toBe(expected<0?values.length:expected+1);expect(f.state.binary.comparisons).toBeLessThanOrEqual(Math.ceil(Math.log2(values.length+1)));
   expect(preview(search(values,target),actions)).toEqual(f);
 }
 const f=finish(search([1,3,3,5,8,13,21],3)).f;expect(f.observations).toContainEqual({metric:'binary-comparisons',value:3,unit:'probes'});
 expect(()=>preview(search([2,1],1))).toThrow('nondecreasing');
 expect(()=>preview(search([1],1),[step,step])).toThrow('finished');
});
it('native stack/queue preserves LIFO/FIFO and explicitly handles full/empty; BFS visits only reachable nodes in edge order',()=>{
 for(const mode of ['stack','queue'] as const){
   const d:ModelDefinition={schemaVersion:1,title:'Sequence',description:'Bounded order',config:{type:'stack-queue',mode,capacity:2,values:[1,2]}};
   const f=preview(d,[{kind:'insert',value:3}]);expect(f.state).toMatchObject({values:[1,2],operations:0,message:'full'});
   expect(preview(d,[{kind:'remove'}]).state).toMatchObject({removed:mode==='stack'?2:1,operations:1});
   expect(preview(d,[{kind:'remove'},{kind:'remove'},{kind:'remove'}]).state).toMatchObject({values:[],operations:2,message:'empty'});
 }
 const d:ModelDefinition={schemaVersion:1,title:'BFS',description:'Directed',config:{type:'graph-traversal',nodes:['a','b','c','d','e'],edges:[{from:'a',to:'c'},{from:'a',to:'b'},{from:'c',to:'a'},{from:'b',to:'d'},{from:'c',to:'d'}],start:'a'}};
 expect(finish(d).f.state).toMatchObject({visited:['a','c','b','d'],queue:[],edgeChecks:5,done:true});
});
it('rejects unknown version, host fields, nonfinite/oversize inputs, malformed graphs, actions and scenario refs',()=>{
 const d=search([1,2],2);
 for(const invalid of [{...d,schemaVersion:9},{...d,script:'process.exit()'},{...d,config:{...d.config,host:'shell'}},search([NaN],1),search([1],Infinity),search(Array(3),1),search(Array(65).fill(1),1)])expect(()=>definition(invalid)).toThrow();
 expect(()=>config({type:'stack-queue',mode:'stack',capacity:0,values:[]})).toThrow();
 expect(()=>config({type:'graph-traversal',nodes:['a'],edges:[{from:'a',to:'b'}],start:'a'})).toThrow();
 expect(()=>preview(d,[{kind:'remove'}])).toThrow();expect(()=>preview(d,Array(1))).toThrow();
 expect(()=>preview(templates[1]!.defaultDefinition,Array(129).fill({kind:'remove'}))).toThrow();
 const l=sample();l.tasks[0]!.scenario!.blockId='missing';expect(()=>lesson(l)).toThrow('Unknown scenario');
 const bad=sample();bad.tasks[0]!.scenario!.metric='size';expect(()=>lesson(bad)).toThrow('incompatible');
 const impossible=sample();impossible.tasks[0]!.scenario!.value=99;expect(()=>lesson(impossible)).toThrow('unreachable');
});
it('persists exact sessions, bounded replay/branch, version conflicts and source integrity after restart',async()=>{
 const f=setup(),c=await author(f),r:ExplorerRef={kind:'lesson',courseId:c.id,revisionId:c.revisionId,lessonId:'linear',blockId:'search-model'};
 const e=f.explorer;let s=e.openExplorer(r);expect(e.openExplorer(r)).toEqual(s);
 const initial=s.frame;s=e.commandExplorer(s.id,s.version,step);const first=s.frame;
 expect(()=>e.commandExplorer(s.id,1,step)).toThrow('version conflict');
 s=e.commandExplorer(s.id,s.version,{kind:'back'});expect(s.frame).toEqual(initial);s=e.commandExplorer(s.id,s.version,{kind:'forward'});expect(s.frame).toEqual(first);
 s=e.commandExplorer(s.id,s.version,{kind:'back'});s=e.commandExplorer(s.id,s.version,step);expect(s.historyLength).toBe(1);
 const id=s.id;f.db.close();const again=f.open();expect(again.explorer.getExplorerSession(id)).toEqual(s);
 const path=again.learning.verifiedArchive(c.id,c.revisionId).path;renameSync(path,path+'.missing');
 expect(again.explorer.getExplorerSession(id)).toMatchObject({status:'unavailable',available:false,frame:first});expect(()=>again.explorer.commandExplorer(id,s.version,step)).toThrow('unavailable');
 renameSync(path+'.missing',path);expect(again.explorer.getExplorerSession(id).status).toBe('ready');
 let q=again.explorer.openExplorer({kind:'template',modelType:'stack-queue'});
 for(let i=0;i<maxHistory;i++)q=again.explorer.commandExplorer(q.id,q.version,{kind:'insert',value:i});expect(q.historyLength).toBe(maxHistory);
 expect(()=>again.explorer.commandExplorer(q.id,q.version,{kind:'remove'})).toThrow('history limit');
 q=again.explorer.commandExplorer(q.id,q.version,{kind:'back'});q=again.explorer.commandExplorer(q.id,q.version,{kind:'remove'});expect(q.historyLength).toBe(maxHistory);
 expect(again.explorer.commandExplorer(q.id,q.version,{kind:'reset'}).historyLength).toBe(0);
},30000);
it('authoring/import/export v2, explicit scenario finalization, rollback, replay, fork deduplication and exact content isolation',async()=>{
 const f=setup(),c=await author(f),r={courseId:c.id,revisionId:c.revisionId,lessonId:'linear'},model:ExplorerRef={kind:'lesson',...r,blockId:'search-model'};
 const installed=f.learning.getLesson(r);expect(installed.tasks[0]!.scenario?.metric).toBe('binary-index');expect(installed.progress.finalEligible).toBe(false);expect(JSON.stringify(installed)).not.toContain('correctChoiceId');
 expect(()=>f.learning.submit({...r,activityId:'trace-task',submissionId:randomUUID(),answers:{}})).toThrow('native Explorer');
 let s=f.explorer.openExplorer(model);
 const req=(prediction:number)=>({sessionId:s.id,version:s.version,submissionId:randomUUID(),activityId:'trace-task',prediction});
 expect(f.explorer.submitExplorerScenario(req(1)).attempt.passed).toBe(false);expect(f.learning.progression.getProfile().level.xp).toBe(0);
 s=advance(f.explorer,s);expect(f.explorer.submitExplorerScenario(req(2)).attempt.passed).toBe(false);
 const passed=req(1);f.db.exec("CREATE TRIGGER reject_explorer_grant BEFORE INSERT ON progression_grants BEGIN SELECT RAISE(ABORT,'Injected Explorer rollback'); END;");
 expect(()=>f.explorer.submitExplorerScenario(passed)).toThrow('Injected Explorer rollback');expect(f.learning.listAttempts(r).items).toHaveLength(2);expect(f.learning.progression.getProfile().level.xp).toBe(0);
 f.db.exec('DROP TRIGGER reject_explorer_grant');
 const result=f.explorer.submitExplorerScenario(passed);expect(result.attempt.passed).toBe(true);expect(result.progress.coreSucceeded).toContain('trace-task');expect(result.progression!.grants[0]).toMatchObject({kind:'core',xp:20});expect(result.evidence[0]?.modelObservation).toMatchObject({metric:'binary-index',observed:1,prediction:1,predicateSatisfied:true,steps:3});expect(result.evidence[0]?.modelObservation?.traceDigest).toMatch(/^[a-f0-9]{64}$/);
 expect(f.learning.progression.listLearningEvidence().items[0]?.modelObservation).toEqual(result.evidence[0]?.modelObservation);
 expect(f.explorer.submitExplorerScenario(req(1)).progression!.grants).toEqual([]);
 const complete=s;s=f.explorer.commandExplorer(s.id,s.version,{kind:'reset'});expect(f.explorer.submitExplorerScenario(passed).replayed).toBe(true);expect(()=>f.explorer.submitExplorerScenario({...passed,prediction:9})).toThrow('conflict');
 expect(f.learning.progression.getProfile().level.xp).toBe(20);
 s=advance(f.explorer,s);expect(s.frame).toEqual(complete.frame);
 f.learning.submit({...r,activityId:'cost-task',submissionId:randomUUID(),answers:{'core-cost':'choice-3'}});
 expect(f.learning.getLesson(r).progress.finalEligible).toBe(true);
 f.learning.submit({...r,activityId:'final',submissionId:randomUUID(),answers:{'f1':'choice-2','f2':'choice-1','f3':'choice-3','f4':'choice-2','f5':'choice-2'}});
 expect(f.learning.getLesson(r).progress.completed).toBe(true);
 f.search.refresh('course:'+c.id);expect(f.search.search({query:'Search model'}).items.some(x=>x.locator.kind==='lesson'&&x.locator.blockId==='search-model')).toBe(true);
 expect(f.explorer.listExplorerModels('Search model').items[0]?.ref).toEqual(model);
 const exportPath=join(f.root,'export.praxis-course');expect(f.author.exportCourse(c.id,c.revisionId,exportPath).status).toBe('exported');
 const zip=new CourseZip(exportPath);try{const m=JSON.parse(zip.entry('manifest.json').toString());expect(m.schemaVersion).toBe(2);expect(zip.names()).toEqual(expect.arrayContaining(['manifest.json','lessons/linear.json']));expect(zip.entry('lessons/linear.json').toString()).not.toContain(passed.sessionId);}finally{zip.close();}
 const fresh=setup();expect((await fresh.learning.importCourse(exportPath)).status).toBe('imported');expect(fresh.explorer.openExplorer(model).historyLength).toBe(0);expect(fresh.learning.progression.getProfile().level.xp).toBe(0);
 let draft=f.author.openRevisionDraft(c.id,c.revisionId);draft=f.author.saveDraftLesson(token(draft),{...f.author.getDraftLesson(draft.id,'linear'),title:'Compatible retitle'});const next=(await f.author.commitDraft(token(draft))).course;
 const copied=f.explorer.openExplorer({...model,revisionId:next.revisionId});expect(copied.id).not.toBe(s.id);expect(copied.frame).toEqual(s.frame);expect(f.learning.getLesson({...r,revisionId:next.revisionId}).progress.completed).toBe(true);
 const fork=f.author.openRevisionDraft(c.id,next.revisionId,true),clone=(await f.author.commitDraft(token(fork))).course;let cloned=f.explorer.openExplorer({...model,courseId:clone.id,revisionId:clone.revisionId});cloned=advance(f.explorer,cloned);
 const before=f.learning.progression.getProfile().level.xp;expect(f.explorer.submitExplorerScenario({sessionId:cloned.id,version:cloned.version,submissionId:randomUUID(),activityId:'trace-task',prediction:1}).progression!.grants).toEqual([]);expect(f.learning.progression.getProfile().level.xp).toBe(before);
},30000);
it('evaluates actual graph and sequence scenario tasks; rejects changed config and invalid last operation',async()=>{
 const f=setup(),doc=sample();
 const sequence:ModelDefinition={schemaVersion:1,title:'Bounded stack',description:'Observe removal order',config:{type:'stack-queue',mode:'stack',capacity:2,values:[1,2]}};
 const graph=templates[2]!.defaultDefinition;
 doc.blocks.push({id:'sequence-model',type:'explorer',definition:sequence},{id:'graph-model',type:'explorer',definition:graph});
 doc.tasks[1]={...doc.tasks[1]!,questions:[],passPercent:100,scenario:{id:'graph-observation',blockId:'graph-model',objectiveId:'cost',metric:'visited-count',operator:'eq',value:4}};
 doc.tasks[2]={...doc.tasks[2]!,questions:[],passPercent:100,scenario:{id:'sequence-observation',blockId:'sequence-model',objectiveId:'trace',metric:'removed',operator:'eq',value:2}};
 let d=f.author.createDraft({title:'Original sequence and graph scenarios',language:'en',author:'Praxis test',license:'CC0-1.0'});
 d=f.author.saveDraftOutline(token(d),{...d.outline,summary:'Native model observations',modules:[{id:'m',title:'Models',lessons:[{id:'linear',title:doc.title}]}]});
 d=f.author.saveDraftLesson(token(d),doc);expect(f.author.validateDraft(token(d)).valid).toBe(true);
 const c=(await f.author.commitDraft(token(d))).course,r={kind:'lesson' as const,courseId:c.id,revisionId:c.revisionId,lessonId:'linear'},e=f.explorer;
 let g=e.openExplorer({...r,blockId:'graph-model'});g=advance(e,g);
 const grade=(s:ExplorerSession,activityId:string,prediction:number)=>e.submitExplorerScenario({sessionId:s.id,version:s.version,submissionId:randomUUID(),activityId,prediction});
 expect(grade(g,'cost-task',4).progression!.grants[0]).toMatchObject({kind:'core',xp:20});
 let q=e.openExplorer({...r,blockId:'sequence-model'});
 q=e.commandExplorer(q.id,q.version,{kind:'configure',config:{type:'stack-queue',mode:'queue',capacity:2,values:[2,1]}});
 q=e.commandExplorer(q.id,q.version,{kind:'remove'});expect(grade(q,'advanced-task',2).attempt.passed).toBe(false);
 q=e.commandExplorer(q.id,q.version,{kind:'configure',config:sequence.config});
 q=e.commandExplorer(q.id,q.version,{kind:'remove'});q=e.commandExplorer(q.id,q.version,{kind:'insert',value:3});
 expect(grade(q,'advanced-task',2).attempt.passed).toBe(false);
 q=e.commandExplorer(q.id,q.version,{kind:'back'});expect(grade(q,'advanced-task',2).progression!.grants[0]).toMatchObject({kind:'advanced',xp:30});
 expect(f.learning.progression.getProfile().level.xp).toBe(50);
},30000);
it('migrates v5 with old v1 learning, progression and evidence intact; rejects v1 carrying model and v3 unsupported',async()=>{
 const f=setup();const old=writeFixture(join(f.root,'old.praxis-course'));expect((await f.learning.importCourse(old)).status).toBe('imported');
 const r={courseId:'praxis-dev-algorithms',revisionId:'r1',lessonId:'linear'};const a=f.learning.submit({...r,submissionId:randomUUID(),activityId:'trace-task',answers:{'core-trace':'choice-2'}});
 f.db.exec('DROP TABLE explorer_sessions; DROP TABLE explorer_catalog; PRAGMA user_version=5');f.db.close();const migrated=f.open();
 expect(migrated.db.prepare('PRAGMA user_version').get()?.user_version).toBe(6);expect(migrated.learning.progression.getProfile().level.xp).toBe(20);expect(migrated.learning.listAttempts(r).items[0]).toEqual(a.attempt);
 const bad=writeFixture(join(f.root,'bad.praxis-course'),{mutate:(m:{id:string},docs:Map<string,AuthoredLesson>)=>{m.id='bad-model-v1';docs.set('linear',sample());}});
 expect((await migrated.learning.importCourse(bad)).diagnostics.join(' ')).toContain('schemaVersion 2');
 const future=writeFixture(join(f.root,'future.praxis-course'),{mutate:(m:{schemaVersion:number})=>{m.schemaVersion=3;}});
 expect((await migrated.learning.importCourse(future)).status).toBe('rejected');
 expect(migrated.explorer.listExplorerModels().items).toHaveLength(3);
},15000);
