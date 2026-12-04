import assert from 'node:assert/strict';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir,networkInterfaces } from 'node:os';
import { readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { launchDesktop,readyPage,homeReady } from './desktop-session.mjs';
import { ids } from './learning-fixture.mjs';

export const learningMethods=['importCourse','listCourses','getCourse','getLesson','saveAnchor','getResume','submitActivity','listAttempts','activateRevision'];
export async function assertLearningAPI(page){
  const missing=await page.evaluate(methods=>methods.filter(m=>typeof window.praxis?.[m]!=='function'),learningMethods);
  assert.deepEqual(missing,[],'Required integrated learning API missing');
}
export const lessonRef=(courseId=ids.course,revisionId=ids.r1,lessonId=ids.first)=>({courseId,revisionId,lessonId});
export const ipc=(page,method,...args)=>page.evaluate(({method,args})=>window.praxis[method](...args),{method,args});
export async function pickArchive(app,path){
  // Only the native file chooser is intercepted. No IPC handlers or application services are replaced.
  await app.evaluate(({dialog},value)=>{dialog.showOpenDialog=async()=>({canceled:value===null,filePaths:value===null?[]:[value]});},path);
}
export function assertPublicLesson(lesson){
  const check=value=>{
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){for(const item of value)check(item);return;}
    for(const [key,child] of Object.entries(value)){
      assert.ok(!['correctChoiceId','feedback','answerKey','solution'].includes(key),'authored answer/feedback exposed in public lesson: '+key);
      check(child);
    }
  };check(lesson);
}
export async function allAttempts(page,ref){
  const result=[];let offset=0;const offsets=new Set();
  for(;;){
    assert.ok(!offsets.has(offset),'repeated pagination cursor');offsets.add(offset);
    const response=await ipc(page,'listAttempts',ref,offset,2);
    assert.ok(response.items.length<=2);
    result.push(...response.items);
    if(response.nextOffset===null)break;
    assert.ok(Number.isInteger(response.nextOffset)&&response.nextOffset>offset);
    offset=response.nextOffset;
    assert.ok(offsets.size<=50,'unexpected attempt count in fixture');
  }
  assert.equal(new Set(result.map(x=>x.id)).size,result.length,'duplicate historical attempt IDs');
  return result;
}
export async function startLearningSession({prefix='praxis-qa-learning-',output='qa-output/learning',configured=true,qaClock}={}){
  if(process.env.PRAXIS_QA_NET_PARENT){
    const namespace=readlinkSync('/proc/self/ns/net');
    assert.notEqual(namespace,process.env.PRAXIS_QA_NET_PARENT,'network namespace is not isolated');
    assert.ok(Object.values(networkInterfaces()).flat().every(i=>i.internal),'non-loopback network interface present');
    console.log('PRAXIS_LEARNING_OS_OFFLINE '+namespace);
  }
  const dir=await mkdtemp(join(tmpdir(),prefix));
  const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
  let clockMs=qaClock;
  const setClock=async ms=>{assert.ok(qaClock!==undefined&&Number.isSafeInteger(ms)&&ms>=0,'invalid explicit QA clock');await mkdir(env.PRAXIS_BOOTSTRAP_DIR,{recursive:true});await writeFile(join(env.PRAXIS_BOOTSTRAP_DIR,'qa-clock-ms.txt'),String(ms));clockMs=ms;};
  if(qaClock!==undefined){env.PRAXIS_QA_CLOCK='1';await setClock(qaClock);}
  const data=join(dir,'custom data'),overrides={library:join(dir,'library override')};
  const errors=[],requests=[];
  let app,page,state;
  const close=async()=>{if(app){await app.close();app=undefined;page=undefined;}};
  const open=async()=>{
    app=await launchDesktop(env);page=await readyPage(app);
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('request',req=>{if(/^https?:/i.test(req.url()))requests.push(req.url());});
    await page.context().setOffline(true);await assertLearningAPI(page);
    return page;
  };
  const dispose=async()=>{try{await close();}finally{await rm(dir,{recursive:true,force:true});}};
  try{
    await mkdir(output,{recursive:true});await open();
    if(configured){
      await page.getByRole('button',{name:'Use this directory'}).waitFor();
      const saved=await ipc(page,'configureStorage',{root:data,overrides});assert.equal(saved.restartRequired,true);
      await close();await open();state=await homeReady(page);
      assert.equal(state.root,data);assert.deepEqual(state.overrides,overrides);
      assert.equal(state.paths.library,join(overrides.library,'Praxis-library'));
    }
    const result={dir,env,data,overrides,errors,requests,output,get app(){return app;},get page(){return page;},get state(){return state;},get clockMs(){return clockMs;},setClock,close,open,dispose};
    result.restart=async()=>{await close();await open();const current=await ipc(page,'getStorage');assert.equal(current.configured,true);assert.equal(current.restartRequired,false);assert.equal(current.recoveryError,undefined);return current;};
    result.importBytes=async(name,bytes)=>{
      const path=join(dir,name+'.praxis-course');await writeFile(path,bytes);
      await pickArchive(app,path);return ipc(page,'importCourse');
    };
    return result;
  }catch(error){await dispose();throw error;}
}
