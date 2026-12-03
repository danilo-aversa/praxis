import assert from 'node:assert/strict';
import { launchDesktop } from '../qa/desktop-session.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp,mkdir,writeFile,readFile,rm,stat,readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir,networkInterfaces } from 'node:os';
import { readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { auditLayout } from './layout-audit.mjs';
const dir=await mkdtemp(join(tmpdir(),'praxis-flows-'));
const output=process.env.PRAXIS_QA_FLOW_OUTPUT??'qa-output/flows';
if(process.env.PRAXIS_QA_NET_PARENT){
  const namespace=readlinkSync('/proc/self/ns/net');
  assert.notEqual(namespace,process.env.PRAXIS_QA_NET_PARENT,'network namespace is not isolated');
  assert.ok(Object.values(networkInterfaces()).flat().every(i=>i.internal),'non-loopback network interface present');
  console.log('PRAXIS_OS_OFFLINE_NAMESPACE '+namespace);
}
await mkdir(output,{recursive:true});
const env={...process.env,PRAXIS_BOOTSTRAP_DIR:join(dir,'bootstrap')};
let app,page;
const results=[],captures=[],errors=[];
const close=async()=>{if(app){await app.close();app=undefined;}};
const launch=async()=>{app=await launchDesktop(env);page=await app.firstWindow();await page.context().setOffline(true);page.on('pageerror',e=>errors.push(String(e)));await page.getByRole('heading',{name:'Praxis',exact:true}).waitFor();await page.emulateMedia({reducedMotion:'reduce'});return page;};
const button=name=>page.getByRole('button',{name,exact:true});
const heading=name=>page.getByRole('heading',{name,exact:true});
const disclosure=async name=>{const e=page.getByText(name,{exact:true});await e.evaluate(node=>{if(!node.parentElement.open)node.click();});};
const status=()=>page.evaluate(()=>window.praxis.getStorage());
const check=async(name,fn)=>{await fn();results.push(name);console.log('FLOW PASS '+name);};
const picker=async value=>{await app.evaluate(({dialog},value)=>{dialog.showOpenDialog=async()=>({canceled:value===null,filePaths:value===null?[]:[value]});},value);};
const waitEnabled=async name=>page.waitForFunction(name=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===name&&!b.disabled&&!b.hasAttribute('aria-busy')),name);
async function capture(name){
  const modal=await page.locator('dialog[open]').count()>0;
  if(!modal)await page.evaluate(()=>scrollTo(0,0));
  const report=await page.evaluate(auditLayout);
  await page.screenshot({path:join(output,name+'.png'),fullPage:!modal,animations:'disabled',scale:'css'});
  await writeFile(join(output,name+'.json'),JSON.stringify(report,null,2));
  captures.push({screen:name,...report});
  assert.equal(report.counts.errors,0,name+': '+JSON.stringify(report.issues));
}
const root=join(dir,'selected-root'),override=join(dir,'library-parent'),destination=join(dir,'relocated');
let original;
try{
  await launch();
  await check('recommended default requires no directory picker',async()=>{await heading('Recommended location').waitFor();const initial=await status();assert.equal(initial.configured,false);assert.equal(initial.root,initial.defaultRoot);assert.equal(await button('Use this directory').isEnabled(),true);await capture('setup-default');});
  await check('native picker cancel retains the selected draft',async()=>{await picker(root);await button('Choose directory').click();await heading('Selected location').waitFor();await page.getByText(root,{exact:true}).waitFor();await picker(null);await button('Choose directory').click();await waitEnabled('Choose directory');await page.getByText(root,{exact:true}).waitFor();assert.equal((await status()).configured,false);});
  await check('invalid destination is rejected without configuring storage',async()=>{const bad=join(dir,'not-a-directory');await writeFile(bad,'fixture');await picker(bad);await button('Choose directory').click();await page.getByText(bad,{exact:true}).waitFor();await button('Use this directory').click();await page.getByRole('alert').waitFor();assert.equal((await status()).configured,false);assert.equal(await readFile(bad,'utf8'),'fixture');await picker(root);await button('Choose directory').click();await page.getByText(root,{exact:true}).waitFor();});
  await check('optional category override and confirmed setup persist after restart',async()=>{await disclosure('Custom category locations');await page.getByRole('combobox',{name:'Storage category',exact:true}).selectOption('library');await picker(override);await button('Choose override directory').click();await page.locator('.px-path-list').getByText(override,{exact:true}).waitFor();await capture('setup-override');await button('Use this directory').click();await page.getByText('Storage saved. Close and reopen Praxis to use the selected location.',{exact:true}).waitFor();const s=await status();assert.equal(s.root,root);assert.equal(s.overrides.library,override);assert.equal(s.restartRequired,true);await close();await launch();await heading('Your library is empty').waitFor();original=await status();assert.equal(original.paths.library,join(override,'Praxis-library'));assert.equal(original.restartRequired,false);});
  await check('settings accessible in one navigation action and inspection is real',async()=>{await button('Settings').click();await heading('Settings').waitFor();await button('Inspect storage').click();await page.getByText('Measured storage',{exact:true}).waitFor();const inspection=await page.evaluate(()=>window.praxis.inspectStorage());assert.equal(inspection.categories.find(c=>c.category==='database').path,original.paths.database);await disclosure('Category locations');await page.getByText(original.paths.library,{exact:true}).waitFor();await capture('settings-inspected');});
  await check('appearance changes survive restart and local fonts load',async()=>{
    const theme=page.getByRole('combobox',{name:'Theme',exact:true}),mode=page.getByRole('combobox',{name:'Color mode',exact:true}),scale=page.getByRole('combobox',{name:'Text scale',exact:true}),saver=page.getByRole('switch',{name:'Resource saver',exact:true});
    await theme.selectOption('Aurora');await mode.selectOption('dark');await scale.selectOption('1.5');await saver.focus();await page.keyboard.press('Space');
    await page.waitForFunction(async()=>{const p=await window.praxis.getAppearance();return p.theme==='Aurora'&&p.mode==='dark'&&p.textScale===1.5&&p.resourceSaver===true;});
    await page.waitForFunction(()=>document.documentElement.dataset.resourceSaver==='true'&&getComputedStyle(document.documentElement).getPropertyValue('--text-scale').trim()==='1.5');
    await page.emulateMedia({reducedMotion:'no-preference'});
    assert.deepEqual(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running'||a.pending).map(a=>a.animationName||a.transitionProperty)),[]);
    const faces=await page.evaluate(async()=>{const cases=[['IBM Plex Sans','Praxis'],['Space Grotesk','Praxis'],['JetBrains Mono','Praxis'],['Noto Sans JP','日本語資料']];return Promise.all(cases.map(async([family,text])=>({family,loaded:(await document.fonts.load('400 15px "'+family+'"',text)).some(f=>f.status==='loaded')})));});
    assert.ok(faces.every(f=>f.loaded),JSON.stringify(faces));
    await capture('appearance-scaled');
    await close();await launch();await heading('Your library is empty').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'Aurora');
    await button('Settings').click();await heading('Settings').waitFor();
    assert.equal(await page.getByRole('combobox',{name:'Text scale'}).inputValue(),'1.5');
    assert.equal(await page.getByRole('switch',{name:'Resource saver'}).isChecked(),true);
    await page.getByRole('combobox',{name:'Theme',exact:true}).selectOption('Spectrum');
    await page.getByRole('combobox',{name:'Color mode',exact:true}).selectOption('system');
    await page.getByRole('combobox',{name:'Text scale'}).selectOption('1');
    await page.getByRole('switch',{name:'Resource saver'}).focus();await page.keyboard.press('Space');
    await page.waitForFunction(async()=>{const p=await window.praxis.getAppearance();return p.theme==='Spectrum'&&p.mode==='system'&&p.textScale===1&&!p.resourceSaver;});
    await page.emulateMedia({reducedMotion:'reduce'});await button('Inspect storage').click();await page.getByText('Measured storage',{exact:true}).waitFor();
  });
  await check('empty cleanup preview has no destructive confirmation',async()=>{await button('Preview cleanup').click();await page.getByText('No eligible files to clean.',{exact:true}).waitFor();assert.equal(await page.getByRole('dialog',{name:'Clean eligible files?'}).count(),0);});
  const eligible=randomUUID(),protectedId=randomUUID(),owned=join(original.paths.cache,'praxis-managed'),unknown=join(original.paths.cache,'unknown.txt');
  await mkdir(owned,{recursive:true});await writeFile(join(owned,eligible),'delete me');await writeFile(join(owned,protectedId),'preserve me');await writeFile(unknown,'unknown');
  const db=new DatabaseSync(join(original.paths.database,'praxis.sqlite'));
  try{const insert=db.prepare('INSERT INTO artifacts(id,category,created,active,pinned,referenced) VALUES(?,?,?,?,?,?)');insert.run(eligible,'cache',Date.now(),0,0,0);insert.run(protectedId,'cache',Date.now(),0,1,0);}finally{db.close();}
  await check('retention changes are persisted by real service',async()=>{await disclosure('Retention policies');await page.getByRole('combobox',{name:'Disposable category'}).selectOption('cache');await page.getByRole('spinbutton',{name:'Maximum age (days)'}).fill('0');await page.getByRole('spinbutton',{name:'Maximum size (MiB)'}).fill('0');await button('Save retention').click();await page.getByText('Retention saved.',{exact:true}).waitFor();const current=await page.evaluate(()=>window.praxis.inspectStorage());assert.deepEqual(current.categories.find(c=>c.category==='cache').policy,{maxAgeMs:0,maxBytes:0});await capture('retention');});
  await check('cleanup preview cancel leaves eligible and protected files intact',async()=>{await button('Preview cleanup').click();const modal=page.getByRole('dialog',{name:'Clean eligible files?'});await modal.waitFor();await capture('cleanup-preview');await modal.getByRole('button',{name:'Cancel',exact:true}).click();await modal.waitFor({state:'hidden'});assert.equal(await readFile(join(owned,eligible),'utf8'),'delete me');assert.equal(await readFile(join(owned,protectedId),'utf8'),'preserve me');});
  await check('confirmed cleanup shows actual receipt and preserves protected/unknown files',async()=>{await button('Preview cleanup').click();const modal=page.getByRole('dialog',{name:'Clean eligible files?'});await modal.getByRole('button',{name:'Clean files',exact:true}).click();await page.getByText(/Cleanup completed\. 1 file removed/).waitFor();await assert.rejects(stat(join(owned,eligible)),e=>e.code==='ENOENT');assert.equal(await readFile(join(owned,protectedId),'utf8'),'preserve me');assert.equal(await readFile(unknown,'utf8'),'unknown');await capture('cleanup-result');});
  await check('database backup returns an actual valid SQLite file',async()=>{await button('Back up database').click();await page.getByText('Database backup created.',{exact:true}).waitFor();const copies=(await readdir(original.paths.backups)).filter(n=>n.endsWith('.sqlite'));assert.equal(copies.length,1);const copy=new DatabaseSync(join(original.paths.backups,copies[0]),{readOnly:true});try{assert.equal(copy.prepare('PRAGMA quick_check').get().quick_check,'ok');}finally{copy.close();}await capture('backup-result');});
  await writeFile(join(original.paths.library,'preserve.txt'),'durable fixture');
  const schedule=async()=>{await button('Change data location').click();await picker(destination);await button('Choose directory').click();await page.locator('.px-storage-editor').getByText(destination,{exact:true}).waitFor();await button('Schedule relocation').click();const modal=page.getByRole('dialog',{name:'Schedule relocation?'});await modal.waitFor();await capture('relocation-confirm-'+captures.length);await modal.getByRole('button',{name:'Schedule',exact:true}).click();await heading('Relocation scheduled').waitFor();assert.equal((await status()).pendingRelocation.root,destination);};
  await check('scheduled relocation can be canceled without changing active location',async()=>{await schedule();await button('Cancel relocation').click();await heading('Settings').waitFor();const s=await status();assert.equal(s.root,root);assert.equal(s.pendingRelocation,undefined);assert.equal(s.restartRequired,false);});
  await check('relocation applies on restart and original data is retained',async()=>{await schedule();await capture('relocation-pending');await close();await launch();await page.getByText('Relocation verified. Close and reopen Praxis to use the new session location.',{exact:true}).waitFor();assert.equal((await status()).restartRequired,true);await capture('relocation-verified');await close();await launch();await heading('Your library is empty').waitFor();const s=await status();assert.equal(s.root,destination);assert.equal(s.overrides.library,override);assert.equal(s.pendingRelocation,undefined);assert.equal(await readFile(join(s.paths.library,'preserve.txt'),'utf8'),'durable fixture');assert.equal(await readFile(join(original.paths.cache,'unknown.txt'),'utf8'),'unknown');assert.equal(await readFile(join(s.paths.cache,'unknown.txt'),'utf8'),'unknown');});
  await check('missing configured database shows recovery, not setup or empty library',async()=>{const s=await status();await close();await rm(join(s.paths.database,'praxis.sqlite'));await launch();await heading('Storage unavailable').waitFor();assert.equal(await heading('Your library is empty').count(),0);assert.equal(await heading('Choose your data directory').count(),0);assert.equal((await status()).root,destination);await page.getByRole('alert').waitFor();await capture('recovery');});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({flows:'PASS',scenarios:results.length,captures:captures.length,errors:captures.reduce((n,r)=>n+r.counts.errors,0),warnings:captures.reduce((n,r)=>n+r.counts.warnings,0),picker:'isolated test seam',packaged:!!process.env.PRAXIS_QA_EXECUTABLE,rendererOffline:true}));
}finally{await writeFile(join(output,'summary.json'),JSON.stringify({results,captures,errors},null,2));await close();await rm(dir,{recursive:true,force:true});}
