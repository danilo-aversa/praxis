import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { build } from 'vite';
import { mkdtemp,mkdir,writeFile,rm,readFile,readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { auditLayout } from './layout-audit.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-studio-'));
const output='qa-output/studio';
await mkdir(output,{recursive:true});
let app;
try {
  const dist=join(dir,'catalog');
  await build({configFile:false,root:resolve('src/renderer/ui/catalog'),base:'./',build:{outDir:dist,emptyOutDir:true,target:'chrome140'}});
  // Verify separate development entry is not in the built production renderer.
  const prod=await readdir('dist/renderer',{recursive:true});
  for(const name of prod.filter(n=>n.endsWith('.html')||n.endsWith('.js'))){
    const source=await readFile(join('dist/renderer',name),'utf8');
    assert.ok(!source.includes('Component Studio'),'catalog leaked into production: '+name);
  }
  app=await electron.launch({args:['.'],env:{...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')},timeout:30000});
  await app.firstWindow();
  const next=app.waitForEvent('window');
  await app.evaluate(async({BrowserWindow},file)=>{const w=new BrowserWindow({width:1024,height:760,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});await w.loadFile(file);},join(dist,'index.html'));
  const page=await next;
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.getByRole('heading',{name:'Component Studio',exact:true}).waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  const selectTheme=page.getByRole('combobox',{name:'Theme',exact:true});
  const selectMode=page.getByRole('combobox',{name:'Color mode',exact:true});
  const profile=page.getByRole('combobox',{name:'Content profile',exact:true});
  const reports=[];
  async function capture(name,width){
    const w=await app.browserWindow(page);
    await w.evaluate((window,width)=>window.setContentSize(width,760),width);
    await page.setViewportSize({width,height:760});
    await page.waitForFunction(width=>innerWidth===width,width);
    await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
    const modal=await page.locator('dialog[open]').count()>0;
    if(!modal)await page.evaluate(()=>scrollTo(0,0));
    const report=await page.evaluate(auditLayout);
    await page.screenshot({path:join(output,name+'.png'),fullPage:!modal,animations:'disabled',scale:'css'});
    await writeFile(join(output,name+'.json'),JSON.stringify(report,null,2));
    reports.push({screen:name,...report});
  }
  for(const theme of ['Spectrum','Blueprint','Botanical','Graphite','Aurora']){
    await selectTheme.selectOption(theme);
    for(const mode of ['light','dark']){
      await selectMode.selectOption(mode);
      await page.waitForFunction(({theme,mode})=>document.documentElement.dataset.theme===theme&&document.documentElement.dataset.mode===mode,{theme,mode});
      for(const width of [640,1024,1440])await capture(theme+'-'+mode+'-'+width,width);
    }
  }
  await selectTheme.selectOption('Spectrum');
  await selectMode.selectOption('dark');
  const validate=page.getByRole('button',{name:'Validate name',exact:true});
  const input=page.getByRole('textbox',{name:'Workspace name',exact:true});
  await validate.click();
  assert.equal(await input.getAttribute('aria-invalid'),'true');
  assert.match(await input.getAttribute('aria-describedby'),/error/);
  const description=await input.evaluate(e=>document.getElementById(e.getAttribute('aria-describedby')).textContent);
  assert.equal(description,'Enter a workspace name.');
  await input.fill('Test workspace');
  assert.equal(await input.getAttribute('aria-invalid'),null);
  await validate.click();
  await page.getByText('Name accepted',{exact:true}).waitFor();
  const busy=page.getByRole('button',{name:'Saving',exact:true});
  assert.equal(await busy.getAttribute('aria-busy'),'true');
  await busy.evaluate(e=>e.click());
  assert.equal(await page.getByText('Unexpected command',{exact:true}).count(),0);
  await busy.focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByText('Unexpected command',{exact:true}).count(),0);
  const disabled=page.getByRole('button',{name:'Unavailable',exact:true});
  assert.equal(await disabled.isDisabled(),true);
  const open=page.getByRole('button',{name:'Open confirmation',exact:true});
  await open.click();
  const dialog=page.getByRole('dialog',{name:'Apply changes?'});
  await dialog.waitFor();
  const cancel=dialog.getByRole('button',{name:'Cancel',exact:true});
  assert.equal(await cancel.evaluate(e=>document.activeElement===e),true,'initial modal focus');
  await page.keyboard.press('Tab');
  assert.equal(await dialog.getByRole('button',{name:'Confirm',exact:true}).evaluate(e=>document.activeElement===e),true);
  await capture('dialog-dark-640',640);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  assert.equal(await open.evaluate(e=>document.activeElement===e),true,'focus restoration after Escape');
  await open.click();
  await dialog.getByRole('button',{name:'Confirm',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await page.getByText('Confirmed',{exact:true}).waitFor();
  assert.equal(await open.evaluate(e=>document.activeElement===e),true,'focus restoration after confirm');
  for(const p of ['long','many','empty']){
    await profile.selectOption(p);
    if(p!=='empty'){
      const summary=page.getByText('Category locations',{exact:true});
      await summary.evaluate(e=>{if(!e.parentElement.open)e.click();});
      if(p==='many')await page.getByText('Category 50',{exact:true}).waitFor();
    }
    for(const width of [640,1024])await capture('stress-'+p+'-'+width,width);
  }
  await profile.selectOption('normal');
  await page.getByRole('combobox',{name:'Text scale'}).selectOption('2');
  await capture('text-scale-200-dark-640',640);
  const saver=page.getByRole('switch',{name:'Resource saver',exact:true});
  await saver.focus();await page.keyboard.press('Space');
  assert.equal(await saver.isChecked(),true);
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.deepEqual(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'||a.pending).map(a=>a.animationName||a.transitionProperty)),[]);
  await page.keyboard.press('Space');assert.equal(await saver.isChecked(),false);
  await writeFile(join(output,'summary.json'),JSON.stringify(reports,null,2));
  assert.deepEqual(errors,[]);
  const hard=reports.reduce((n,r)=>n+r.counts.errors,0);
  const warnings=reports.reduce((n,r)=>n+r.counts.warnings,0);
  console.log(JSON.stringify({studioScreens:reports.length,errors:hard,warnings,interaction:'PASS',productionExclusion:'PASS'}));
  assert.equal(hard,0,'Studio hard findings; inspect diagnostic JSON');
}finally{if(app)await app.close();await rm(dir,{recursive:true,force:true});}
