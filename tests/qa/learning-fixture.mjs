// Original synthetic QA curriculum, deliberately independent of the production fixture/builder.
import { createHash } from 'node:crypto';
import { zipFixture,archiveCases } from './zip-fixture.mjs';
const bytes=value=>Buffer.from(JSON.stringify(value),'utf8');
const sha256=data=>createHash('sha256').update(data).digest('hex');
export const names={course:'QA: Search and invariants',first:'Linear search and bounds',second:'Binary search and invariants',long:'QA: Long mixed lesson'};
export const ids={course:'qa-search-invariants',r1:'r1',r2:'r2',first:'linear',second:'binary',long:'qa-long-mixed',core:'core',advanced:'advanced',final:'final',practice:'practice',anchor:'code'};
const q=(id,prompt,correct,wrong,objectiveId='objective',critical=false)=>({id,prompt,choices:[{id:'a',text:correct},{id:'b',text:wrong}],objectiveId,weight:1,critical,correctChoiceId:'a',feedback:'QA feedback: '+correct});
function lesson(id,title,binary=false,long=false){
  const objective={id:'objective',text:binary?'Maintain a sorted search interval and reduce it safely.':'Track the examined prefix and return only a valid match.'};
  const subject=binary?'sorted interval':'examined prefix';
  const questions=[
    q('final-critical','Which invariant is required?',binary?'Search range contains every possible match':'Examined prefix contains no unreported match','Any element can be ignored without checking','objective',true),
    q('final-2','When can the search stop?','The target is found or the candidate range is empty','After exactly one comparison'),
    q('final-3','What does a missing target return?','A designated not-found result','An arbitrary matching index'),
    q('final-4','What must an index denote?','A valid element position','An unchecked memory address'),
    q('final-5','How do we verify a boundary case?','Test empty input and endpoint matches','Skip boundary cases')];
  const blocks=[
    {id:'overview',type:'heading',text:'Invariant and strategy',level:2},
    {id:'explanation',type:'text',text:'A '+subject+' is a precise statement about work already performed. Verify it before moving the boundary. The algorithm should return a valid index or a not-found result.'},
    {id:'code',type:'code',language:'javascript',code:binary?'while (lo <= hi) { const mid = Math.floor((lo + hi) / 2); /* compare and shrink interval */ }':'for (let i = 0; i < items.length; i++) { if (items[i] === target) return i; } return -1;'},
    {id:'diagram',type:'diagram',description:'Search starts with a candidate range and either finds a match or reduces the range.',nodes:[{id:'start',label:'Candidate range'},{id:'check',label:'Compare'},{id:'done',label:'Return result'}],edges:[{from:'start',to:'check'},{from:'check',to:'done',label:'match or empty'}]},
    {id:ids.practice,type:'quiz',question:q('practice-q','What is the first step?','Identify the candidate range','Return a random index')}
  ];
  if(long)for(let i=0;i<30;i++){
    const n=i+1;
    blocks.push({id:'h-'+n,type:'heading',text:'Worked boundary case '+n,level:3},
      {id:'p-'+n,type:'text',text:('Compare the next candidate, preserve the invariant, and verify that the remaining range is valid. ').repeat(8)},
      {id:'c-'+n,type:'code',language:'javascript',code:'const candidates = ['+n+', '+(n+1)+', '+(n+2)+'];\nconst result = candidates.indexOf('+(n+1)+');'},
      {id:'d-'+n,type:'diagram',description:'Case '+n+': compare candidate and return.',nodes:[{id:'a',label:'Candidate '+n},{id:'b',label:'Result'}],edges:[{from:'a',to:'b'}]});
  }
  return {id,title,objectives:[objective],blocks,tasks:[
    {id:ids.core,title:'Verify the invariant',instructions:'Choose the statement that preserves the invariant.',kind:'core',passPercent:100,questions:[q('core-q','Which action preserves correctness?','Compare before excluding a candidate','Exclude arbitrary candidates','objective',true)]},
    {id:ids.advanced,title:'Check edge cases',instructions:'Identify a useful additional boundary test.',kind:'advanced',passPercent:100,questions:[q('advanced-q','Which test is valuable?','An empty input and the first or last item','Only the average case')] }
  ],finalAssessment:{id:ids.final,title:'Search final assessment',instructions:'Answer all five questions. The first is essential.',passPercent:80,questions}};
}
export function courseFixture({courseId=ids.course,revisionId=ids.r1,version=1,parentRevisionId=null,long=false,mutateLesson,mutateManifest,staleHash=false}={}){
  const lessons=[lesson(ids.first,names.first,false,long),lesson(ids.second,names.second,true)];
  const original=lessons.map(bytes);
  if(mutateLesson)mutateLesson(lessons);
  const documents=lessons.map((value,i)=>({name:'lessons/'+value.id+'.json',data:bytes(value),method:i%2?8:0}));
  const manifest={schemaVersion:1,id:courseId,revisionId,version,parentRevisionId,title:long?names.long:names.course,summary:version===1?'Original independent QA course about searching and invariants.':'Revised independent QA course; original evidence remains historical.',language:'en',author:'Praxis QA fixtures',license:'CC0-1.0',modules:[{id:'search',title:'Search',lessons:lessons.map((value,i)=>({id:value.id,title:value.title,path:documents[i].name,sha256:sha256(staleHash?original[i]:documents[i].data)}))}]};
  if(mutateManifest)mutateManifest(manifest);
  const entries=[{name:'manifest.json',data:bytes(manifest)},...documents];
  return {manifest,lessons,entries,archive:zipFixture(entries)};
}
export function courseCases(){
  const valid=courseFixture(),base=archiveCases(valid.entries);
  return {...base,
    unsupportedSchema:courseFixture({mutateManifest:m=>m.schemaVersion=999}).archive,
    unsupportedBlock:courseFixture({mutateLesson:l=>l[0].blocks[1].type='script'}).archive,
    duplicateBlock:courseFixture({mutateLesson:l=>l[0].blocks.push({...l[0].blocks[0]})}).archive,
    invalidObjective:courseFixture({mutateLesson:l=>l[0].finalAssessment.questions[0].objectiveId='missing'}).archive,
    invalidDiagram:courseFixture({mutateLesson:l=>l[0].blocks[3].edges[0].to='missing'}).archive,
    invalidChoice:courseFixture({mutateLesson:l=>l[0].tasks[0].questions[0].correctChoiceId='missing'}).archive,
    missingCore:courseFixture({mutateLesson:l=>l[0].tasks=l[0].tasks.filter(t=>t.kind!=='core')}).archive,
    hashMismatch:courseFixture({mutateLesson:l=>l[0].blocks[1].text+=' Changed.',staleHash:true}).archive,
    conflict:courseFixture({mutateLesson:l=>l[0].blocks[1].text+=' Conflicting content.'}).archive,
    successor:courseFixture({revisionId:ids.r2,version:2,parentRevisionId:ids.r1}).archive,
    unrelatedLineage:courseFixture({revisionId:'r3',version:3,parentRevisionId:'missing'}).archive,
    long:courseFixture({courseId:ids.long,long:true}).archive
  };
}
