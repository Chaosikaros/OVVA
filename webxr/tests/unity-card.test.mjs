import test from 'node:test';
import assert from 'node:assert/strict';
import {densityPoints,densityColor,cardResolution} from '../src/unity-card.js';
const row=(slot,correct,stage=2,valid=true)=>({fov:25,slot,correct,stage,valid});
const en=(a,b)=>a;
test('single-session Unity density uses counts, ignores central and invalidated trials, and preserves angular axes',()=>{
  const pts=densityPoints({trials:[row(0,false),row(0,false),row(0,true),row(2,false),row(4,true),row(6,false,1),row(5,false,2,false)]});
  assert.deepEqual(pts.map(({errors,ratio})=>[errors,ratio]),[[2,1],[1,.5],[0,0]]);
  assert.equal(pts[0].az,12.5);assert.equal(pts[1].el,12.5);assert.equal(pts[2].az,-12.5);
  assert.deepEqual(pts.map(p=>densityColor(p.ratio)),['rgb(255,0,0)','rgb(255,255,255)','rgb(0,255,0)']);
});
test('empty field stays blank and a perfect measured field stays green',()=>{
  assert.deepEqual(densityPoints({trials:[row(0,false,1)]}),[]);
  assert.deepEqual(densityPoints({trials:[row(0,true)]}).map(p=>p.ratio),[0]);
});
test('card shows the selected viewport, preserves asymmetric sizes and leaves unreported values blank',()=>{
  const views={left:[800,900],right:[805,900]};
  assert.equal(cardResolution({eye:'Both',views},en),'L 800×900 / R 805×900');
  assert.equal(cardResolution({eye:'right',views},en),'805×900');
  assert.equal(cardResolution({eye:'Both',views:{left:[800,900],right:[800,900]}},en),'800×900');
  assert.equal(cardResolution({eye:'Both',rendering:{framebuffer:[1600,900]}},en),'—');
});
