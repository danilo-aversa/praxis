import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { build } from 'vite';
import { mkdtemp,mkdir,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { auditLayout } from './layout-audit.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-stress-'));
const output='qa-output/stress';
await mkdir(output,{recursive:true});
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
let app;
const reports=[],errors=[];
const close=async()=>{if(app){await app.close();app=undefined;}};
const launch=async()=>{app=await electron.launch({args:['.'],env,timeout:30000});const page=await app.firstWindow();page.on('pageerror',e=>errors.push(String(e)));await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();await page.emulateMedia({reducedMotion:'reduce'});return page;};
async function dimensions(page,width,height,zoom){
  const w=await app.browserWindow(page);
  await w.evaluate((window,{width,height,zoom})=>{window.webContents.setZoomFactor(zoom);window.setContentSize(width,height);},{width,height,zoom});
  const native=await w.evaluate(window=>({size:window.getContentSize(),zoom:window.webContents.getZoomFactor()}));
  assert.ok(Math.abs(native.zoom-zoom)<.01,'native zoom not applied');
  await page.waitForFunction(({width,height})=>Math.abs(innerWidth-width)<=2&&Math.abs(innerHeight-height)<=2,{width:width/zoom,height:height/zoom});
  return {native,css:await page.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio}))};
}
async function capture(page,name,scenario){
  const timing=Date.now();
  const report=await page.evaluate(auditLayout);
  const elapsedMs=Date.now()-timing;
  const viewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,documentWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,scrollY:scrollY}));
  assert.ok(viewport.documentWidth<=viewport.clientWidth+1,name+' horizontal overflow '+JSON.stringify(viewport));
  // Native capture avoids double application of page zoom by Playwright's CSS-scale screenshot.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const w=await app.browserWindow(page);
  const nativeImage=await w.evaluate(async window=>{const image=await window.webContents.capturePage();const bitmap=image.toBitmap();const colors=new Set();for(let i=0;i<bitmap.length;i+=4*17){colors.add(bitmap.readUInt32LE(i));if(colors.size>=32)break;}return {png:image.toPNG().toString('base64'),distinctSampleColors:colors.size};});
  const png=Buffer.from(nativeImage.png,'base64');
  const pixelWidth=png.readUInt32BE(16),pixelHeight=png.readUInt32BE(20);
  assert.ok(pixelWidth>=viewport.width-2&&pixelHeight>=viewport.height-2,name+' screenshot smaller than effective viewport');
  assert.ok(Math.abs(pixelWidth/pixelHeight-viewport.width/viewport.height)<.06,name+' screenshot aspect ratio mismatch');
  assert.ok(nativeImage.distinctSampleColors>=5,name+' blank or invalid native screenshot');
  await writeFile(join(output,name+'.png'),png);
  reports.push({screen:name,scenario,viewport,elapsedMs,capture:{pixelWidth,pixelHeight,distinctSampleColors:nativeImage.distinctSampleColors},...report});
  await writeFile(join(output,name+'.json'),JSON.stringify(reports.at(-1),null,2));
  assert.equal(report.counts.errors,0,name+' hard findings: '+JSON.stringify(report.issues));
}
const cases=[
  {id:'narrow',width:480,height:480,zoom:1},
  {id:'zoom150',width:960,height:600,zoom:1.5},
  {id:'zoom200',width:640,height:480,zoom:2},
  {id:'wide',width:1440,height:760,zoom:1}
];
async function resize(page,c){return dimensions(page,c.width,c.height,c.zoom);}
async function reachable(locator){
  await locator.waitFor({state:'visible'});
  await locator.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
  const result=await locator.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {x:r.x,y:r.y,width:r.width,height:r.height,hit:hit===e||e.contains(hit),inside:r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1};});
  assert.ok(result.hit&&result.inside,'unreachable '+JSON.stringify(result));
}
try {
  let page=await launch();
  const choose=page.getByRole('button',{name:'Choose directory',exact:true});
  const use=page.getByRole('button',{name:'Use this directory',exact:true});
  await use.waitFor();
  for(const c of cases){const d=await resize(page,c);await reachable(choose);await reachable(use);await page.evaluate(()=>scrollTo(0,0));await capture(page,'setup-'+c.id,d);}
  const data=join(dir,'data-überblick-資料','long-technical-folder-name','another-long-directory-name','projects');
  await page.evaluate(root=>window.praxis.configureStorage({root,overrides:{}}),data);
  await close();page=await launch();
  await page.getByRole('heading',{name:'Your library is empty'}).waitFor();
  for(const c of cases){const d=await resize(page,c);await capture(page,'home-'+c.id,d);}
  const settings=page.getByRole('button',{name:'Settings',exact:true});
  await settings.click();
  const theme=page.getByRole('combobox',{name:'Theme',exact:true});
  await theme.waitFor();
  for(const c of cases){
    const d=await resize(page,c);
    await reachable(theme);
    await page.evaluate(()=>scrollTo(0,0));
    await capture(page,'settings-'+c.id,d);
    const summary=page.getByText('Category locations',{exact:true});
    await summary.evaluate(e=>{if(!e.parentElement.open)e.click();});
    await page.getByText('Database',{exact:true}).waitFor();
    await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
    // The global navigation remains reachable without resetting the page scroll.
    const nav=await settings.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {visible:r.top>=0&&r.bottom<=innerHeight,hit:e===hit||e.contains(hit),scrollY:scrollY};});
    assert.ok(nav.visible&&nav.hit,'navigation disappeared at bottom '+JSON.stringify(nav));
    await capture(page,'settings-expanded-'+c.id,d);
    await summary.evaluate(e=>{if(e.parentElement.open)e.click();});
    await page.evaluate(()=>scrollTo(0,0));
  }
  // Real controls from the separate development-only entry, synthetic payloads.
  const dist=join(dir,'catalog');
  await build({configFile:false,root:resolve('src/renderer/ui/catalog'),base:'./',build:{outDir:dist,emptyOutDir:true,target:'chrome140'}});
  const next=app.waitForEvent('window');
  await app.evaluate(async({BrowserWindow},file)=>{const w=new BrowserWindow({width:1024,height:760,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});await w.loadFile(file);},join(dist,'index.html'));
  page=await next;page.on('pageerror',e=>errors.push(String(e)));
  await page.getByRole('heading',{name:'Component Studio',exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  const profile=page.getByRole('combobox',{name:'Content profile',exact:true});
  const mode=page.getByRole('combobox',{name:'Color mode',exact:true});
  await mode.selectOption('dark');
  await profile.selectOption('extreme');
  const input=page.getByRole('textbox').first();
  const validate=page.getByRole('button',{name:'Validate name',exact:true});
  await validate.click();
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  await input.focus();
  const value='Δοκιμή / 研究 / prova — '.repeat(5);
  await input.fill(value);
  assert.equal(await input.getAttribute('aria-invalid'),null);
  for(const c of [cases[3],cases[1],cases[2],cases[0]]){
    const d=await resize(page,c);
    assert.equal(await input.inputValue(),value,'field value changed on resize');
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,'focus lost on resize');
    await reachable(input);
    assert.equal(await input.evaluate(e=>document.activeElement===e),true,'focus lost while revealing field');
    await capture(page,'extreme-field-'+c.id,d);
  }
  await input.fill('');
  await validate.click();
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  assert.ok((await input.getAttribute('aria-describedby'))?.includes('error'));
  await resize(page,cases[2]);
  await page.locator('.px-field-error').evaluate(e=>e.scrollIntoView({block:'start'}));
  await capture(page,'extreme-error-zoom200',await resize(page,cases[2]));
  const summary=page.getByText('Category locations',{exact:true});
  await summary.evaluate(e=>{if(!e.parentElement.open)e.click();});
  const last=page.getByText('Category 500',{exact:true});
  await last.waitFor();
  assert.equal(await page.locator('.px-path-list > div').count(),500);
  await last.evaluate(e=>e.scrollIntoView({block:'center'}));
  const lastBounds=await last.boundingBox();assert.ok(lastBounds&&lastBounds.y>=0&&lastBounds.y+lastBounds.height<=240);
  await capture(page,'extreme-500-last-zoom200',await resize(page,cases[2]));
  await summary.evaluate(e=>{if(e.parentElement.open)e.click();});
  const open=page.getByRole('button',{name:'Open confirmation',exact:true});
  await open.evaluate(e=>e.scrollIntoView({block:'center'}));
  await open.click();
  const dialog=page.getByRole('dialog',{name:'Apply changes?'});
  await dialog.waitFor();
  const body=dialog.locator('.px-dialog-body');
  assert.ok(await body.evaluate(e=>e.scrollHeight>e.clientHeight),'long modal is not scrollable');
  await body.focus();
  assert.equal(await body.evaluate(e=>document.activeElement===e),true,'modal scroll region not focusable');
  await page.keyboard.press('End');
  await page.waitForFunction(()=>document.querySelector('dialog[open] .px-dialog-body')?.scrollTop>0,undefined,{timeout:4000});
  const cancel=dialog.getByRole('button',{name:'Cancel',exact:true});
  const confirm=dialog.getByRole('button',{name:'Confirm',exact:true});
  await reachable(cancel);await reachable(confirm);
  const title=dialog.getByRole('heading',{name:'Apply changes?',exact:true});
  const titleVisible=await title.evaluate(e=>{const r=e.getBoundingClientRect(),d=e.closest('dialog').getBoundingClientRect();return r.top>=d.top&&r.bottom<=d.bottom&&r.top>=0&&r.bottom<=innerHeight;});
  assert.ok(titleVisible,'modal title scrolled out of view');
  await capture(page,'extreme-dialog-zoom200',await resize(page,cases[2]));
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await open.evaluate(e=>document.activeElement===e),true);
  await profile.selectOption('localized');
  for(const c of [cases[2],cases[1],cases[3]]){
    const d=await resize(page,c);await page.locator('.px-catalog-case').first().evaluate(e=>e.scrollIntoView({block:'center'}));await capture(page,'localized-'+c.id,d);
  }
  await profile.selectOption('empty');
  await page.getByRole('heading',{name:'No categories'}).waitFor();
  const emptyDimensions=await resize(page,cases[2]);
  await page.getByRole('heading',{name:'No categories'}).evaluate(e=>e.scrollIntoView({block:'center'}));
  await capture(page,'empty-zoom200',emptyDimensions);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({stress:'PASS',screens:reports.length,errors:reports.reduce((n,r)=>n+r.counts.errors,0),warnings:reports.reduce((n,r)=>n+r.counts.warnings,0),nativeZoom:[1,1.5,2],rows:500,focusPreserved:true,keyboardModal:true,stickyNav:true}));
}finally{await writeFile(join(output,'summary.json'),JSON.stringify({reports,errors},null,2));await close();await rm(dir,{recursive:true,force:true});}
