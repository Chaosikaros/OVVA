// Playwright CLI run-code file. This drives IWER's virtual controller, not DOM buttons
// or hand-made XR events. The observer reads target orientations to script test answers.
async page => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1600,height:900});
  await page.goto('http://127.0.0.1:4174/');
  await page.getByRole('button',{name:'中文'}).click();
  await page.evaluate(async()=>{
    const {Run}=await import('/src/protocol.js');
    const prepare=Run.prototype.prepare;
    Run.prototype.prepare=function(){prepare.call(this);window.qaRun=this;};
  });
  await page.locator('#startXR').click();
  await page.waitForFunction(()=>window.qaRun?.meta.views.right?.[0]>0);
  await page.screenshot({path:'stereo-fit.png'});
  const control=async(key)=>{
    await page.evaluate(async key=>{
      const c=window.ovvaSimulator.device.controllers.right;
      const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      if(key==='trigger'||key==='squeeze'){
        c.updateButtonValue(key,1);await tick();c.updateButtonValue(key,0);await tick();
      }else{
        const axis={right:[1,0],up:[0,-1],left:[-1,0],down:[0,1]}[key];
        c.updateAxes('thumbstick',...axis);await tick();c.updateAxes('thumbstick',0,0);await tick();
      }
    },key);
  };
  for(let i=0;i<120;i++){
    const s=await page.evaluate(()=>{
      const r=window.qaRun;return {phase:r.phase,stage:r.stage,fov:r.fov,distance:r.distance,index:r.index,
        expected:r.items[r.index]?.expected,id:r.rounds.length};
    });
    if(s.phase==='done')break;
    if(s.phase==='preview' && s.stage===2 && s.fov===45){await control('squeeze');continue;}
    if(s.phase!=='trial'){await control('trigger');continue;}
    const correct=s.stage===1?s.distance<=1.5:s.index<({15:7,25:6,35:5}[s.fov]);
    const wrong={right:'up',up:'left',left:'down',down:'right'}[s.expected];
    await control(correct?s.expected:wrong);
  }
  await page.waitForFunction(()=>window.qaRun.phase==='done');
  await page.screenshot({path:'stereo-finish.png'});
  await control('trigger');
  await page.waitForFunction(()=>!document.querySelector('[data-webxr_runtime]'));
  if(!(await page.locator('.rankbox').innerText()).includes('模拟结果不参与排名'))throw Error('Simulator ranking was not excluded');
  await page.locator('#body > section').first().screenshot({path:'report-card.png'});
  if(!await page.locator('#unityCard').evaluate(c=>c.width===1920&&c.height===1080))throw Error('Card export size');
  const cardDownload=page.waitForEvent('download');await page.locator('#cardPng').click();await (await cardDownload).saveAs('unity-card.png');
  await page.locator('section').filter({has:page.locator('#curve')}).last().screenshot({path:'accuracy-curves.png'});
  for(const [id,ext] of [['json','json'],['csv','csv'],['png','png']]){
    const pending=page.waitForEvent('download');await page.locator('#'+id).click();
    await (await pending).saveAs('simulated-report.'+ext);
  }
  const data=await page.evaluate(()=>window.qaRun.data()), meta=data.meta;
  if(data.rounds.length!==13 || data.trials.filter(t=>t.stage===2 && t.correct).length!==18 ||
      meta.rendering.framebuffer.join()!=='1600,900' || ['left','right'].some(k=>meta.views[k].join()!=='800,900') ||
      !meta.inputSources.some(s=>s.handedness==='right'&&s.profiles.length) ||
      meta.deviceSource!=='emulator-preset' || meta.simulation?.runtime!=='IWER')throw Error(JSON.stringify(meta));
  // New session, same preset, different browser canvas. Sample the public layer API directly.
  await page.setViewportSize({width:1280,height:720});await page.goto('http://127.0.0.1:4174/');
  await page.evaluate(()=>{
    const request=navigator.xr.requestSession.bind(navigator.xr);
    navigator.xr.requestSession=async(...args)=>{
      const s=await request(...args);window.qaSession=s;
      const space=await s.requestReferenceSpace('viewer');
      function sample(_,frame){
        const layer=s.renderState.baseLayer,pose=frame.getViewerPose(space);
        if(!pose||!layer){s.requestAnimationFrame(sample);return;}
        window.qaSize={framebuffer:[layer.framebufferWidth,layer.framebufferHeight],views:Object.fromEntries(
          pose.views.map(view=>{const v=layer.getViewport(view);return [view.eye,[v.width,v.height]];}))};
      }
      s.requestAnimationFrame(sample);return s;
    };
  });
  await page.locator('#startXR').click();await page.waitForFunction(()=>window.qaSize?.views?.right);
  const smaller=await page.evaluate(()=>window.qaSize);
  if(smaller.framebuffer.join()!=='1280,720'||['left','right'].some(k=>smaller.views[k].join()!=='640,720'))throw Error(JSON.stringify(smaller));
  await page.evaluate(()=>window.qaSession.end());
  if(errors.length)throw Error(errors.join('\n'));
  return {meta,cvva:data.cvva,rounds:data.rounds.length,trials:data.trials.length,peripheral:'18/24',smaller};
}
