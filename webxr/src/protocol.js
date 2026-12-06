import {normalizeScale} from './render-scale.js';
export const directions = ['right', 'up', 'left', 'down'];
export const GAP = 0.0008726646; // metres, Unity's gap width
export const logMAR = d => Math.log10(60 * 180 / Math.PI * 2 * Math.atan(GAP / (2*d)));
export const ringAngles = (fov, slot) => {
  const a = slot*Math.PI/4;
  return [Math.cos(a)*fov/2, Math.sin(a)*fov/2]; // rightward azimuth, upward elevation (degrees)
};
export function position(d, az, el) {
  const h = az*Math.PI/180, v = el*Math.PI/180;
  return [d*Math.cos(v)*Math.sin(h), d*Math.sin(v), -d*Math.cos(v)*Math.cos(h)];
}

export class Run {
  constructor({mode, eye='Both', repeats=0, device='', deviceLabel='', simulation=null, renderScale=1}, rng=Math.random, now=()=>performance.now()) {
    this.meta={mode, eye, repeats, device, deviceLabel:device?null:deviceLabel.trim().slice(0,80),
      deviceSource:simulation?'emulator-preset':device?'user-selected':deviceLabel.trim()?'user-entered':'unspecified',
      simulation, started:new Date().toISOString(), views:{}};
    if(mode==='xr')this.meta.rendering={framebufferScaleFactor:normalizeScale(renderScale),scaleMethod:'webxr-layer',framebuffer:null};
    this.rng=rng; this.now=now; this.phase='fit'; this.stage=1;
    this.lo=0; this.hi=6; this.distance=3; this.fov=5; this.rep=0; this.rounds=[]; this.rows=[];
    this.prepare();
  }
  prepare() {
    this.index=0;
    this.items=Array.from({length:8},(_,slot)=>({slot,expected:directions[Math.floor(this.rng()*4)]}));
    for(let i=7;i>0;i--){const j=Math.floor(this.rng()*(i+1));[this.items[i],this.items[j]]=[this.items[j],this.items[i]];}
  }
  confirm() {
    if(this.phase==='fit'){this.phase='guide';return;}
    if(this.phase==='guide'){this.phase='preview';return;}
    if(this.phase==='review'){this.commitCentral();return;}
    if(this.phase!=='preview')return;
    this.phase='trial'; this.onset=this.now();
    this.rounds.push({id:this.rounds.length+1,stage:this.stage,fov:this.fov,rep:this.rep,
      distance:this.distance,lo:this.lo,hi:this.hi,valid:true,correct:0,answered:0});
  }
  alternative() {
    if(this.phase==='review'){
      this.rounds.at(-1).valid=false;
      this.prepare();this.phase='preview';
    }else if(this.phase==='preview' && this.stage===2){this.finish('field-limit');}
  }
  answer(response) {
    if(this.phase!=='trial'||!directions.includes(response))return;
    const item=this.items[this.index],r=this.rounds.at(-1),correct=response===item.expected;
    const [az,el]=ringAngles(this.fov,item.slot);
    const t=this.now();
    this.rows.push({round:r.id,trial:this.index+1,stage:this.stage,fov:this.fov,repetition:this.rep,
      distance:this.distance,slot:item.slot,azimuth:az,elevation:el,position:position(this.distance,az,el),
      expected:item.expected,response,correct,latencyMs:Math.round(t-this.onset),
      ...(this.meta.rendering?{renderPixels:{framebuffer:this.meta.rendering.framebuffer,views:{...this.meta.views}}}:{})});
    this.onset=t;r.answered++;r.correct+=Number(correct);this.index++;
    if(this.index<8 && (correct || this.stage===2))return;
    if(this.stage===1){this.phase='review';return;}
    if(this.rep<this.meta.repeats)this.rep++;
    else {this.rep=0;this.fov+=10;}
    if(this.fov>175){this.finish('all-rings');return;}
    this.prepare();this.phase='preview';
  }
  commitCentral() {
    if(this.rounds.at(-1).correct===8)this.lo=this.distance;else this.hi=this.distance;
    if(this.hi-this.lo<0.01){
      this.cvva=logMAR(this.distance);this.ceiling=this.hi===6?'upper':this.lo===0?'lower':null;
      this.stage=2;this.fov=15;
    }else this.distance=(this.lo+this.hi)/2;
    this.prepare();this.phase='preview';
  }
  finish(reason){this.phase='done';this.meta.ended=new Date().toISOString();this.meta.endReason=reason;}
  data(){
    const accepted = new Set(this.rounds.filter(r=>r.valid).map(r=>r.id));
    return {schema:'ovva-webxr/1',meta:{...this.meta,views:{...this.meta.views},...(this.meta.rendering?{rendering:{...this.meta.rendering}}:{})},cvva:this.cvva??null,limit:this.ceiling??null,
      bracket:[this.lo,this.hi],rounds:this.rounds.map(r=>({...r})),
      trials:this.rows.map(r=>({...r,valid:accepted.has(r.round)}))};
  }
}

