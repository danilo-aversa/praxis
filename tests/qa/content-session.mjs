import assert from 'node:assert/strict';
import { startLearningSession,ipc } from './learning-session.mjs';
import { courseFixture } from './learning-fixture.mjs';
export const methods=['getCourseCapabilities','createDraft','openRevisionDraft','listDrafts','getDraft','getDraftLesson','saveDraftOutline','saveDraftLesson','discardDraft','validateDraft','commitDraft','exportCourse','listTopics','saveTopic','deleteTopic','listConcepts','getConcept','saveConcept','deleteConcept','listRelations','addRelation','deleteRelation','listConceptLinks','addConceptLink','deleteConceptLink','searchContent','rebuildSearch','listCollections','saveCollection','deleteCollection','listCollectionItems','setCollectionItem','listFavorites','setFavorite'];
export const token=d=>({id:d.id,hash:d.hash});
export const contentInput={title:'QA native authoring',language:'en',author:'Independent QA',license:'CC0-1.0'};
export const keywords={body:'quartzneedle',changed:'cobaltneedle',draft:'draftonlyneedle',secret:'hiddenanswerneedle',feedback:'hiddenfeedbackneedle',alias:'meridianalias',deleted:'retiredalias'};
export function authoredFixture({long=false}={}){
 const f=courseFixture({long});const lessons=structuredClone(f.lessons);
 lessons[0].blocks[1].text+=' '+keywords.body;
 lessons[0].blocks[4].question.choices[0].text=keywords.secret;
 lessons[0].blocks[4].question.feedback=keywords.feedback;
 return {outline:{...contentInput,summary:'Original native QA course',modules:[{id:'one',title:'Algorithms',lessons:lessons.map(({id,title})=>({id,title}))}]},lessons};
}
export async function assertContentAPI(page){
 const missing=await page.evaluate(m=>m.filter(k=>typeof window.praxis?.[k]!=='function'),methods);assert.deepEqual(missing,[],'Required integrated B API missing');
}
export async function startContentSession(opts={}){
 const s=await startLearningSession({prefix:'praxis-qa-content-',...opts});
 try{await assertContentAPI(s.page);return s;}catch(e){await s.dispose();throw e;}
}
export const callFor=s=>(m,...args)=>ipc(s.page,m,...args);
export async function createAuthored(s,fixture=authoredFixture()){
 const call=callFor(s);let d=await call('createDraft',{title:fixture.outline.title,language:fixture.outline.language,author:fixture.outline.author,license:fixture.outline.license});
 d=await call('saveDraftOutline',token(d),fixture.outline);
 for(const l of fixture.lessons)d=await call('saveDraftLesson',token(d),l);
 return d;
}
export async function pickExport(app,path){
 await app.evaluate(({dialog},value)=>{dialog.showSaveDialog=async()=>({canceled:value===null,filePath:value??undefined});},path);
}
export const topicInput=(label,parentId=null)=>({label,description:'QA original topic',parentId});
export const conceptInput=(label,aliases=[],topicIds=[],language='en')=>({label,aliases,definition:'A quartzneedle concept definition.',explanation:'Original expanded explanation for independent QA.',topicIds,language});
export async function searchAll(call,query){
 let offset=0;const items=[],seen=new Set();for(let i=0;i<100;i++){
 const p=await call('searchContent',{...query,offset,limit:10});
 assert.ok(p.items.length<=10);for(const x of p.items){const k=JSON.stringify(x.locator);assert.ok(!seen.has(k),'duplicate search locator');seen.add(k);items.push(x);}
 if(p.nextOffset===null)return {items,complete:p.complete};
 assert.ok(p.nextOffset>offset);offset=p.nextOffset;
 }throw Error('Search pagination did not terminate');
}
