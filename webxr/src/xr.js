import { GAP, position, ringAngles, directions } from './protocol.js';
import {cardFit} from './card-fit.js';

const vertex = `attribute vec2 a;
uniform mat4 proj, view;
uniform vec3 center, axisX, axisY;
varying vec2 uv;
void main(){ uv = vec2(a.x+.5,.5-a.y); gl_Position = proj*view*vec4(center+axisX*a.x+axisY*a.y,1.); }`;
const fragment = `precision mediump float; varying vec2 uv; uniform sampler2D sheet;
void main(){gl_FragColor=texture2D(sheet,uv);}`;

function shader(gl,type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
}
function surface(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
}
function renderer(gl){
  const p=gl.createProgram();gl.attachShader(p,shader(gl,gl.VERTEX_SHADER,vertex));
  gl.attachShader(p,shader(gl,gl.FRAGMENT_SHADER,fragment));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  const u=Object.fromEntries(['proj','view','center','axisX','axisY'].map(n=>[n,gl.getUniformLocation(p,n)]));
  function upload(texture,canvas){
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    const pot=n=>(n&(n-1))===0,mips=pot(canvas.width)&&pot(canvas.height);
    if(mips)gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  }
  const e=surface(512,512), c=e.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,512,512);c.scale(512/5,512/5);
  c.fillStyle='#000';c.fillRect(0,0,1,5);for(const y of [0,2,4])c.fillRect(0,y,5,1);
  const letter=gl.createTexture();upload(letter,e);
  const hud=surface(2048,512),ctx=hud.getContext('2d'),panel=gl.createTexture();let last='';
  function hudText(lines){
    const stamp=lines.join('\n');if(last===stamp)return;last=stamp;
    ctx.fillStyle='white';ctx.fillRect(0,0,hud.width,hud.height);
    ctx.textAlign='center';ctx.textBaseline='middle';
    const rows=lines.flatMap((line,i)=>{
      ctx.font=(i===0?'bold 74px':'52px')+' system-ui, sans-serif';
      const tokens=line.includes(' ')?line.split(/(?<= )/):Array.from(line);
      let part='';const split=[];
      for(const token of tokens){if(part && ctx.measureText(part+token).width>1940){split.push(part.trim());part='';}part+=token;}
      split.push(part.trim());return split.map(t=>({t,i}));
    });
    const step=Math.min(88,470/rows.length);
    rows.forEach(({t,i},n)=>{ctx.fillStyle=i===0?'#172b39':'#344e59';
      ctx.font=(i===0?'bold 74px':'52px')+' system-ui, sans-serif';
      ctx.fillText(t,1024,256+(n-(rows.length-1)/2)*step,1940);});upload(panel,hud);
  }
  function quad(texture,center,right,up){
    gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform3fv(u.center,center);
    gl.uniform3fv(u.axisX,right);gl.uniform3fv(u.axisY,up);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function symbol(d,fov,item){
    const [az,el]=ringAngles(fov,item.slot),h=az*Math.PI/180,v=el*Math.PI/180;
    const right=[Math.cos(h),0,Math.sin(h)],up=[-Math.sin(h)*Math.sin(v),Math.cos(v),Math.cos(h)*Math.sin(v)];
    const ang=directions.indexOf(item.expected)*Math.PI/2,s=GAP*5;
    const rotX=right.map((x,i)=>s*(x*Math.cos(ang)+up[i]*Math.sin(ang)));
    const rotY=up.map((x,i)=>s*(x*Math.cos(ang)-right[i]*Math.sin(ang)));
    quad(letter,position(d,az,el),rotX,rotY);
  }
  const fitRings=Array.from({length:18},(_,i)=>Array.from({length:8},(_,slot)=>({slot,expected:directions[(slot+i)%4]})));
  const cardTexture=gl.createTexture(),promptTexture=gl.createTexture(),promptCanvas=surface(1536,132);
  let previousCard=null,previousPrompt='';
  return (view,run,lines,card,fit)=>{
    gl.uniformMatrix4fv(u.proj,false,view.projectionMatrix);
    gl.uniformMatrix4fv(u.view,false,view.transform.inverse.matrix);
    if(card && fit){
      if(previousCard!==card){upload(cardTexture,card);previousCard=card;}
      const {x,z,width,height,cardY,promptY,promptH}=fit,text=lines.at(-1);
      if(text!==previousPrompt){
        const c=promptCanvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,1536,132);c.fillStyle='#344e59';
        c.font='58px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,768,66,1480);
        upload(promptTexture,promptCanvas);previousPrompt=text;
      }
      quad(cardTexture,[x,cardY,-z],[width,0,0],[0,height,0]);
      quad(promptTexture,[x,promptY,-z],[width,0,0],[0,promptH,0]);return;
    }
    if(lines.length){
      hudText(lines);
      const y=run.phase==='fit'?-.27:run.phase==='preview'?(run.fov<=15?-.42:0):0;
      quad(panel,[0,y,-1.4],[1.22,0,0],[0,.305,0]);
    }
    if(run.phase==='fit')fitRings.forEach((items,i)=>items.forEach(o=>symbol(.75,5+10*i,o)));
    if(run.phase==='preview')run.items.forEach(o=>symbol(run.distance,run.fov,o));
    if(run.phase==='trial')symbol(run.distance,run.fov,run.items[run.index]);
  };
}

