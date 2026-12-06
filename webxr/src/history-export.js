import {backupSchema,backupLimit} from './history.js';
import {csvCell,toCsv} from './protocol.js';
import {drawUnityCard} from './unity-card.js';

const csvBlob=parts=>new Blob(['\ufeff',...parts],{type:'text/csv;charset=utf-8'});
const tooLarge=()=>Object.assign(new Error('Split the selection into smaller groups'),{code:'SIZE'});
export function summaryCsv(runs){
  const columns=['started','ended','mode','eye','device','deviceLabel','centralLogMAR','searchLimit','peripheralCorrect','peripheralTrials'];
  return [columns.join(','),...runs.map(d=>{
    const m=d.meta,outer=d.trials.filter(t=>t.valid&&t.stage===2);
    return [m.started,m.ended,m.simulation?'simulation':m.mode,m.eye,m.device,m.deviceLabel,d.cvva,d.limit,
      outer.filter(t=>t.correct).length,outer.length].map(csvCell).join(',');
  })].join('\r\n');
}
export function rawBackup(runs){
  const parts=['{"schema":"'+backupSchema+'","runs":['];
  for(const [i,run] of runs.entries())parts.push(i?',':'',JSON.stringify(run));
  const blob=new Blob([...parts,']}'],{type:'application/json'});
  if(blob.size>backupLimit)throw tooLarge();
  return blob;
}
function trialCsv(runs){
  const parts=[];
  runs.forEach((d,i)=>parts.push(i?'\r\n':'',toCsv(d,i===0)));
  return csvBlob(parts);
}
export async function exportSelection(format,runs,l,progress){
  if(!runs.length)throw Error('No tests selected');
  if(format==='json')return rawBackup(runs);
  if(format==='summary')return csvBlob([summaryCsv(runs)]);
  if(format==='trials')return trialCsv(runs);
  if(format!=='zip')throw Error('Unknown format');
  const backup=rawBackup(runs);
  await import('../vendor/jszip/jszip-3.10.1.min.js');
  const zip=new window.JSZip(),canvas=document.createElement('canvas');
  zip.file('history.json',backup);zip.file('summary.csv',csvBlob([summaryCsv(runs)]));zip.file('trials.csv',trialCsv(runs));
  let size=backup.size;
  for(const [i,d] of runs.entries()){
    progress?.(i+1,runs.length);
    drawUnityCard(canvas,d,l);
    const png=await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(Error('PNG export failed')),'image/png'));
    size+=png.size;if(size>256*1024*1024)throw tooLarge();
    zip.file('cards/'+d.meta.started.replace(/:/g,'-')+'.png',png);
  }
  return zip.generateAsync({type:'blob',compression:'STORE'});
}
