export const normalizeScale=value=>Number(value)>=.1&&Number(value)<=5?Math.round(Number(value)*100)/100:1;
export function scalePercent(value,snap=false){
  const raw=Number(value),n=Math.min(500,Math.max(10,value===''||!Number.isFinite(raw)?100:Math.round(raw)));
  const tick=Math.round(n/50)*50;
  return snap && Math.abs(n-tick)<=4 ? tick : n;
}

export function scaleSummary(rendering,l){
  if(!rendering || !Number.isFinite(rendering.framebufferScaleFactor))return '';
  return l('Requested XR render scale','请求的 XR 渲染倍率')+' '+rendering.framebufferScaleFactor+'×'+
    (rendering.scaleMethod==='iwer-canvas'?l(' · IWER preview canvas',' · IWER 模拟画布'):'');
}

export function eyeSizes(views,l){
  if(!views)return '';
  const fmt=v=>v?.join(' × ');
  if(views.left&&views.right&&fmt(views.left)===fmt(views.right))
    return fmt(views.left)+l(' px per eye',' 像素/眼');
  return Object.entries(views).map(([k,v])=>({left:l('L','左'),right:l('R','右'),none:l('View','视口')}[k]||k)+' '+fmt(v)+' px').join(' / ');
}