// Request the session directly in the click handler to preserve transient user activation.
export async function enterXR(run,callbacks){
  const session=await navigator.xr.requestSession('immersive-vr');
  const canvas=surface(1,1);
  let gl,closed=false,failed=false;
  const quit=()=>session.end().catch(()=>{});
  session.addEventListener('end',()=>{
    closed=true;gl?.getExtension('WEBGL_lose_context')?.loseContext();callbacks.end(failed);
  },{once:true});
  try{
    gl=canvas.getContext('webgl',{xrCompatible:true,antialias:true,alpha:false});
    if(!gl)throw Error('WebGL');
    await gl.makeXRCompatible();
    const scale=run.meta.rendering.framebufferScaleFactor;
    let layer;
    try{layer=new XRWebGLLayer(session,gl,{antialias:true,alpha:false,framebufferScaleFactor:scale});}
    catch(error){if(scale!==1)throw Object.assign(new Error('XR layer allocation failed',{cause:error}),{code:'XR_SCALE'});throw error;}
    Object.assign(run.meta.rendering,{antialias:layer.antialias??gl.getContextAttributes()?.antialias??null,fixedFoveation:layer.fixedFoveation??null});
    session.updateRenderState({baseLayer:layer,depthNear:.001,depthFar:10});
    const space=await session.requestReferenceSpace('viewer'),draw=renderer(gl);
    const pressed=new WeakMap();let okayToInput=false;
    // Read model-independent controller descriptions. These identify input profiles only.
    const recordInputs=()=>{run.meta.inputSources=Array.from(session.inputSources,s=>({
      handedness:s.handedness??'none',targetRayMode:s.targetRayMode??null,profiles:Array.from(s.profiles??[])}));};
    recordInputs();session.addEventListener('inputsourceschange',recordInputs);
    session.addEventListener('select',()=>{if(okayToInput)callbacks.action('confirm');});
    session.addEventListener('squeeze',()=>{if(okayToInput)callbacks.action('alternative');});
    function frame(_,xrFrame){
      if(closed)return;
      try{
        if(session.visibilityState!=='visible'){okayToInput=false;session.requestAnimationFrame(frame);return;}
        if(run.meta.simulation && callbacks.scalePreview?.(canvas,scale))run.meta.rendering.scaleMethod='iwer-canvas';
        const pose=xrFrame.getViewerPose(space);
        okayToInput=!!pose;
        if(pose){
          const w=layer.framebufferWidth,h=layer.framebufferHeight,old=run.meta.rendering.framebuffer;
          let changed=false;
          if(w>0 && h>0 && (old?.[0]!==w || old?.[1]!==h)){run.meta.rendering.framebuffer=[w,h];changed=true;}
          const views=Array.from(pose.views,view=>[view,layer.getViewport(view)]);
          for(const [view,v] of views){
            const prev=run.meta.views[view.eye];
            if(v.width>0 && v.height>0 && (prev?.[0]!==v.width || prev?.[1]!==v.height)){run.meta.views[view.eye]=[v.width,v.height];changed=true;}
          }
          if(changed)callbacks.pixelsChanged?.();
          for(const src of session.inputSources){
            const axes=src.gamepad?.axes;if(!axes || axes.length<2)continue;
            const [x,y]=axes.length>=4 && Math.max(Math.abs(axes[2]),Math.abs(axes[3]))>.1?axes.slice(2,4):axes;
            const m=Math.max(Math.abs(x),Math.abs(y));
            if(m<.35)pressed.set(src,false);
            if(m>.72 && !pressed.get(src)){
              pressed.set(src,true);
              callbacks.action(Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):(y>0?'down':'up'));
            }
          }
          const lines=callbacks.lines(),card=run.phase==='done'?callbacks.card?.():null;
          const fit=card?cardFit(views.map(([v])=>v)):null;
          gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);gl.enable(gl.SCISSOR_TEST);
          for(const [view,v] of views){
            gl.viewport(v.x,v.y,v.width,v.height);gl.scissor(v.x,v.y,v.width,v.height);
            const visible=run.phase==='done'||run.meta.eye==='Both'||view.eye===run.meta.eye;
            const k=visible?1:0;gl.clearColor(k,k,k,1);gl.clear(gl.COLOR_BUFFER_BIT);
            if(visible)draw(view,run,lines,card,fit);
          }
          if(run.phase!=='done' && run.meta.eye!=='Both' && !pose.views.some(v=>v.eye===run.meta.eye))throw Error('Monocular mask unavailable');
        }
        session.requestAnimationFrame(frame);
      }catch(error){failed=true;console.error(error);quit();}
    }
    canvas.addEventListener('webglcontextlost',()=>{if(!closed){failed=true;quit();}});
    if(closed)throw Error('Session ended');
    session.requestAnimationFrame(frame);return {quit};
  }catch(error){failed=true;await quit();throw error;}
}
