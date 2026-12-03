import { _electron as electron } from 'playwright';
import { resolve } from 'node:path';
export async function launchDesktop(env) {
  const executable=process.env.PRAXIS_QA_EXECUTABLE;
  const app=await electron.launch({
    ...(executable?{executablePath:resolve(executable),args:[]}:{args:['.']}),
    env,timeout:60000
  });
  if(executable){try{if(!await app.evaluate(({app})=>app.isPackaged))throw Error('Expected actual packaged application');}catch(error){await app.close();throw error;}}
  return app;
}
export async function readyPage(app) {
  const page=await app.firstWindow();
  await page.waitForFunction(()=>Boolean(window.praxis?.getStorage));
  return page;
}
export async function homeReady(page) {
  await page.getByRole('heading',{name:'Your library is empty',exact:true}).waitFor();
  const status=await page.evaluate(()=>window.praxis.getStorage());
  if(!status.configured||status.restartRequired||status.recoveryError)throw Error('Home is not usable: '+JSON.stringify(status));
  return status;
}
