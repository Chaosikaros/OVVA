// These two stores commit together. Listing history does not load raw trial arrays.
let opening;
export function summary(d){return {meta:d.meta,cvva:d.cvva,limit:d.limit};}
function open(){
  if(!opening)opening=new Promise((ok,fail)=>{
    const req=indexedDB.open('ovva-local-sessions',1);
    req.onupgradeneeded=()=>{for(const store of ['runs','summaries'])req.result.createObjectStore(store,{keyPath:'meta.started'});};
    req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opening=null;};ok(db);};
    req.onerror=()=>fail(req.error);
  }).catch(e=>{opening=null;throw e;});return opening;
}
async function read(store,fn){
  const db=await open();return new Promise((ok,fail)=>{
    const req=fn(db.transaction(store).objectStore(store));req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error);
  });
}
export const listRuns=()=>read('summaries',s=>s.getAll());
export const loadRun=id=>read('runs',s=>s.get(id));
export async function loadRuns(ids){
  const db=await open(),store=db.transaction('runs').objectStore('runs');
  return Promise.all(ids.map(id=>new Promise((ok,fail)=>{
    const req=store.get(id);req.onerror=()=>fail(req.error);
    req.onsuccess=()=>req.result?ok(req.result):fail(new Error('A selected test is no longer available.'));
  })));
}
async function change(fn){
  const db=await open();return new Promise((ok,fail)=>{
    const tx=db.transaction(['runs','summaries'],'readwrite');
    tx.oncomplete=()=>ok();tx.onabort=()=>fail(tx.error||new Error('Storage unavailable'));
    try{fn(tx);}catch(e){tx.abort();fail(e);}
  });
}
export const saveRun=(d,insertOnly=false)=>change(tx=>{for(const [s,v] of [['runs',d],['summaries',summary(d)]])tx.objectStore(s)[insertOnly?'add':'put'](v);});
export const deleteRuns=ids=>change(tx=>{
  for(const store of ['runs','summaries'])for(const id of ids)tx.objectStore(store).delete(id);
});
// Restore both stores atomically. Existing sessions, including copies restored
// in a previous import, always keep their original data.
export async function restoreRuns(runs){
  let added=0;
  const unique=new Map(runs.map(d=>[d.meta.started,d]));
  await change(tx=>{
    const raw=tx.objectStore('runs'),summaries=tx.objectStore('summaries');
    for(const [id,d] of unique){
      const check=raw.getKey(id);
      check.onsuccess=()=>{if(check.result===undefined){raw.add(d);summaries.add(summary(d));added++;}};
    }
  });
  return {added,skipped:runs.length-added};
}

export const backupSchema='ovva-webxr-history/1';
export const backupLimit=128*1024*1024;
export function unpackBackup(data){
  const runs=data?.schema===backupSchema?data.runs:[data];
  if(!Array.isArray(runs)||!runs.length||!runs.every(validExport))throw Error('Invalid OVVA backup');
  return runs;
}

// Accept completed OVVA exports only. Validate fields used by reports and discard
// objects with unexpected shapes before they can become persistent chart input.
export function validExport(d){
  const m=d?.meta, finite=Number.isFinite, int=Number.isInteger;
  const dim=a=>Array.isArray(a)&&a.length===2&&a.every(n=>int(n)&&n>0&&n<=131072);
  const views=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.entries(o).every(([k,v])=>['left','right','none'].includes(k)&&dim(v));
  const iso=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v));
  const dir=s=>['up','right','down','left'].includes(s),r=m?.rendering;
  return !!(d?.schema==='ovva-webxr/1'&&m&&['xr','practice'].includes(m.mode)&&['Both','left','right'].includes(m.eye)
    &&['','Quest2','QuestPro','PimaxCrystal'].includes(m.device)&&(m.deviceLabel==null||(typeof m.deviceLabel==='string'&&m.deviceLabel.length<=80))
    &&int(m.repeats)&&m.repeats>=0&&m.repeats<=4&&iso(m.started)&&iso(m.ended)&&m.ended>=m.started
    &&(m.simulation==null||m.simulation.runtime==='IWER')&&views(m.views)
    &&(!r||((r.framebuffer==null||dim(r.framebuffer))&&(r.framebufferScaleFactor==null||finite(r.framebufferScaleFactor))))
    &&finite(d.cvva)&&Math.abs(d.cvva)<10&&[null,'lower','upper'].includes(d.limit)
    &&Array.isArray(d.rounds)&&d.rounds.length>0&&Array.isArray(d.trials)&&d.trials.length>0&&d.trials.length<=30000
    &&d.trials.every(t=>t&&[1,2].includes(t.stage)&&int(t.slot)&&t.slot>=0&&t.slot<8&&int(t.fov)&&t.fov>=5&&t.fov<=175
      &&typeof t.valid==='boolean'&&typeof t.correct==='boolean'&&dir(t.expected)&&dir(t.response)&&Array.isArray(t.position)&&t.position.length===3&&t.position.every(finite)
      &&(!t.renderPixels||((t.renderPixels.framebuffer==null||dim(t.renderPixels.framebuffer))&&views(t.renderPixels.views)))));
}
