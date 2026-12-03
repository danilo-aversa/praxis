import { _electron as electron } from 'playwright';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { auditLayout } from './layout-audit.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-layout-'));
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
let app;
const output='qa-output/layout';
await mkdir(output,{recursive:true});
try {
  const launch=async()=>{app=await electron.launch({args:['.'],env,timeout:30000});const page=await app.firstWindow();await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>document.fonts.ready.then(()=>undefined));return page;};
  let page=await launch();
  const reports=[];
  async function capture(name){
    const window=await app.browserWindow(page);
    for(const mode of ['light','dark']){
      await page.emulateMedia({colorScheme:mode,reducedMotion:'reduce'});
      for(const width of [640,1024,1440]){
        await window.evaluate((w,width)=>w.setContentSize(width,760),width);
        await page.waitForFunction(width=>innerWidth===width,width);
        const report=await page.evaluate(auditLayout);
        const stem=name+'-'+mode+'-'+width;
        await page.screenshot({path:join(output,stem+'.png'),fullPage:true,animations:'disabled',scale:'css'});
        await writeFile(join(output,stem+'.json'),JSON.stringify(report,null,2));
        reports.push({screen:stem,...report});
      }
    }
  }
  await page.getByRole('button',{name:'Use this directory'}).waitFor();
  await capture('setup');
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),join(dir,'data'));
  await app.close();app=undefined;
  page=await launch();
  await page.getByRole('heading',{name:'Your library is empty'}).waitFor();
  await capture('home');
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByLabel('Theme',{exact:true}).waitFor();
  await capture('settings');
  // Isolated fixture page; never alter production DOM or screenshot baselines.
  await page.goto('about:blank');
  await page.setContent('<main><section style="border:1px solid black;padding:8px"><div style="border:1px solid black;padding:8px"><p>Nested container</p></div></section><div data-layout-group style="display:flex;gap:1px"><button>One</button><button>Two</button></div><div style="width:3000px">Overflow</div></main>');
  const bad=await page.evaluate(auditLayout);
  for(const code of ['document-overflow','nested-outlines','crowded-controls','compressed-group'])assert.ok(bad.issues.some(x=>x.code===code),code+' not detected');
  await page.setContent('<main><section data-layout-group style="display:flex;gap:12px"><button style="min-height:36px">One</button><button style="min-height:36px">Two</button></section></main>');
  const good=await page.evaluate(auditLayout);
  assert.equal(good.issues.length,0,JSON.stringify(good));
  await writeFile(join(output,'summary.json'),JSON.stringify(reports,null,2));
  console.log(JSON.stringify({screens:reports.length,errors:reports.reduce((n,r)=>n+r.counts.errors,0),warnings:reports.reduce((n,r)=>n+r.counts.warnings,0),fixtures:'PASS'}));
  assert.equal(reports.reduce((n,r)=>n+r.counts.errors,0),0,'Rendered layout errors; inspect qa-output/layout');
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
