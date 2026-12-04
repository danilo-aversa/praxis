import assert from 'node:assert/strict';
import { readdir,readFile,mkdir,chmod,stat,writeFile } from 'node:fs/promises';
import { createReadStream,existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join,resolve,basename } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
const directory=resolve(process.argv[2]??'qa-package');
const manifest=await readFile(join(directory,'SHA256SUMS.txt'),'utf8');
const suffix=process.platform==='win32'?'-setup-x64.exe':'.AppImage';
const candidates=(await readdir(directory)).filter(x=>x.endsWith(suffix));
assert.equal(candidates.length,1,'expected exactly one matching installer/AppImage');
const name=candidates[0],file=join(directory,name);
const expected=manifest.split(/\r?\n/).map(s=>s.match(/^([a-f0-9]{64})\s+(.+)$/i)).find(m=>m?.[2]===name)?.[1];
assert.ok(expected,'package checksum missing');
const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);
assert.equal(hash.digest('hex'),expected.toLowerCase(),'package checksum mismatch');
const env={...process.env};
let installedRoot;
if(process.platform==='win32'){
  const target=join(process.env.RUNNER_TEMP??tmpdir(),'Praxis-QA-Install-'+process.pid);
  // NSIS /D must be the last argument; use the actual custom installation path.
  execFileSync(file,['/S','/D='+target],{stdio:'inherit',timeout:120000});
  installedRoot=target;
  env.PRAXIS_QA_EXECUTABLE=join(target,'Praxis.exe');
  assert.ok((await stat(env.PRAXIS_QA_EXECUTABLE)).isFile());
}else{
  await chmod(file,0o755);env.PRAXIS_QA_EXECUTABLE=file;env.APPIMAGE_EXTRACT_AND_RUN='1';
}
await mkdir('qa-output/package',{recursive:true});
await writeFile('qa-output/package/receipt.json',JSON.stringify({artifact:name,sha256:expected,sourceRun:process.env.QA_PACKAGE_RUN_ID??null,sourceSha:process.env.QA_PACKAGE_SHA??null,launchPath:env.PRAXIS_QA_EXECUTABLE,platform:process.platform},null,2));
execFileSync(process.execPath,['tests/qa/desktop-acceptance.mjs'],{env,stdio:'inherit',timeout:180000});
execFileSync(process.execPath,['tests/ui/run-storage-flows.mjs'],{env,stdio:'inherit',timeout:240000});
execFileSync(process.execPath,['tests/qa/performance.mjs'],{env,stdio:'inherit',timeout:600000});
for(const script of ['learning-service-acceptance','learning-ui-acceptance','learning-performance','content-service-acceptance','content-ui-acceptance','content-performance','progression-service-acceptance','progression-ui-acceptance','progression-performance','explorer-service-acceptance','explorer-ui-acceptance','explorer-performance']){
  execFileSync(process.execPath,['tests/qa/'+script+'.mjs'],{env,stdio:'inherit',timeout:600000});
}
if(installedRoot){
  const prepare='scripts/prepare-uninstall-test.mjs',verify='scripts/verify-uninstall-test.mjs';
  assert.ok(existsSync(prepare)&&existsSync(verify),'required uninstall preservation fixtures missing');
  {
    const uninstallEnv={...env,PRAXIS_EXECUTABLE:env.PRAXIS_QA_EXECUTABLE};
    execFileSync(process.execPath,[prepare],{env:uninstallEnv,stdio:'inherit',timeout:120000});
    const uninstallers=(await readdir(installedRoot)).filter(n=>/^Uninstall.*\.exe$/i.test(n));
    assert.equal(uninstallers.length,1);
    // NSIS can spawn a temporary uninstaller child and exit its original process.
    // PowerShell Start-Process -Wait waits for the process tree, not just the launcher.
    execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
      "$p=Start-Process -FilePath $env:QA_UNINSTALLER -ArgumentList '/S' -Wait -PassThru; if($p.ExitCode -ne 0){throw ('NSIS uninstall exit '+$p.ExitCode)}"],
      {env:{...env,QA_UNINSTALLER:join(installedRoot,uninstallers[0])},stdio:'inherit',timeout:120000});
    assert.ok(!existsSync(env.PRAXIS_QA_EXECUTABLE),'installed executable still present');
    execFileSync(process.execPath,[verify],{env:uninstallEnv,stdio:'inherit',timeout:120000});
  }
}
console.log('PRAXIS_QA_PACKAGE_PASS '+name);
