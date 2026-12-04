import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {startProgressionSession,callForProgression,auditProfile,durableSnapshot} from './progression-session.mjs';
import {courseFixture} from './learning-fixture.mjs';
import {authoredFixture} from './content-session.mjs';

export const methods=['listModelTemplates','listExplorerModels','previewExplorer','openExplorer','getExplorerSession','commandExplorer','submitExplorerScenario'];
export const definition=(config,title='QA model')=>({schemaVersion:1,title,description:'Original deterministic QA model.',config});
export const searchConfig={type:'search-comparison',values:[1,3,5,7,9,11,13],target:11};
export const sequenceConfig=(mode='queue')=>({type:'stack-queue',mode,capacity:2,values:[]});
export const graphConfig={type:'graph-traversal',nodes:['a','b','c','d','e','f'],edges:[{from:'a',to:'c'},{from:'a',to:'b'},{from:'c',to:'d'},{from:'b',to:'d'},{from:'d',to:'a'},{from:'d',to:'e'}],start:'a'};
export const blockId='qa-search-model',activityId='core';
export const block=()=>({id:blockId,type:'explorer',definition:definition(searchConfig,'QA search comparison')});
export function decorateLesson(l){
  l.objectives[0].text='Trace a linear search and determine the first matching index.';
  l.blocks.splice(2,0,block());
  l.tasks[0]={id:activityId,title:'Observe the first match',instructions:'Complete the comparison and report the first matching index.',kind:'core',passPercent:100,questions:[],scenario:{id:'qa-search-scenario',blockId,objectiveId:l.objectives[0].id,metric:'binary-index',operator:'eq',value:5}};
  return l;
}
export function explorerCourse({courseId='qa-explorer',revisionId='r1',version=1,parentRevisionId=null,mutateLesson,mutateManifest,long=false}={}){
 return courseFixture({courseId,revisionId,version,parentRevisionId,long,mutateLesson:ls=>{decorateLesson(ls[0]);mutateLesson?.(ls);},mutateManifest:m=>{m.schemaVersion=2;m.title='QA Explorer course';mutateManifest?.(m);}});
}
export function authoredExplorer(){
 const f=authoredFixture();f.outline.title='QA authored Explorer';decorateLesson(f.lessons[0]);return f;
}
export const lessonReference=(f)=>({courseId:f.manifest.id,revisionId:f.manifest.revisionId,lessonId:f.lessons[0].id});
export const modelRef=(r)=>({kind:'lesson',...r,blockId});
export const templateRef=modelType=>({kind:'template',modelType});
export const submission=(s,prediction=5,submissionId=randomUUID())=>({sessionId:s.id,version:s.version,submissionId,activityId,prediction});
export async function bounded(name,fn,ms=20000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(fn),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('QA deadline: '+name)),ms);})]);}
 finally{clearTimeout(timer);}
}
export async function startExplorerSession(opts={}){
 const s=await startProgressionSession({prefix:'praxis-qa-explorer-',...opts});
 try{
   assert.deepEqual(await s.page.evaluate(m=>m.filter(k=>typeof window.praxis?.[k]!=='function'),methods),[],'Required real Explorer IPC unavailable');
   s.page.setDefaultTimeout(15000);return s;
 }catch(e){await s.dispose();throw e;}
}
export const callForExplorer=s=>(method,...args)=>bounded('IPC '+method,()=>callForProgression(s)(method,...args),30000);
export async function commandSession(call,s,command){
 const next=await call('commandExplorer',s.id,s.version,command);
 assert.equal(next.id,s.id);assert.ok(next.version>s.version,'session revision did not advance');
 assert.ok(next.historyLength<=next.maxHistory);assert.ok(next.cursor>=0&&next.cursor<=next.historyLength);assert.equal(next.maxHistory,128);
 return next;
}
export async function finish(call,s){
 for(let i=0;i<128&&s.frame.canStep;i++)s=await commandSession(call,s,{kind:'step'});
 assert.equal(s.frame.state.done,true,'bounded model did not terminate');
 return s;
}
export const ledger=async call=>durableSnapshot(await auditProfile(call));
export function reportFor(suite){return {schema:1,suite,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',harnessSha:process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[]};}
export async function closeReport(s,output,name,report){
 if(!s)return;
 try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,name+'.json'),JSON.stringify(report,null,2));}
 finally{
  try{await bounded('disposable Electron cleanup',()=>s.dispose(),30000);}
  catch(e){const child=s.app?.process();if(child&&!child.killed)child.kill();throw e;}
 }
}
