// Enter a new IWER session at every scale, leaving the browser at 1600 × 900.
async page=>{
  const result=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:800,height:500});
  for(const [scale,adapter] of [[.5,false],[1.5,false],[.1,true],[.5,true],[1,true],[1.27,true],[2,true],[5,true]]){
    await page.goto('http://127.0.0.1:4174/');await page.locator('#en').click();
    await page.evaluate(async adapter=>{
      if(!adapter)window.ovvaSimulator.scalePreview=undefined;
      const Layer=window.XRWebGLLayer;
      window.XRWebGLLayer=class extends Layer{constructor(s,g,opts){super(s,g,opts);window.submittedScale=opts.framebufferScaleFactor;}};
      const {Run}=await import('/src/protocol.js'),prepare=Run.prototype.prepare;
      Run.prototype.prepare=function(){prepare.call(this);window.scaleRun=this;};
    },adapter);
    await page.locator('#scaleNumber').fill(String(Math.round(scale*100)));await page.locator('#scaleNumber').press('Tab');
    await page.locator('#zh').click();
    if(await page.locator('#renderScale').inputValue()!==String(Math.round(scale*100)))throw Error('Lost selection after language change');
    await page.locator('#startXR').click();await page.waitForFunction(()=>window.scaleRun?.meta.views.right?.[0]>0);
    const actual=await page.evaluate(()=>{
      const m=window.scaleRun.meta,rect=window.ovvaSimulator.device.appCanvas.getBoundingClientRect();
      return {submitted:window.submittedScale,method:m.rendering.scaleMethod,framebuffer:m.rendering.framebuffer,left:m.views.left,right:m.views.right,css:[rect.width,rect.height]};
    });
    const f=adapter?scale:1;
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    if(actual.submitted!==scale||!same(actual.css,[800,500])||!same(actual.framebuffer,[800*f,Math.round(500*f)])||
      !same(actual.left,[400*f,Math.round(500*f)])||!same(actual.right,actual.left)||actual.method!==(adapter?'iwer-canvas':'webxr-layer'))throw Error(JSON.stringify({scale,adapter,actual}));
    result.push({scale,adapter,...actual});
    await page.evaluate(()=>window.ovvaSimulator.device.activeSession.end());
  }
  if(errors.length)throw Error(errors.join('\n'));
  return result;
}
