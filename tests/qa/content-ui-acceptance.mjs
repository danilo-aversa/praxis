import assert from 'node:assert/strict';
import { writeFile,readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { startContentSession,callFor,pickExport,contentInput,keywords,authoredFixture,token,createAuthored } from './content-session.mjs';
import { allAttempts } from './learning-session.mjs';
import { auditLayout } from '../ui/layout-audit.mjs';
import { nav,heading,command,goLibrary,openCourse,openLesson,lessonReady } from './learning-ui-acceptance.mjs';
export const field=(page,name)=>page.getByLabel(name,{exact:true});
export const panel=(page,name)=>page.locator('.px-panel').filter({has:heading(page,name)});
export async function saved(page){await page.getByRole('status').filter({hasText:/^Saved$/}).waitFor();}
export async function clickReady(page,name){await command(page,name).click();}
export async function captureContent(s,name,width=1024,zoom=1){
 const page=s.page;await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
 const win=await s.app.browserWindow(page);await win.evaluate((w,{width,zoom})=>{w.webContents.setZoomFactor(zoom);w.setContentSize(width,760);},{width,zoom});
 await page.waitForFunction(({width,zoom})=>Math.abs(innerWidth-width/zoom)<=2,{width,zoom});await page.evaluate(()=>{scrollTo(0,0)});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const layout=await page.evaluate(auditLayout),file=join(s.output,name);
 if(zoom===1)await page.screenshot({path:file+'.png',fullPage:false,animations:'disabled',scale:'css'});
 else await writeFile(file+'.png',Buffer.from(await win.evaluate(async w=>(await w.webContents.capturePage()).toPNG().toString('base64')),'base64'));
 await writeFile(file+'.json',JSON.stringify(layout,null,2));assert.equal(layout.counts.errors,0,JSON.stringify(layout.issues));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'whole-page overflow');
}
export async function makeDraftUI(s,title='QA UI authored course'){
 const page=s.page;await goLibrary(page);await command(page,'New course').click();await heading(page,'Course Editor').waitFor();
 await field(page,'Course title').fill(title);await field(page,'Author').fill(contentInput.author);await field(page,'License').fill(contentInput.license);
 await command(page,'Create draft').click();await heading(page,title).waitFor();await field(page,'Summary').fill('Original native QA course.');await command(page,'Add module').click();await field(page,'Module title').fill('Algorithms');
 await command(page,'Add lesson').click();await field(page,'Lesson title').waitFor();
}
async function question(scope,prompt,answer,wrong){
 await field(scope,'Question').fill(prompt);await field(scope,'Choice 1').fill(answer);await field(scope,'Choice 2').fill(wrong);
 await field(scope,'Correct choice').selectOption({label:'Choice 1 — '+answer});await field(scope,'Feedback').fill('QA feedback only');
}
async function makeLesson(page,title,text){
 await field(page,'Lesson title').fill(title);await command(page,'Add objective').click();await field(page,'Objective 1').fill('Describe the invariant');
 await field(page,'Block type').selectOption('text');await command(page,'Add block').click();await field(page,'Text').fill(text);
 await field(page,'Block type').selectOption('heading');await command(page,'Add block').click();await field(page,'Heading').fill('Invariant');
 await command(page,'Move block up').click();
 await field(page,'Block type').selectOption('code');await command(page,'Add block').click();await field(panel(page,'Blocks'),'Language').fill('javascript');await field(page,'Code').fill('const invariant = true;');
 await field(page,'Block type').selectOption('diagram');await command(page,'Add block').click();await field(page,'Diagram description').fill('Compare then return');await field(page,'Node 1').fill('Compare');await command(page,'Add node').click();await field(page,'Node 2').fill('Return');await command(page,'Add edge').click();
 await field(page,'Block type').selectOption('quiz');await command(page,'Add block').click();await question(panel(page,'Blocks'),'What holds?','Invariant','Random');
 await command(page,'Tasks & assessment').click();await command(page,'Add task').click();await page.getByText('Core · Core Task',{exact:true}).click();
 const tasks=panel(page,'Tasks');await field(tasks,'Task type').selectOption('core');await field(tasks,'Activity title').fill('Core check');await field(tasks,'Instructions').fill('Select the invariant');
 await tasks.getByText('Question 1',{exact:true}).click();await question(tasks,'Core question','Invariant','Random');
 const final=panel(page,'Final Assessment');await field(final,'Instructions').fill('Select the invariant');await final.getByRole('button',{name:'Add question'}).click();await final.getByText('Question 1',{exact:true}).click();await question(final,'Final question','Invariant','Random');
 await saved(page);
}
export async function runContentUI(){
 const output=process.env.PRAXIS_QA_CONTENT_OUTPUT??'qa-output/content';let s;const report={schema:1,sourceSha:process.env.QA_PACKAGE_SHA??process.env.GITHUB_SHA??'local',platform:process.platform,packaged:!!process.env.PRAXIS_QA_EXECUTABLE,scenarios:[],errors:[]};
 const check=async(n,f)=>{await f();report.scenarios.push(n);console.log('CONTENT UI PASS '+n);};
 try{
 s=await startContentSession({output});s.page.on('console',m=>{if(m.type()==='error')console.log('CONTENT_UI_CONSOLE '+m.text());});s.page.on('pageerror',e=>console.log('CONTENT_UI_PAGEERROR '+e.stack));const call=callFor(s);let d,c;
 await check('native new course, module and two lessons, autosave and restart',async()=>{
   await makeDraftUI(s);await makeLesson(s.page,'UI first lesson',keywords.body+' Original QA content.');
   await command(s.page,'Course outline').click();await command(s.page,'Add lesson').click();await makeLesson(s.page,'UI second lesson','Second lesson content.');
   await command(s.page,'Course outline').click();await command(s.page,'Move lesson 2 up').click();await saved(s.page);
   d=(await call('listDrafts')).items[0];assert.equal(d.title,'QA UI authored course');assert.deepEqual((await call('getDraft',d.id)).outline.modules[0].lessons.map(l=>l.title),['UI second lesson','UI first lesson']);
   await s.restart();await goLibrary(s.page);await command(s.page,'Browse drafts').click();await command(s.page,d.title).click();await heading(s.page,d.title).waitFor();
   assert.equal(await field(s.page,'Lesson 1 title').inputValue(),'UI second lesson');await captureContent(s,'editor-outline-light-1024');
   await command(s.page,'Edit lesson').nth(1).click();await field(s.page,'Lesson title').waitFor();await command(s.page,'Preview lesson').click();
 });
 await check('same semantic preview and committed Reader, no preview evidence, native export',async()=>{
   const page=s.page,preview=page.getByRole('article',{name:'Lesson preview'});await preview.waitFor();
   assert.match(await preview.innerText(),new RegExp(keywords.body));assert.equal(await preview.getByRole('img',{name:/Diagram/}).count(),1);
   await preview.getByRole('radio',{name:'Invariant',exact:true}).check();
   assert.equal((await call('getResume')),null);assert.deepEqual((await call('listCourses')).items,[]);
   await captureContent(s,'editor-preview-light-1024');
   await command(page,'Validate draft').click();await page.getByText('Draft is valid.',{exact:true}).waitFor();
   await command(page,'Commit revision').click();await page.getByRole('dialog').getByRole('button',{name:'Commit revision',exact:true}).click();await page.getByText('Revision 1 committed.',{exact:true}).waitFor();
   c=(await call('listCourses')).items[0];assert.equal(c.lessonCount,2);assert.equal(c.completedCount,0);
   const p=join(s.dir,'ui-export.praxis-course');await pickExport(s.app,p);await command(page,'Export course').click();await page.getByText('Exported:',{exact:false}).waitFor();assert.ok((await readFile(p)).length>0);
   await command(page,'Open course').click();await heading(page,c.title).waitFor();await openLesson(page,'UI first lesson');
   const article=page.getByRole('article',{name:'Lesson content'});assert.match(await article.innerText(),new RegExp(keywords.body));assert.equal(await article.locator('[data-block-id]').count(),5);
   const details=await call('getCourse',c.id);const ref={courseId:c.id,revisionId:c.revisionId,lessonId:details.modules[0].lessons[1].id};assert.deepEqual(await allAttempts(page,ref),[]);
 });
 await check('native knowledge create, topic membership, exact search and deep link',async()=>{
   const page=s.page;await nav(page,'Knowledge Base').click();await heading(page,'Knowledge Base').waitFor();await command(page,'New topic').click();await field(page,'Topic name').fill('QA Algorithms');await command(page,'Save topic').click();
   await command(page,'New concept').click();await field(page,'Concept name').fill('QA Invariant');await field(page,'Aliases (one per line)').fill(keywords.alias);await field(page,'Definition').fill('A preserved condition.');await field(page,'Expanded explanation').fill('A local concept with durable definition.');
   if(await field(page,'Topic membership').locator('option').filter({hasText:'QA Algorithms'}).count()){await field(page,'Topic membership').selectOption({label:'QA Algorithms'});await command(page,'Add topic').click();}await command(page,'Save concept').click();
   await heading(page,'QA Invariant').waitFor();const concept=(await call('listConcepts')).items.find(c=>c.label==='QA Invariant');assert.equal(concept.topicIds.length,1);await captureContent(s,'knowledge-light-1024');
   await nav(page,'Search').click();await heading(page,'Search').waitFor();await field(page,'Search local content').fill(keywords.alias);await field(page,'Content type').selectOption('concept');await page.getByRole('main').getByRole('button',{name:'Search',exact:true}).click();await command(page,'QA Invariant').waitFor();await captureContent(s,'search-light-1024');await command(page,'QA Invariant').click();await heading(page,'QA Invariant').waitFor();
   await nav(page,'Search').click();await field(page,'Search local content').fill(keywords.body);await field(page,'Content type').selectOption('lesson');await page.getByRole('main').getByRole('button',{name:'Search',exact:true}).click();await command(page,'UI first lesson').click();await lessonReady(page,'UI first lesson');
   assert.ok(await page.getByRole('article',{name:'Lesson content'}).getByText(keywords.body,{exact:false}).count());
 });
 assert.deepEqual(s.errors,[]);assert.deepEqual(s.requests,[]);console.log('PRAXIS_CONTENT_UI_PASS '+JSON.stringify({platform:process.platform,packaged:report.packaged,scenarios:report.scenarios.length}));
 }catch(e){report.errors.push(String(e));if(s?.page){await s.page.screenshot({path:join(output,'failure.png')}).catch(()=>{});console.log('CONTENT_UI_FAILURE_DOM '+await s.page.locator('body').innerText().catch(()=>''));console.log('CONTENT_UI_FAILURE_ERRORS '+JSON.stringify(s.errors));}throw e;}
 finally{if(s){try{report.pageErrors=s.errors;report.externalRequests=s.requests;await writeFile(join(output,'ui.json'),JSON.stringify(report,null,2));}finally{await s.dispose();}}}
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('/content-ui-acceptance.mjs'))await runContentUI();
