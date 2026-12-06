import {eligible} from './protocol.js';

export function boxStats(values){
  const v=values.filter(Number.isFinite).sort((a,b)=>a-b);if(!v.length)return null;
  const q=p=>{const i=(v.length-1)*p,j=Math.floor(i);return v[j]+(v[Math.min(j+1,v.length-1)]-v[j])*(i-j);};
  const q1=q(.25),median=q(.5),q3=q(.75),iqr=q3-q1;
  return {v,q1,median,q3,lo:v.find(n=>n>=q1-1.5*iqr),hi:v.findLast(n=>n<=q3+1.5*iqr)};
}
export function boxModel(groups,history,current){
  const boxes=['A','B','C','D'].map(key=>({key,stats:boxStats(groups.filter(g=>g.condition===key).flatMap(g=>g.scores))}));
  const local=new Map(history.filter(eligible).map(d=>[d.meta.started,d.cvva]));
  if(eligible(current))local.set(current.meta.started,current.cvva);
  return {boxes,local:[...local].map(([id,v])=>({id,v,current:id===current?.meta.started}))};
}
// Separate personal lane avoids assigning an arbitrary WebXR scale to a study condition.
export function drawBoxes(canvas,model,l){
  const W=Math.max(288,Math.min(800,Math.round(canvas.getBoundingClientRect().width)||720)),H=W<450?280:325;
  canvas.width=W*2;canvas.height=H*2;const c=canvas.getContext('2d');c.scale(2,2);c.fillStyle='#fff';c.fillRect(0,0,W,H);
  const left=44,right=W-10,top=28,bottom=H-39,step=(right-left)/5,X=i=>left+step*(i+.5);
  const vals=model.boxes.flatMap(b=>b.stats?.v||[]).concat(model.local.map(p=>p.v));
  let min=0,max=.1;for(const v of vals){min=Math.min(min,v);max=Math.max(max,v);}
  const raw=(max-min)/5,unit=10**Math.floor(Math.log10(raw)),tick=[1,2,5,10].find(n=>n*unit>=raw-1e-10)*unit;
  min=min===0?0:Math.floor((min-.018)/tick)*tick;max=Math.ceil((max+.018)/tick)*tick;
  const Y=v=>bottom-(v-min)*(bottom-top)/(max-min),bw=Math.min(38,step*.45);
  function line(x,y,x2,y2,color,width=1){c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();}
  function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  c.font='13px system-ui, sans-serif';c.fillStyle='#344e59';c.fillText(W<380?'logMAR ↓':l('Central logMAR  ↓ lower is better','中心 logMAR  ↓ 越低越好'),left,16);
  const here=model.local.find(p=>p.current);
  if(here){c.textAlign='right';c.fillStyle='#a93b2c';c.fillText('◆ '+here.v.toFixed(3)+' logMAR',right,16);}
  c.fillStyle='#fff5ed';c.fillRect(left+step*4,top,step,bottom-top);
  for(let i=0;i<=Math.round((max-min)/tick);i++){const v=min+i*tick,y=Y(v);
    line(left,y,right,y,'#dae2e1');c.textAlign='right';c.fillStyle='#51646a';c.fillText((Math.abs(v)<.00001?0:v).toFixed(tick<.1?2:1),left-5,y+4);}
  const color=['#2d5875','#ad7220','#427369','#765c86'];
  model.boxes.forEach(({stats:s,key},i)=>{
    const x=X(i);if(!s)return;
    let seed=9137+i;
    s.v.forEach(v=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;dot(x+(seed/4294967296-.5)*.78*step,Y(v),1.7,'#788f9b78');});
    line(x,Y(s.lo),x,Y(s.hi),color[i],1.5);
    for(const v of [s.lo,s.hi])line(x-bw*.32,Y(v),x+bw*.32,Y(v),color[i],1.5);
    const h=Math.max(1,Y(s.q1)-Y(s.q3));c.fillStyle='#ffffffca';c.fillRect(x-bw/2,Y(s.q3),bw,h);c.strokeStyle=color[i];c.lineWidth=2;c.strokeRect(x-bw/2,Y(s.q3),bw,h);
    line(x-bw/2,Y(s.median),x+bw/2,Y(s.median),color[i],2.5);
    c.fillStyle='#263c49';c.textAlign='center';c.fillText(key,x,bottom+16);c.font='11px system-ui';c.fillText('n='+s.v.length,x,bottom+32);c.font='13px system-ui';
  });
  const mine=X(4);
  for(const p of model.local.filter(p=>!p.current)){
    const seed=[...p.id].reduce((h,ch)=>(h*31+ch.charCodeAt(0))>>>0,7);
    dot(mine+((seed%101)/100-.5)*step*.57,Y(p.v),3.3,'#086b72');
  }
  if(here){
    const y=Y(here.v);c.setLineDash([5,4]);line(left,y,right,y,'#b13c2d',1.4);c.setLineDash([]);
    c.beginPath();c.moveTo(mine,y-6);c.lineTo(mine+6,y);c.lineTo(mine,y+6);c.lineTo(mine-6,y);c.closePath();c.fillStyle='#bb3e28';c.fill();c.strokeStyle='white';c.lineWidth=1.2;c.stroke();
  }
  c.textAlign='center';c.fillStyle='#263c49';c.fillText(l('Yours','本机'),mine,bottom+16);c.font='11px system-ui';c.fillText('n='+model.local.length,mine,bottom+32);
}
