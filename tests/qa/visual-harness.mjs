import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

// Diagnostic captures, never auto-approved regression baselines.
export async function inspectScreen(app,page,name,required) {
  const browserWindow=await app.browserWindow(page);
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});
  await page.evaluate(()=>document.fonts.ready.then(()=>undefined));
  await mkdir('qa-output',{recursive:true});
  for(const [width,height] of [[800,600],[1100,760]]) {
    await browserWindow.evaluate((window,size)=>window.setContentSize(...size),[width,height]);
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height});
    await page.screenshot({path:join('qa-output',name+'-'+width+'.png'),animations:'disabled',scale:'css'});
    const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(dimensions.scroll<=dimensions.viewport+1,name+' horizontal overflow at '+width+': '+JSON.stringify(dimensions));
    for(const item of required) {
      const locator=page.getByRole(item.role,{name:item.name,exact:true});
      await locator.waitFor({state:'visible'});
      assert.equal(await locator.count(),1,name+' duplicate accessible control: '+item.name);
      const box=await locator.boundingBox();
      assert.ok(box&&box.width>0&&box.height>0,name+' empty bounds: '+item.name);
      assert.ok(box.x>=-1&&box.y>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,
        name+' clipped at '+width+': '+item.name+' '+JSON.stringify(box));
    }
  }
  console.log('PASS: '+name+' objective layout/accessible names at 800x600 and 1100x760');
}
