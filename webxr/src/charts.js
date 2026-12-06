import {curve} from './protocol.js';

export const names={PimaxCrystal:'Pimax Crystal',Quest2:'Quest 2',QuestPro:'Quest Pro'};
export const colors={PimaxCrystal:'#7860ab',Quest2:'#147783',QuestPro:'#ac6925',personal:'#c63e2c'};
const ink='#263c49',muted='#566e79',grid='#dce3e5';
function context(el,w,h){
  el.width=w*2;el.height=h*2;const c=el.getContext('2d');c.scale(2,2);
  c.fillStyle='#fff';c.fillRect(0,0,w,h);c.font='13px system-ui,sans-serif';return c;
}
function line(c,x1,y1,x2,y2,stroke=grid){
  c.strokeStyle=stroke;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
}
function dot(c,x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();}
export function drawCurve(canvas,series,l){
  const w=690,h=310,c=context(canvas,w,h),left=56,right=24,top=34,bottom=54;
  const max=Math.max(75,...series.flatMap(s=>s.points.map(p=>p.fov)));
  const X=f=>left+(w-left-right)*(f-5)/(max),Y=v=>top+(h-top-bottom)*(1-v);
  c.fillStyle=muted;c.fillText(l('Recognition accuracy','识别正确率'),left,16);
  for(let t=0;t<=100;t+=25){
    c.fillStyle=muted;c.textAlign='right';c.fillText(t+'%',left-8,Y(t/100)+5);line(c,left,Y(t/100),w-right,Y(t/100));
  }
  c.textAlign='center';
  for(let f=15;f<=max;f+=max>105?20:10){c.fillStyle=muted;c.fillText(f+'°',X(f),h-bottom+20);}
  c.fillStyle=ink;c.fillText(l('Ring field of view (diameter)','环的视场角（直径）'),(w+left)/2,h-7);
  for(const {key,points} of series){
    if(!points.length)continue;
    c.strokeStyle=colors[key];c.lineWidth=key==='personal'?3.5:2;
    c.setLineDash(key==='personal'?[7,4]:[]);
    c.beginPath();points.forEach((p,i)=>i?c.lineTo(X(p.fov),Y(p.accuracy)):c.moveTo(X(p.fov),Y(p.accuracy)));c.stroke();
    c.setLineDash([]);points.forEach(p=>dot(c,X(p.fov),Y(p.accuracy),key==='personal'?4.2:3,colors[key]));
  }
}
export function errorColor(rate){
  const stops=[[222,240,237],[115,187,170],[255,209,127],[194,68,52]];
  const t=Math.max(0,Math.min(1,rate))*3,i=Math.min(2,Math.floor(t));
  return 'rgb('+stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*(t-i))).join(',')+')';
}
export function drawField(canvas,field,maxFov,l){
  const w=350,h=280,c=context(canvas,w,h),cx=175,cy=138,R=99;
  const fovs=[];for(let f=15;f<=maxFov;f+=10)fovs.push(f);
  const radius=f=>R*f/maxFov,cellR=Math.max(2.2,Math.min(5.5, .38*R*10/maxFov));
  c.strokeStyle=grid;c.lineWidth=1;
  for(const f of fovs){
    c.beginPath();c.arc(cx,cy,radius(f),0,2*Math.PI);c.stroke();
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;line(c,cx,cy,cx+R*Math.cos(a),cy-R*Math.sin(a));
    for(const f of fovs){
      const [ok,n]=field[f]?.[i]??[0,0];
      const x=cx+radius(f)*Math.cos(a),y=cy-radius(f)*Math.sin(a);
      dot(c,x,y,cellR,n?errorColor(1-ok/n):'#fff');
      c.strokeStyle=n?'#59716b':'#cad3d7';c.lineWidth=.8;c.stroke();
    }
  }
  c.fillStyle=muted;c.textAlign='center';c.fillText(l('Up','上'),cx,22);
  c.fillText(l('Down','下'),cx,cy+R+20);
  c.fillText(l('Left','左'),cx-R-26,cy+5);c.fillText(l('Right','右'),cx+R+26,cy+5);
  c.fillText('±'+(maxFov/2)+'°',45,263);
}
export function fieldTable(series,l){
  const fs=[...new Set(series.flatMap(s=>s.points.map(p=>p.fov)))].sort((a,b)=>a-b);
  return '<table><thead><tr><th>'+l('Ring FoV','环视场角')+'</th>'+series.map(s=>'<th>'+s.label+'</th>').join('')+'</tr></thead><tbody>'+
    fs.map(f=>'<tr><td>'+f+'°</td>'+series.map(s=>{const p=s.points.find(p=>p.fov===f);
      return '<td>'+(p?(100*p.accuracy).toFixed(1)+'% · n='+p.n:'—')+'</td>';}).join('')+'</tr>').join('')+'</tbody></table>';
}
export function pointsFor(field){return curve(field);}

