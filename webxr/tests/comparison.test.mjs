import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cardFit} from '../src/card-fit.js';
import {normalizeScale,scalePercent} from '../src/render-scale.js';
import {boxModel,boxStats} from '../src/boxplot.js';
import {validExport} from '../src/history.js';
const ref=JSON.parse(readFileSync(new URL('../data/study3.json',import.meta.url))).groups;
const example=JSON.parse(readFileSync(new URL('../examples/recorded-demo/session.json',import.meta.url)));
test('range endpoints, pointer snapping and exact number entry',()=>{
  for(const [n,snap,want] of [[10,true,10],[500,true,500],[149,true,150],[146,true,150],[145,true,145],[149,false,149],[501,false,500],[1,false,10]])assert.equal(scalePercent(n,snap),want);
  for(const n of [10,49,101,127,499,500])assert.equal(normalizeScale(n/100),n/100);
});
test('boxplot matches full study and deduplicates personal observations',()=>{
  const {q1,median,q3,lo,hi}=boxStats([1,2,3,4,100]);assert.deepEqual([q1,median,q3,lo,hi],[2,3,4,1,4]);
  const d={...example,meta:{...example.meta,simulation:null}};
  const model=boxModel(ref,[example,d,d,{...d,limit:'upper'}],d);
  assert.deepEqual(model.boxes.map(b=>b.stats.v.length),[90,90,90,90]);assert.equal(model.local.length,1);assert(model.local[0].current);
});
test('old raw JSON imports keep simulation provenance and reject invalid chart values',()=>{
  assert(validExport(example));assert(!validExport({...example,cvva:Infinity}));
  assert(!validExport({...example,meta:{...example.meta,views:{left:['<svg>',23]}}}));
  assert(!validExport({...example,trials:[{...example.trials[0],slot:8}]}));
});
test('all panel and prompt corners fit both narrow, asymmetric and rotated eye views',()=>{
  const mul=(m,p)=>[0,1,2,3].map(i=>p.reduce((s,n,j)=>s+n*m[4*j+i],0));
  for(const [sx,sy,offX,offY,cant] of [[1,1,0,0,0],[3.7,4.8,.3,-.25,.05],[2,4,.05,.67,-.09],[1.6,1.8,.75,-.28,.12]]){
    const vs=[-1,1].map(i=>{
      const a=i*cant,c=Math.cos(a),s=Math.sin(a);
      return {projectionMatrix:[sx,0,0,0,0,sy,0,0,offX+i*.09,offY, -1,-1,0,0,-.02,0],transform:{inverse:{matrix:[c,0,-s,0,0,1,0,0,s,0,c,0,i*.036,.003,0,1]}}};
    });
    const f=cardFit(vs);assert(f.width>0);assert(Math.abs(f.width/f.height-16/9)<1e-8);
    assert(2*Math.atan(f.width/(2*f.z))<=40.00001*Math.PI/180);
    for(const v of vs)for(const x of [f.x-f.width/2,f.x+f.width/2])for(const y of [f.cardY+f.height/2,f.cardY-f.height/2,f.promptY+f.promptH/2,f.promptY-f.promptH/2]){
      const clip=mul(v.projectionMatrix,mul(v.transform.inverse.matrix,[x,y,-f.z,1]));
      assert(Math.abs(clip[0]/clip[3])<=.64001 && Math.abs(clip[1]/clip[3])<=.64001);
    }
  }
});
