// Fit one shared 16:9 panel and its prompt into the central 64% of *each* eye.
// Homogeneous clip planes include off-axis projections, IPD and canted eye views.
export function cardFit(views){
  const z=1.65,margin=.64,ratio=9/16,gap=.035,prompt=.085,total=ratio+gap+prompt;
  const planes=[];
  for(const view of views){
    const p=view.projectionMatrix,v=view.transform.inverse.matrix;
    const row=r=>[0,1,2,3].map(i=>p[r]*v[4*i]+p[r+4]*v[4*i+1]+p[r+8]*v[4*i+2]+p[r+12]*v[4*i+3]);
    const w=row(3);
    for(const r of [0,1])for(const sign of [-1,1]){
      const a=row(r).map((n,i)=>margin*w[i]+sign*n);
      planes.push([a[0],a[1],a[3]-z*a[2]]);
    }
  }
  // Intersect the allowed rectangle-center half planes for a candidate width.
  function center(width){
    let poly=[[-z,-z],[z,-z],[z,z],[-z,z]],origin=true;
    for(const [a,b,k] of planes){
      const c=k-(Math.abs(a)+total*Math.abs(b))*width/2;
      origin&&=c>=0;const out=[];
      for(let i=0;i<poly.length;i++){
        const s=poly[i],e=poly[(i+1)%poly.length],ds=a*s[0]+b*s[1]+c,de=a*e[0]+b*e[1]+c;
        if(ds>=0)out.push(s);
        if((ds>=0)!==(de>=0)){const t=ds/(ds-de);out.push([s[0]+(e[0]-s[0])*t,s[1]+(e[1]-s[1])*t]);}
      }
      poly=out;if(!poly.length)return null;
    }
    return origin?[0,0]:[0,1].map(i=>poly.reduce((a,v)=>a+v[i],0)/poly.length);
  }
  let hi=2*z*Math.tan(20*Math.PI/180),width=hi,xy=center(width);
  if(!xy){
    let lo=0;xy=center(0);if(!xy)return null;
    for(let i=0;i<15;i++){const mid=(lo+hi)/2,point=center(mid);if(point){lo=mid;xy=point;}else hi=mid;}width=lo;
  }
  const [x,y]=xy;
  return {x,z,width,height:width*ratio,cardY:y+(gap+prompt)*width/2,promptY:y-(ratio+gap)*width/2,promptH:width*prompt};
}
