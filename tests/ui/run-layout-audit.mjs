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
        await page.setViewportSize({width,height:760});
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
  await page.getByRole('combobox',{name:'Theme',exact:true}).waitFor();
  const categories=page.getByText('Category locations',{exact:true});
  const details=categories.locator('..');
  const coldNodes=await page.locator('main *').count();
  assert.equal(await details.locator('.px-path-list').count(),0,'closed category list must not be mounted on Settings entry');
  await capture('settings');
  await categories.focus();await page.keyboard.press('Enter');
  await details.locator('.px-path-list').waitFor();
  assert.ok(await categories.evaluate(e=>document.activeElement===e),'disclosure lost keyboard focus');
  const expandedNodes=await page.locator('main *').count();
  const actualPaths=await details.locator('.px-path-list dd code').allTextContents();
  assert.deepEqual([...actualPaths].sort(),Object.values((await page.evaluate(()=>window.praxis.getStorage())).paths).sort());
  await page.keyboard.press('Enter');
  assert.equal(await details.evaluate(e=>e.open),false);
  assert.equal(await details.locator('.px-path-list').count(),1,'opened details must retain their subtree on collapse');
  await page.keyboard.press('Enter');
  await details.locator('.px-path-list').waitFor();
  assert.deepEqual(await details.locator('.px-path-list dd code').allTextContents(),actualPaths);
  await categories.evaluate(e=>e.blur());
  console.log(JSON.stringify({deferredCategories:'PASS',coldNodes,expandedNodes,paths:actualPaths.length}));
  await capture('settings-expanded');
  // Isolated fixture page; never alter production DOM or screenshot baselines.
  const fixtureWindow=app.waitForEvent('window');
  await app.evaluate(async ({BrowserWindow})=>{const w=new BrowserWindow({show:false,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});await w.loadURL('data:text/html,<html><body></body></html>');});
  const fixture=await fixtureWindow;
  await fixture.setContent('<main><div style="position:relative;height:70px"><div style="position:absolute;top:0;left:0"><button style="width:100px;height:40px">A</button></div><div style="position:absolute;top:10px;left:10px"><button style="width:100px;height:40px">B</button></div></div><div style="overflow:hidden;width:40px;height:30px"><button style="width:100px;height:30px">Clipped</button></div><div data-layout-group style="display:grid;gap:0">'+ '<div style="height:24px">Dense</div>'.repeat(6) +'</div><div data-layout-anchor="main">Heading</div><div data-layout-anchor="main" style="padding-left:20px">Body</div><p>Click the Create button to create a project.</p><p>This repeated copy is deliberately redundant.</p><p>This repeated copy is deliberately redundant.</p><div data-layout-group style="display:flex;gap:100px"><button>Left</button><button>Right</button></div><div data-layout-group style="display:flex;align-items:flex-start;width:400px;height:300px;gap:12px"><button>One</button><button>Two</button></div><button style="width:500px;min-height:36px">Run</button><button style="height:100px">Tall</button><button class="px-button" style="display:inline-flex;align-items:center;gap:8px;min-height:36px"><span class="px-busy-slot" style="width:16px"></span><span class="px-button-label">Centered?</span></button><section style="border:1px solid black;padding:8px"><div style="border:1px solid black;padding:8px"><p>Nested container</p></div></section><div data-layout-group style="display:flex;gap:1px"><button>One</button><button>Two</button></div><div style="width:3000px">Overflow</div></main>');
  const bad=await fixture.evaluate(auditLayout);
  for(const code of ['document-overflow','nested-outlines','crowded-controls','compressed-group','instructional-copy','repeated-copy','excessive-group-gap','sparse-group','oversized-control','oversized-control-height','off-center-command-label','grid-anchor-drift','overlapping-controls','ancestor-clipping','dense-group'])assert.ok(bad.issues.some(x=>x.code===code),code+' not detected');
  await fixture.setContent('<main><section data-layout-group style="display:flex;gap:12px"><button style="min-height:36px;min-width:36px">One</button><button style="min-height:36px;min-width:36px">Two</button></section></main>');
  const good=await fixture.evaluate(auditLayout);
  assert.equal(good.issues.length,0,JSON.stringify(good));
  // A collapsed details element can retain ghost geometry in Chromium.
  // The same actually overlapping controls must still be detected when opened.
  await fixture.setContent('<main><details><summary style="min-height:36px">Options</summary><div style="position:relative;height:70px"><button style="position:absolute;top:0;left:0;width:100px;height:40px">First</button><button style="position:absolute;top:10px;left:10px;width:100px;height:40px">Second</button></div></details><div style="opacity:0"><button>Invisible command</button></div></main>');
  const closed=await fixture.evaluate(auditLayout);
  assert.equal(closed.counts.controls,1,JSON.stringify(closed));
  assert.equal(closed.issues.length,0,JSON.stringify(closed));
  await fixture.evaluate(()=>{document.querySelector('details').open=true;});
  const opened=await fixture.evaluate(auditLayout);
  assert.equal(opened.counts.controls,3,JSON.stringify(opened));
  assert.ok(opened.issues.some(x=>x.code==='overlapping-controls'),'visible overlap not detected');
  await writeFile(join(output,'summary.json'),JSON.stringify(reports,null,2));
  console.log(JSON.stringify({screens:reports.length,errors:reports.reduce((n,r)=>n+r.counts.errors,0),warnings:reports.reduce((n,r)=>n+r.counts.warnings,0),fixtures:'PASS'}));
  assert.equal(reports.reduce((n,r)=>n+r.counts.errors,0),0,'Rendered layout errors; inspect qa-output/layout');
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
