import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { build } from 'vite';
import { mkdtemp,mkdir,writeFile,rm,readdir,readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
const dir=await mkdtemp(join(tmpdir(),'praxis-motion-'));
const output='qa-output/motion';
await mkdir(output,{recursive:true});
let app;
const report={routes:[],studio:[],errors:[]};
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
const close=async()=>{if(app){await app.close();app=undefined;}};
const launch=async()=>{app=await electron.launch({args:['.'],env,timeout:30000});const page=await app.firstWindow();page.on('pageerror',e=>report.errors.push(String(e)));await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();return page;};
const settle=async page=>page.evaluate(async()=>{for(const a of document.getAnimations()){if(a.effect?.getTiming().iterations===Infinity)continue;await a.finished.catch(()=>{});}});
const box=async locator=>{const b=await locator.boundingBox();assert.ok(b);return b;};
const sameBox=(a,b,message)=>{for(const k of ['x','y','width','height'])assert.ok(Math.abs(a[k]-b[k])<=1,message+' '+k+': '+a[k]+' vs '+b[k]);};
const screenshot=async(page,name)=>page.screenshot({path:join(output,name+'.png'),animations:'allow',scale:'css'});
try {
  // Build-level evidence that the first route can load without Settings JS.
  const assets=await readdir('dist/renderer/assets');
  const chunks=assets.filter(n=>/^storage-[\w-]+\.js$/.test(n));
  assert.equal(chunks.length,1,'Expected separately emitted Settings route chunk');
  const initialHtml=await readFile('dist/renderer/index.html','utf8');
  assert.ok(!initialHtml.includes(chunks[0]),'Settings chunk eagerly linked in HTML');
  report.routeChunk={name:chunks[0],initialLink:false};
  let page=await launch();
  await page.getByRole('button',{name:'Use this directory'}).waitFor();
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),join(dir,'data'));
  await close();page=await launch();
  await page.getByRole('heading',{name:'Your library is empty'}).waitFor();
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  await page.setViewportSize({width:1024,height:760});
  await settle(page);
  const home=page.getByRole('button',{name:'Home',exact:true});
  const settings=page.getByRole('button',{name:'Settings',exact:true});
  const heading=page.locator('.px-header');
  const before=await box(heading),homeBefore=await box(home),settingsBefore=await box(settings);
  // Start real navigation with keyboard activation. The indicator transitions continuously;
  // the semantic route and focus update without waiting for the animation.
  const initialResources=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name));
  assert.ok(!initialResources.some(name=>name.includes(chunks[0])),'Settings chunk already loaded at Home');
  await settings.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  await page.getByRole('button',{name:'Inspect storage',exact:true}).waitFor();
  report.routeChunk.loadedAfterNavigation=(await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name))).some(name=>name.includes(chunks[0]));
  assert.equal(await settings.getAttribute('aria-current'),'page');
  assert.equal(await settings.evaluate(e=>document.activeElement===e),true);
  // Sample an actual interrupted transition in one browser task so host/tool delays
  // cannot accidentally wait out the entire animation.
  const motion=await page.evaluate(async()=>{
    const nav=document.querySelector('.px-activity');
    const header=document.querySelector('.px-header');
    const buttons=[...nav.querySelectorAll('button')];
    const y=()=>{const tr=getComputedStyle(nav,'::before').transform;return tr==='none'?0:new DOMMatrixReadOnly(tr).m42;};
    const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
    const baseline=[header,...buttons].map(rect);
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const frames=[];
    const capture=(t,phase)=>frames.push({t,phase,position:y(),route:nav.dataset.area,active:nav.querySelector('[aria-current=page]')?.getAttribute('aria-label'),geometry:[header,...buttons].map(rect)});
    await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
    buttons[0].focus();buttons[0].click(); // reverse from Settings
    let start=await frame();capture(start,'reverse-to-home');
    for(let i=0;i<4;i++){const t=await frame();capture(t,'reverse-to-home');}
    const settingsButton=buttons.find(b=>b.getAttribute('aria-label')==='Settings');settingsButton.focus();settingsButton.click(); // interrupt before nominal duration on normal cadence
    for(let i=0;i<4;i++){const t=await frame();capture(t,'reverse-to-settings');}
    buttons[0].focus();buttons[0].click();
    // Bound the loop by elapsed time, not a fixed number of frames.
    const until=performance.now()+450;
    do{const t=await frame();capture(t,'final-home');}while(performance.now()<until);
    return {frames,baseline,focus:document.activeElement?.getAttribute('aria-label'),selected:nav.dataset.area,final:y(),indicatorSize:buttons[0].getBoundingClientRect().height};
  });
  const intervals=motion.frames.slice(1).map((f,i)=>f.t-motion.frames[i].t).filter(n=>n>=0);
  report.routes.push({...motion,frameIntervalsMs:intervals,medianIntervalMs:intervals.sort((a,b)=>a-b)[Math.floor(intervals.length/2)]});
  assert.equal(motion.selected,'home');assert.equal(motion.focus,'Home');assert.ok(Math.abs(motion.final)<=1);
  assert.ok(motion.frames.some(f=>f.position>1&&f.position<motion.indicatorSize-1),'no intermediate indicator position observed');
  assert.ok(motion.frames.some(f=>f.route==='settings'&&f.active==='Settings'),'no immediate semantic selection');
  for(const f of motion.frames)for(let i=0;i<f.geometry.length;i++)for(let j=0;j<4;j++)assert.ok(Math.abs(f.geometry[i][j]-motion.baseline[i][j])<=1,'shell geometry drift '+JSON.stringify({phase:f.phase,geometry:f.geometry[i],baseline:motion.baseline[i]}));
  sameBox(before,await box(heading),'header moved');sameBox(homeBefore,await box(home),'home control moved');sameBox(settingsBefore,await box(settings),'settings control moved');
  await screenshot(page,'route-final-home');
  // Change reduced-motion preference while navigation is active.
  await settings.focus();await page.keyboard.press('Enter');
  await page.getByRole('heading',{name:'Settings',exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  const reduced=await page.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const nav=document.querySelector('.px-activity'),style=getComputedStyle(nav,'::before');
    return {active:document.getAnimations().filter(a=>a.playState==='running'||a.pending).map(a=>a.animationName||a.transitionProperty),position:new DOMMatrixReadOnly(style.transform).m42,expected:nav.querySelector('[aria-label="Settings"]').offsetTop,focus:document.activeElement?.getAttribute('aria-label')};
  });
  assert.deepEqual(reduced.active,[]);assert.ok(Math.abs(reduced.position-reduced.expected)<=1);assert.equal(reduced.focus,'Settings');
  report.routes.push({reducedMotion:reduced});
  await screenshot(page,'route-reduced-motion');
  // Build catalog separately and use actual production primitives for interaction stress.
  const dist=join(dir,'catalog');
  await build({configFile:false,root:resolve('src/renderer/ui/catalog'),base:'./',build:{outDir:dist,emptyOutDir:true,target:'chrome140'}});
  const next=app.waitForEvent('window');
  await app.evaluate(async({BrowserWindow},file)=>{const w=new BrowserWindow({width:1024,height:760,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});await w.loadFile(file);},join(dist,'index.html'));
  page=await next;page.on('pageerror',e=>report.errors.push(String(e)));
  await page.getByRole('heading',{name:'Component Studio',exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'dark'});
  await page.setViewportSize({width:1024,height:760});await settle(page);
  const run=page.getByRole('button',{name:'Preview operation',exact:true});
  const reset=page.getByRole('button',{name:'Reset operation',exact:true});
  await run.scrollIntoViewIfNeeded();
  const idle=await box(run),neighbor=await box(reset);
  await run.focus();await page.keyboard.press('Enter');
  assert.equal(await run.getAttribute('aria-busy'),'true');
  assert.equal(await run.evaluate(e=>document.activeElement===e),true);
  sameBox(idle,await box(run),'busy control resized');sameBox(neighbor,await box(reset),'busy neighbor moved');
  await page.keyboard.press('Enter');assert.equal(await run.getAttribute('aria-busy'),'true');
  await reset.click();assert.equal(await run.getAttribute('aria-busy'),null);
  sameBox(idle,await box(run),'idle control resized');
  report.studio.push({busy:{idle,active:await box(run),neighbor}});
  const open=page.getByRole('button',{name:'Open confirmation',exact:true});
  const dialog=page.getByRole('dialog',{name:'Apply changes?'});
  for(let i=0;i<5;i++){
    await open.focus();await page.keyboard.press('Enter');
    await dialog.waitFor();
    assert.equal(await dialog.getByRole('button',{name:'Cancel',exact:true}).evaluate(e=>document.activeElement===e),true);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.equal(await open.evaluate(e=>document.activeElement===e),true);
  }
  report.studio.push({modalOpenCancel:5,focusRestored:true});
  const summary=page.getByText('Category locations',{exact:true});
  await summary.focus();await page.keyboard.press('Enter');
  assert.equal(await summary.evaluate(e=>e.parentElement.open),true);
  await page.keyboard.press('Enter');assert.equal(await summary.evaluate(e=>e.parentElement.open),false);
  await page.keyboard.press('Enter');assert.equal(await summary.evaluate(e=>e.parentElement.open),true);
  assert.equal(await summary.evaluate(e=>document.activeElement===e),true);
  report.studio.push({disclosureReversal:true});
  // Runtime preference disables the loading spinner and all nonessential animations.
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.deepEqual(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'||a.pending).map(a=>a.animationName||a.transitionProperty)),[]);
  await open.focus();await page.keyboard.press('Enter');await dialog.waitFor();
  assert.deepEqual(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'||a.pending).map(a=>a.animationName||a.transitionProperty)),[]);
  await screenshot(page,'dialog-reduced-motion');
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.equal(await open.evaluate(e=>document.activeElement===e),true);
  assert.deepEqual(report.errors,[]);
  console.log(JSON.stringify({motion:'PASS',routeFrames:motion.frames.length,medianIntervalMs:report.routes[0].medianIntervalMs,rapidReversal:true,stableShell:true,busyStable:true,modalCycles:5,reducedMotion:true}));
}finally{await writeFile(join(output,'report.json'),JSON.stringify(report,null,2));await close();await rm(dir,{recursive:true,force:true});}
