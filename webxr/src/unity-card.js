// Port of the single-recording path in OVVADatasetBatchProcessing and
// OVVAHeatMapGenerator. Layout reference: attachments/ReadMe/media/image3.png.
import {personalField,ringAngles} from './protocol.js';
import {names} from './charts.js';

export function densityPoints(data){
  const points=[];
  for(const [fov,cells] of Object.entries(personalField(data)))cells.forEach(([ok,n],slot)=>{
    if(n){const [az,el]=ringAngles(+fov,slot);points.push({az,el,errors:n-ok});}
  });
  const peak=Math.max(0,...points.map(p=>p.errors));
  return points.map(p=>({...p,ratio:peak?p.errors/peak:0}));
}
export function densityColor(t){
  const v=Math.round(255*(t<=.5?2*t:2*(1-t)));
  return t<=.5?'rgb('+v+',255,'+v+')':'rgb(255,'+v+','+v+')';
}
export function cardResolution(meta,l){
  const v=meta.views||{},fmt=a=>a.join('×');
  if(meta.eye==='left'||meta.eye==='right')return v[meta.eye]?fmt(v[meta.eye]):'—';
  if(v.left&&v.right && fmt(v.left)!==fmt(v.right))return l('L ','左 ')+fmt(v.left)+' / '+l('R ','右 ')+fmt(v.right);
  return v.left||v.right||v.none?fmt(v.left||v.right||v.none):'—';
}
export function drawUnityCard(canvas,data,l){
  canvas.width=1920;canvas.height=1080;
  const c=canvas.getContext('2d');c.scale(2.4,2.4);
  c.fillStyle='#606060';c.fillRect(0,0,800,450);
  const text=(s,x,y,size,width,align='center',face='')=>{
    c.fillStyle='white';c.font=(face?face+' ':'')+size+'px Arial, "Microsoft YaHei", sans-serif';
    c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,width);
  };
  text(l('OVVA: Omnidirectional','OVVA：全向虚拟视敏度'),236,35,32,405,'center','italic bold');
  text(l('Virtual Visual Acuity','Omnidirectional Virtual Visual Acuity'),236,72,l(32,18),405,'center','italic bold');
  text(l('CVVA: Central VVA in LogMAR','CVVA：中心虚拟视敏度（logMAR）'),228,136,25,403);
  const lo=53,hi=405,cy=227;
  text(l('Superior vision','优于正常视力'),145,190,17,146);text('<0',145,210,16,100);
  text(l('Vision loss','视力下降'),334,191,17,135);text('>0',334,211,16,92);
  c.strokeStyle='#fff';c.lineWidth=1.8;c.setLineDash([5,3]);c.beginPath();c.moveTo(lo,cy);c.lineTo(hi,cy);c.stroke();c.setLineDash([]);
  for(const [x,sign] of [[lo,1],[hi,-1]]){c.beginPath();c.moveTo(x+sign*10,cy-5);c.lineTo(x,cy);c.lineTo(x+sign*10,cy+5);c.stroke();}
  const cv=data.cvva;
  if(Number.isFinite(cv)){c.fillStyle='rgba(69,145,159,.82)';c.beginPath();c.arc(lo+(hi-lo)*(1+Math.max(-1,Math.min(1,cv)))/2,cy,10.2,0,Math.PI*2);c.fill();}
  text('-1.0',lo+7,246,25,55);text('0',(lo+hi)/2,246,25,52);text('1.0',hi-7,246,25,55);
  text(l('Normal vision','正常视力'),229,266,17,138);text('=0',229,285,16,100);
  const m=data.meta,eye=({Both:l('Both','双眼'),left:l('L','左眼'),right:l('R','右眼')})[m.eye]||'—';
  const device=names[m.device]||m.deviceLabel||l('Unspecified','未指定');
  const info=[l('LogMAR: ','LogMAR：')+(Number.isFinite(cv)?cv.toFixed(4):'—'),
    l('HMD: ','头显：')+device,l('RenderResolution: ','每眼渲染分辨率：')+cardResolution(m,l),
    l('Eye: ','测试眼：')+eye,l('Stage2 Repetition: ','阶段 2 追加轮数：')+m.repeats];
  info.forEach((s,i)=>text(s,46,316+i*22.5,21.5,382,'left'));
  const badge=m.simulation?l('SIMULATION','模拟测试'):m.mode==='practice'?l('DESKTOP PRACTICE','桌面练习'):'';
  const warn=[badge,data.limit?l('SEARCH LIMIT','达到搜索边界'):''].filter(Boolean).join('  ·  ');
  if(warn){c.font='bold 12px Arial, "Microsoft YaHei", sans-serif';const w=c.measureText(warn).width+18;
    c.fillStyle='#334a4e';c.fillRect(46,422,w,20);text(warn,55,432,12,w-12,'left','bold');}
  const x=504,y=95,side=291,cx=x+side/2;
  text(l('Degradation of CVVA','中心视敏度衰减'),cx,16,25,side);
  text(l('None <------------> High','无  ←────────→  高'),cx,47,24,side);
  const grad=c.createLinearGradient(x,0,x+side,0);grad.addColorStop(0,'#0f0');grad.addColorStop(.5,'#fff');grad.addColorStop(1,'#f00');
  c.fillStyle=grad;c.fillRect(x,64,side,25);c.fillStyle='#000';c.fillRect(x,y,side,side);
  const pts=densityPoints(data);
  c.save();c.beginPath();c.rect(x,y,side,side);c.clip();
  for(const p of pts){c.fillStyle=densityColor(p.ratio);c.beginPath();c.arc(x+side*(p.az+90)/180,y+side*(90-p.el)/180,side*2/180,0,Math.PI*2);c.fill();}
  c.restore();
  if(!pts.length)text(l('No peripheral samples','未采集周边样本'),cx,y+side/2,17,side-16);
  c.save();c.translate(460,y+side/2);c.rotate(-Math.PI/2);text(l('Vertical FoV','垂直视场角'),0,0,25,side);text('-90 <----------------> 90',0,28,23,side);c.restore();
  text(l('Horizontal FoV','水平视场角'),cx,406,25,side);text('-90 <----------------> 90',cx,435,24,side);
  canvas.setAttribute('aria-label',[l('OVVA result card','OVVA 结果卡'),warn,...info].filter(Boolean).join(' · '));
  return canvas;
}
