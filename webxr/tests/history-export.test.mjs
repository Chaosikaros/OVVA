import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rawBackup,summaryCsv,exportSelection} from '../src/history-export.js';
import {unpackBackup,backupSchema} from '../src/history.js';

const example=JSON.parse(readFileSync(new URL('../examples/recorded-demo/session.json',import.meta.url)));
const second={...example,meta:{...example.meta,started:'2025-02-04T01:00:00.000Z',deviceLabel:'=1,"two"'},
  trials:example.trials.map(t=>({...t,started:'ignored trial field'}))};
test('raw backup restores both full records, accepts legacy singles and rejects mixed backups',async()=>{
  assert.deepEqual(unpackBackup(JSON.parse(await rawBackup([example,second]).text())),[example,second]);
  assert.deepEqual(unpackBackup(example),[example]);
  for(const runs of [[],[example,{}],null])assert.throws(()=>unpackBackup({schema:backupSchema,runs}));
});
test('summary counts accepted peripheral answers and escapes spreadsheet strings',()=>{
  const e={...second,trials:[{stage:1,correct:true,valid:true},{stage:2,correct:false,valid:false},
    {stage:2,correct:true,valid:true},{stage:2,correct:false,valid:true}]};
  const rows=summaryCsv([example,e]).split('\r\n');
  assert.equal(rows.length,3);assert.match(rows[2],/"'=1,""two"""/);assert.match(rows[2],/,"1","2"$/);
});
test('both CSV exports use UTF-8 BOM and one header, and every trial keeps its session id',async()=>{
  const runs=[example,second];
  for(const type of ['summary','trials']){
    const blob=await exportSelection(type,runs);
    assert.deepEqual([...new Uint8Array(await blob.slice(0,3).arrayBuffer())],[239,187,191]);
    const rows=(await blob.text()).split('\r\n');
    assert.equal(rows.length,type==='summary'?3:1+runs.reduce((n,d)=>n+d.trials.length,0));
    assert.equal(rows.filter(s=>s===rows[0]).length,1);
    if(type==='trials')assert.ok(rows.slice(1+example.trials.length).every(s=>s.includes('"'+second.meta.started+'"')&&!s.includes('ignored trial field')));
  }
  await assert.rejects(exportSelection('zip',[]));
});
