import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Run,directions,ringAngles,position,logMAR,personalField,curve,standing,fieldFrom,toCsv} from '../src/protocol.js';
const ref=JSON.parse(readFileSync(new URL('../data/study3.json',import.meta.url))).groups;
const answer=(r,correct=true)=>{const d=r.items[r.index].expected;r.answer(directions[(directions.indexOf(d)+(correct?0:1))%4]);};
function central(repeats=0,eye='Both',mode='xr',fn=d=>d<=1.5){
  const r=new Run({mode,eye,repeats});r.confirm();r.confirm();
  while(r.stage===1){r.confirm();if(fn(r.distance)){while(r.phase==='trial')answer(r);}else answer(r,false);r.confirm();}
  return r;
}
test('clip angles, position, 3-m gap and optotype orientation convention',()=>{
  assert.deepEqual(ringAngles(15,0),[7.5,0]);assert.equal(ringAngles(15,2)[1],7.5);
  assert(position(1,10,0)[0]>0);assert(position(1,0,10)[1]>0);assert.equal(position(1,0,0)[2],-1);
  assert(Math.abs(logMAR(3))<1e-6);
});
test('render scale is scoped to XR and exports preserve pixels observed at each answer',()=>{
  assert.equal(new Run({mode:'practice',renderScale:2}).meta.rendering,undefined);
  for(const value of [undefined,-1,0,5.01,'bad'])assert.equal(new Run({mode:'xr',renderScale:value}).meta.rendering.framebufferScaleFactor,1);
  const r=new Run({mode:'xr',renderScale:1.5});r.confirm();r.confirm();r.confirm();
  r.meta.rendering.framebuffer=[1200,600];r.meta.views={left:[600,600],right:[600,600]};answer(r);
  r.meta.rendering.framebuffer=[1400,700];r.meta.views.left=[700,700];r.meta.views.right=[700,700];answer(r);
  const d=r.data();assert.deepEqual(d.trials[0].renderPixels.views.left,[600,600]);assert.equal(d.meta.rendering.framebufferScaleFactor,1.5);
  const csv=toCsv(d).split('\r\n');assert.match(csv[1],/"1.5","webxr-layer","1200x600","600x600","600x600"/);
  assert.match(csv[2],/"1.5","webxr-layer","1400x700","700x700","700x700"/);
});
test('central round stops on first error and retry discards it without moving bracket',()=>{
  const r=new Run({mode:'xr'});r.confirm();r.confirm();r.confirm();answer(r,false);
  assert.equal(r.phase,'review');assert.equal(r.index,1);r.alternative();
  assert.deepEqual([r.lo,r.hi,r.distance],[0,6,3]);assert.equal(r.data().trials[0].valid,false);
  assert.equal(new Set(r.items.map(o=>o.slot)).size,8);
});
test('bisection stops at ten rounds and holds last tested distance into the outer stage',()=>{
  const r=central();assert.equal(r.rounds.length,10);assert(r.hi-r.lo<.01);assert.equal(r.cvva,logMAR(r.distance));
  assert.equal(r.distance,r.rounds.at(-1).distance);assert.equal(r.fov,15);assert.equal(r.ceiling,null);
});
test('outer repeats, error rates, exports, untested rings and finishing',()=>{
  const r=central(1);for(let rep=0;rep<2;rep++){r.confirm();for(let i=0;i<8;i++)answer(r,i<4);}
  assert.equal(r.fov,25);r.alternative();const d=r.data();assert.equal(d.meta.endReason,'field-limit');
  assert.deepEqual(curve(personalField(d)),[{fov:15,accuracy:.5,n:16}]);
  assert.equal(toCsv(d).split('\r\n').length,d.trials.length+1);
  assert.deepEqual(Object.keys(personalField(d)),['15']);
});
test('full schedule ends after the 175° ring',()=>{
  const r=central();while(r.phase!=='done'){r.confirm();for(let i=0;i<8;i++)answer(r);}
  assert.equal(r.meta.endReason,'all-rings');assert.equal(r.rounds.at(-1).fov,175);
});
test('no peripheral data, desktop results and search boundaries',()=>{
  const r=central(0,'Both','practice');r.alternative();assert.deepEqual(curve(personalField(r.data())),[]);assert.equal(standing(r.data(),ref),null);
  for(const yes of [false,true]){const s=central(0,'Both','xr',()=>yes);s.alternative();assert.equal(s.ceiling,yes?'upper':'lower');assert.equal(standing(s.data(),ref),null);}
});
test('overall ranking pools all study conditions and deduplicates eligible local sessions',()=>{
  for(const eye of ['Both','left','right']){
    const r=central(0,eye);r.alternative();const data=r.data(),groups=ref;
    assert.equal(standing(data,groups).total,361);
    const other={...data,meta:{...data.meta,started:'earlier'},cvva:-2};
    assert.equal(standing(data,groups,[data,other,other,{...other,limit:'lower'}]).total,362);
    const key={Both:'Both',left:'L',right:'R'}[eye];data.cvva=.5;
    assert.deepEqual(standing(data,[{eye:key,scores:[.4,.49989,.50011,.55]}]),{rank:2,total:5,reference:4,otherLocal:0,ties:2});
  }
});
test('simulator preset provenance survives exports and excludes ranking',()=>{
  const sim={runtime:'IWER',version:'2.9.2',preset:'Meta Quest 3'};
  const run=new Run({mode:'xr',simulation:sim,deviceLabel:sim.preset});
  assert.equal(run.meta.deviceSource,'emulator-preset');
  const r=central();r.alternative();const data=r.data();
  data.meta={...data.meta,deviceSource:run.meta.deviceSource,simulation:sim};
  assert.equal(standing(data,ref),null);assert.match(toCsv(data),/"emulator-preset","IWER"/);
  assert.equal(new Run({mode:'xr',device:'Quest2'}).meta.deviceSource,'user-selected');
  assert.equal(new Run({mode:'xr',deviceLabel:'Custom'}).meta.deviceSource,'user-entered');
  assert.equal(new Run({mode:'xr'}).meta.deviceSource,'unspecified');
});
test('source bundle reconciles with paper at 15° and contains 360 anonymous sessions',()=>{
  assert.equal(ref.length,36);assert.equal(ref.flatMap(g=>g.scores).length,360);
  for(const [dev,p] of Object.entries({PimaxCrystal:.7364583333333334,Quest2:.9072916666666667,QuestPro:.8645833333333334})){
    const pts=curve(fieldFrom(ref.filter(g=>g.device===dev)));assert(Math.abs(pts[0].accuracy-p)<1e-12);
    assert.equal(pts[0].n,960);
  }
});
