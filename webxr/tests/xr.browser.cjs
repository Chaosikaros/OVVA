// Browser integration fixture. Uses a real WebGL context and a synthetic stereo XR runtime.
async page => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
    const probe=window.xrProbe={frames:0,masked:false,drawn:false,ended:0,mode:''};
    // Keep all expected openings to the right to drive the input sequence precisely.
    Math.random=()=>.01;
    WebGLRenderingContext.prototype.makeXRCompatible=async()=>{};
    class Runtime extends EventTarget{
      constructor(){super();this.visibilityState='visible';this.renderState={};
        this.inputSources=[{gamepad:{axes:[0,0,0,0]}}];this.active=true;}
      async requestReferenceSpace(){return {};}
      updateRenderState(config){this.renderState=config;}
      requestAnimationFrame(cb){requestAnimationFrame(t=>{
        if(!this.active)return;
        const views=['left','right'].map((eye,i)=>{
          const m=identity();m[12]=i?-.032:.032;
          return {eye,transform:{inverse:{matrix:m}},projectionMatrix:new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.0002,-1,0,0,-.002,0])};
        });
        cb(t,{getViewerPose:()=>({views})});probe.frames++;
        if(!probe.masked && this.gl){
          const gl=this.gl,pix=new Uint8Array(4);
          gl.readPixels(460,200,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);const masked=pix[0]===0;
          gl.readPixels(30,200,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix);probe.masked=masked&&pix[0]===255;
          const region=new Uint8Array(256*256*4);gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,region);
          probe.drawn=region.some((v,i)=>i%4===0&&v<210);
        }
        if(!probe.cardInBothEyes&&document.querySelector('#unityCard')&&this.gl){
          const gl=this.gl;
          probe.cardInBothEyes=[0,256].every(x=>{
            const pixels=new Uint8Array(256*256*4);gl.readPixels(x,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            let gray=0,green=0;
            for(let i=0;i<pixels.length;i+=4){
              if(pixels[i]===96&&pixels[i+1]===96&&pixels[i+2]===96)gray++;
              if(pixels[i+1]>190&&pixels[i+1]-pixels[i]>80&&pixels[i+1]-pixels[i+2]>80)green++;
            }
            return gray>750&&green>1;
          });
        }
      });}
      async end(){if(this.active){this.active=false;probe.ended++;this.dispatchEvent(new Event('end'));}}
    }
    class System extends EventTarget{
      async isSessionSupported(mode){return mode==='immersive-vr';}
      async requestSession(mode){probe.mode=mode;return probe.session=new Runtime();}
    }
    Object.defineProperty(navigator,'xr',{value:new System(),configurable:true});
    window.XRWebGLLayer=class{
      constructor(session,gl,options){
        probe.requested=options.framebufferScaleFactor;
        if(probe.requested===5)throw Error('Synthetic allocation failure');
        this.framebuffer=null;this.gl=session.gl=gl;gl.canvas.width=512;gl.canvas.height=256;
      }
      get framebufferWidth(){return 512;}get framebufferHeight(){return 256;}
      getViewport(view){return {x:view.eye==='left'?0:256,y:0,width:256,height:256};}
    };
  });
  await page.goto('http://127.0.0.1:4173/');await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.locator('#eye').selectOption('left');await page.locator('#model').selectOption('Quest2');
  await page.locator('#scaleNumber').fill('150');await page.locator('#scaleNumber').press('Tab');
  await page.getByRole('button',{name:/Enter VR/}).click();
  await page.waitForFunction(()=>xrProbe.masked&&xrProbe.drawn);
  const event=name=>page.evaluate(n=>xrProbe.session.dispatchEvent(new Event(n)),name);
  const stick=async(x,y)=>{await page.evaluate(async([x,y])=>{
    const axis=xrProbe.session.inputSources[0].gamepad.axes;
    const tick=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    axis[2]=x;axis[3]=y;await tick();axis[2]=0;axis[3]=0;await tick();
  },[x,y]);};
  await event('select');await event('select');
  for(let i=0;i<10;i++){
    await event('select');
    if(i===1){for(let j=0;j<8;j++)await stick(1,0);}
    else await stick(0,1);
    await event('select');
  }
  await event('select');for(let i=0;i<8;i++)await stick(1,0);
  await event('squeeze');
  await page.getByText('Your clarity report',{exact:true}).waitFor();
  await page.waitForFunction(()=>xrProbe.cardInBothEyes);
  const sizes=await page.locator('#detailReport').innerText();
  if(!sizes.includes('Requested XR render scale 1.5×')||!sizes.includes('Left eye 256 × 256')||!await page.evaluate(()=>xrProbe.requested===1.5))throw Error(sizes);
  const rank=await page.locator('.rankbox').innerText();
  if(!rank.includes('of 361')||!rank.includes('360 study sessions'))throw Error(rank);
  if(await page.evaluate(()=>xrProbe.ended)!==0)throw Error('Missing in-headset results');
  await event('select');
  await page.waitForFunction(()=>xrProbe.ended===1);
  await page.locator('#cond').selectOption('B');
  if((await page.locator('.rankbox').innerText())!==rank)throw Error('Incorrect condition rank');
  await page.locator('#saveState').filter({hasText:'Saved on this device'}).waitFor();
  await page.reload();await page.locator('#tab-history').click();await page.getByText('Open report',{exact:true}).click();
  if((await page.locator('.rankbox').innerText())!==rank)throw Error('Restored rank changed');
  await page.locator('#boxSection').screenshot({path:'boxplot-current.png'});
  const nLocal=await page.locator('#boxSection details p').count();if(nLocal!==1)throw Error('Local overlay missing or duplicated');
  const pending=page.waitForEvent('download');await page.locator('#json').click();
  await (await pending).saveAs('xr-report.json');
  await page.getByRole('button',{name:'Test setup'}).click();await page.getByRole('button',{name:/Enter VR/}).click();
  await page.evaluate(()=>xrProbe.session.end());
  await page.getByText(/VR session ended before completion/).waitFor();
  await page.locator('#scaleNumber').fill('500');await page.locator('#scaleNumber').press('Tab');await page.locator('#startXR').click();
  await page.getByText(/layer could not be created at the requested scale/).waitFor();
  if(errors.length)throw Error(errors.join('\n'));
  return 'Simulated stereo WebXR, rendered pixels, eye masking, stick/trigger/grip, ranked report, viewport export and interrupted session passed';
}
