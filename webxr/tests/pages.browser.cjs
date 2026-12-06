// Run with playwright-cli run-code on a staged site served under /OVVA/.
async page=>{
  const base=page.url(), browser=page.context().browser();
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  const errors=[],seen=[];
  function watch(p){
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>seen.push(r.url()));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  }
  watch(page);
  await page.reload();
  await page.getByRole('button',{name:/Start desktop simulation/}).waitFor();
  check(!seen.some(u=>u.includes('/vendor/')),'Simulator downloaded before start');
  await page.evaluate(async()=>{
    const {Run}=await import(new URL('./src/protocol.js',location.href));
    const prepare=Run.prototype.prepare;
    Run.prototype.prepare=function(){prepare.call(this);window.qa=this;};
  });
  await page.locator('#startXR').click();
  await page.waitForFunction(()=>window.qa?.meta.views.right?.[0]>0);
  for(let i=0;i<200;i++){
    const key=await page.evaluate(()=>{
      const r=window.qa;
      if(r.phase==='done')return null;
      if(r.stage===2&&r.fov>15&&r.phase==='preview')return 'Backspace';
      if(r.phase!=='trial')return 'Space';
      const expected=r.items[r.index].expected,wrong={up:'left',left:'down',down:'right',right:'up'};
      const d=(r.stage===2||r.distance<=1.5)?expected:wrong[expected];
      return 'Arrow'+d[0].toUpperCase()+d.slice(1);
    });
    if(!key)break;
    await page.keyboard.press(key);
  }
  await page.waitForFunction(()=>window.qa.phase==='done');
  const meta=await page.evaluate(()=>window.qa.meta);
  check(meta.simulation.runtime==='IWER'&&meta.views.left[0]>0,'Missing simulator provenance or eye pixels');
  await page.keyboard.press('Space');
  await page.getByText('Simulation excluded from ranking.').waitFor();
  await page.locator('#tab-history').click();
  check(await page.locator('.historyRow').count()===1,'Expected saved simulation');
  await page.locator('#videoDemo').click();
  await page.locator('#chapters button').first().waitFor();
  await page.getByRole('link',{name:/Interactive report/}).click();
  await page.locator('#unityCard').waitFor();
  await page.locator('#boxSection').waitFor();

  for(const mode of ['headset','touch','blocked']){
    const ctx=await browser.newContext(mode==='touch'?{isMobile:true,hasTouch:true,viewport:{width:390,height:844}}:{});
    try{
      const p=await ctx.newPage();watch(p);
      await p.addInitScript(mode=>{
        const xr=new EventTarget();
        xr.isSessionSupported=async()=>{if(mode==='blocked')throw new DOMException('Blocked','SecurityError');return mode==='headset';};
        xr.requestSession=async()=>{window.nativeClick=navigator.userActivation.isActive;throw new Error('No physical hardware in test');};
        Object.defineProperty(navigator,'xr',{value:xr,configurable:true});
      },mode);
      const start=seen.length;
      await p.goto(base);
      if(mode==='headset'){
        const vr=p.getByRole('button',{name:/Enter VR/});
        await p.waitForFunction(()=>document.querySelector('#startXR:enabled'));
        check(await p.evaluate(()=>window.nativeClick===undefined),'Requested immersive VR on load');
        await vr.click();
        check(await p.evaluate(()=>window.nativeClick===true),'Lost headset user activation');
      }else{
        await p.locator('#practice.primary').waitFor();
        check(!await p.locator('#startXR').isVisible(),'XR action available for '+mode);
        await p.locator('#practice').click();
        await p.locator('.stimulus').waitFor();
      }
      check(!seen.slice(start).some(u=>u.includes('/vendor/')),'Loaded simulator on '+mode);
    }finally{await ctx.close();}
  }
  check(seen.every(u=>u.startsWith(base)||!u.startsWith('http')),'Requested an asset outside the project site');
  check(!errors.length,errors.join('\n'));
  return {modes:['desktop stereo','native headset entry','touch practice','blocked XR practice'],views:meta.views};
}