export function fieldFrom(groups){
  const rings={};
  for(const g of groups)for(const [f,cells] of Object.entries(g.rings)){
    const dest=rings[f]??=Array.from({length:8},()=>[0,0]);
    cells.forEach(([ok,n],s)=>{dest[s][0]+=ok;dest[s][1]+=n;});
  }
  return rings;
}
export function personalField(data){
  const rings={};
  for(const r of data?.trials??[]){
    if(!r.valid || r.stage!==2)continue;
    const ring=rings[r.fov]??=Array.from({length:8},()=>[0,0]);
    ring[r.slot][0]+=Number(r.correct);ring[r.slot][1]++;
  }
  return rings;
}
export function curve(field){
  return Object.entries(field).map(([fov,cells])=>{
    const [ok,n]=cells.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);return {fov:+fov,accuracy:ok/n,n};
  }).sort((a,b)=>a.fov-b.fov);
}
export const eligible=d=>!!d?.meta.ended && d.meta.mode==='xr' && !d.meta.simulation && !d.limit && Number.isFinite(d.cvva);
export function standing(data,groups,history=[]){
  if(!eligible(data))return null;
  const paper=groups.flatMap(g=>g.scores);
  if(!paper.length)return null;
  const others=new Map(history.filter(d=>eligible(d)&&d.meta.started!==data.meta.started).map(d=>[d.meta.started,d.cvva]));
  const ref=[...paper,...others.values()];
  const score=Math.round(data.cvva*1000);
  const ahead=ref.filter(v=>Math.round(v*1000)<score).length;
  const ties=ref.filter(v=>Math.round(v*1000)===score).length;
  return {rank:ahead+1,total:ref.length+1,reference:paper.length,otherLocal:others.size,ties};
}
export const paperEye=eye=>({Both:'Both',left:'L',right:'R'})[eye];
export function csvCell(v){
  let s=String(v??'');if(typeof v==='string' && /^[=+@\-\t\r]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function toCsv(data,header=true){
  const cols=['mode','eye','device','deviceLabel','deviceSource','emulator','started','round','trial','stage','fov','repetition','distance','slot','azimuth','elevation','x','y','z','expected','response','correct','latencyMs','valid','requestedRenderScale','scaleMethod','xrFramebufferPx','leftViewportPx','rightViewportPx'];
  return [...(header?[cols.join(',')]:[]),...data.trials.map(row=>{
    const [x,y,z]=row.position, pixels=row.renderPixels, r={...data.meta,...row,started:data.meta.started,emulator:data.meta.simulation?.runtime,x,y,z,
      requestedRenderScale:data.meta.rendering?.framebufferScaleFactor,scaleMethod:data.meta.rendering?.scaleMethod,
      xrFramebufferPx:pixels?.framebuffer?.join('x'),leftViewportPx:pixels?.views.left?.join('x'),rightViewportPx:pixels?.views.right?.join('x')};
    return cols.map(k=>csvCell(r[k])).join(',');
  })].join('\r\n');
}
