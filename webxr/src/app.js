import { Run, directions, ringAngles, paperEye } from './protocol.js';
import { chooseEntry } from './platform.js';
import { preset, installSimulator } from './simulator.js';
import { enterXR } from './xr.js';
import { renderReport, preferences, save } from './report.js';
import { names } from './charts.js';
import { scalePercent, scaleSummary, eyeSizes } from './render-scale.js';

import {listRuns,loadRun,loadRuns,saveRun,deleteRuns,restoreRuns,summary,unpackBackup,backupLimit,backupSchema} from './history.js';

const $=id=>document.getElementById(id),main=$('main');
let lang='en';try{lang=localStorage.getItem('ovva-language')==='zh'?'zh':'en';}catch{}
const l=(en,zh)=>lang==='zh'?zh:en;
let entry='practice', simUnavailable=false, probe=0;
const nativeXR=navigator.xr;
let page='setup',ref=null,result=null,run=null,xr=null,launching=false,supported=false,checked=false;
let historyRows=[],storageFailed=false;
const writes=new Map(), saved=new Set(), picked=new Set();
let historyBusy='',historyFormat='zip',zipProgress='';
const newest=(a,b)=>b.meta.started.localeCompare(a.meta.started);
const storageHint=()=>l('Completed tests and raw answers are saved in this browser at this address. Clearing site data, private browsing or storage eviction can remove them. Export JSON for a backup.','完成的测试和逐题数据保存在这台设备当前浏览器的这个网址下。清理网站数据、隐私浏览或浏览器回收空间都可能导致记录丢失，建议导出 JSON 备份。');
function showSaveState(){
  const el=$('saveState');if(!el||!result)return;
  const id=result.meta.started,status=writes.get(id);
  el.textContent=status==='failed'?l('Could not save on this device. Download your raw JSON before leaving.','本机保存失败，请在离开前下载原始 JSON。'):status==='pending'?l('Saving on this device…','正在本机保存…'):saved.has(id)?l('Saved on this device · available in History.','已保存在本机，可在「历史记录」中打开。'):l('Bundled example · not added to history.','内置示例，不计入本机历史。');
  el.className=status==='failed'?'notice':'note';
}
function remember(d){
  const id=d.meta.started;writes.set(id,'pending');
  saveRun(d).then(()=>{saved.add(id);writes.delete(id);storageFailed=false;
    historyRows=[summary(d),...historyRows.filter(r=>r.meta.started!==id)].sort(newest);
    if(page==='history'||(page==='paper'&&!run))render();else showSaveState();
  }).catch(()=>{writes.set(id,'failed');storageFailed=true;showSaveState();});
}
async function removeHistory(ids){
  if(historyBusy||!ids.length)return;
  const n=ids.length;
  if(!confirm(l('Permanently delete '+n+' selected '+(n===1?'test and its':'tests and their')+' raw answers from this browser? This cannot be undone.',
    '从此浏览器永久删除选中的 '+n+' 条测试及其逐题数据？此操作无法撤销。')))return;
  historyBusy='delete';render();
  try{
    await deleteRuns(ids);
    const removed=new Set(ids);
    for(const id of ids){picked.delete(id);saved.delete(id);}
    historyRows=historyRows.filter(r=>!removed.has(r.meta.started));++historyRead;
    if(removed.has(result?.meta.started)){result=null;if(page==='result')page='history';}
    notify(l('Deleted '+n+' '+(n===1?'test.':'tests.'),'已删除 '+n+' 条测试。'));
  }catch{notify(l('Deletion failed. No tests were deleted.','删除失败，未删除任何测试。'));}
  finally{historyBusy='';if(['history','result','paper'].includes(page))render();}
}
async function exportHistory(ids,format){
  if(historyBusy||!ids.length)return;
  historyBusy='export';zipProgress='';const language=lang;render();
  try{
    const {exportSelection}=await import('./history-export.js');
    const blob=await exportSelection(format,await loadRuns(ids),(en,zh)=>language==='zh'?zh:en,(i,n)=>{
      zipProgress=i+' / '+n;if($('zipProgress'))$('zipProgress').textContent=zipProgress;
    });
    const ext=({zip:'zip',json:'json',summary:'csv',trials:'csv'})[format];
    save(blob,'OVVA-'+format+'-'+ids.length+'-'+new Date().toISOString().replaceAll(':','-')+'.'+ext);
    notify(l('Export ready.','导出文件已生成。'));
  }catch(e){
    notify(e?.code==='SIZE'?l('This export is too large. Select fewer tests and try again.','文件过大，请减少选中条数后分批导出。'):
      l('Export failed. Check that the selected tests are still saved and try again.','导出失败，请确认所选记录仍然存在后重试。'));
    await refreshHistory();
  }finally{historyBusy='';zipProgress='';if(page==='history')render();}
}
function historyView(){
  const host=$('body');
  host.innerHTML='<section class="card"><div class="fig">OVVA / '+l('This device','本机')+'</div><h2>'+l('Test history','测试历史')+'</h2><p class="note">'+storageHint()+'</p><button class="btn" id="restore">'+l('Import OVVA JSON','导入 OVVA JSON')+'</button><input type="file" id="importJSON" accept=".json,application/json" hidden><div id="bulk"></div><div class="historyList"></div></section>';
  if(storageFailed){const e=document.createElement('p');e.className='notice';e.textContent=l('Browser storage is unavailable. Keep a JSON backup.','浏览器存储不可用，请保留 JSON 备份。');host.firstChild.append(e);}
  const list=host.querySelector('.historyList'),file=$('importJSON');
  $('restore').disabled=!!historyBusy;$('restore').onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files?.[0];if(!f||historyBusy)return;historyBusy='import';render();
    try{
      let data,runs;
      try{if(f.size>backupLimit)throw Error();data=JSON.parse(await f.text());runs=unpackBackup(data);}
      catch{notify(l('Choose a completed OVVA test or history backup in JSON format (up to 128 MiB).','请选择已完成的 OVVA 测试或历史备份 JSON 文件（最大 128 MiB）。'));return;}
      const {added,skipped}=await restoreRuns(runs);storageFailed=false;
      await refreshHistory();
      notify(data.schema===backupSchema?l('Imported '+added+' tests. Skipped '+skipped+' duplicates.','已导入 '+added+' 条，跳过 '+skipped+' 条重复记录。'):
        added?l('Imported on this device.','已导入本机。'):l('This test is already in your history.','此测试已在历史记录中。'));
    }catch{notify(l('Could not save the import. No tests were added.','导入失败，未添加任何测试。'));}
    finally{historyBusy='';if(page==='history')render();}
  };
  const ids=historyRows.map(d=>d.meta.started),available=new Set(ids);
  for(const id of picked)if(!available.has(id))picked.delete(id);
  if(!ids.length){list.textContent=l('No completed tests saved here yet.','这里还没有已保存的测试。');return;}
  const bar=$('bulk');bar.className='bulkBar';
  bar.innerHTML='<div class="bulkSelect"><label class="pick"><input type="checkbox" id="pickAll">'+l('Select all','全选')+'</label><span class="note" id="selectionCount" role="status"></span></div>'+
    '<div class="bulkActions"><label for="exportFormat">'+l('Export format','导出格式')+'</label><select id="exportFormat">'+
    [['zip',l('Complete archive (.zip)','完整打包 (.zip)')],['json',l('Raw backup (.json)','原始备份 (.json)')],['summary',l('One row per test (.csv)','每场结果汇总 (.csv)')],['trials',l('One row per answer (.csv)','逐题数据 (.csv)')]].map(([k,t])=>option(k,t,historyFormat)).join('')+
    '</select><button class="btn" id="exportPicked">'+(historyBusy==='export'?l('Exporting…','正在导出…'):l('Export selected','导出选中'))+'</button><span id="zipProgress"></span><button class="btn danger" id="deletePicked">'+l('Delete selected','删除选中')+'</button></div>'+
    '<small>'+l('The ZIP includes result cards, both CSV tables and a JSON backup you can import here.','ZIP 内含结果卡、两张 CSV 表和可在这里恢复的 JSON 备份。')+'</small>';
  $('zipProgress').textContent=zipProgress;
  const all=$('pickAll'),format=$('exportFormat'),exportBtn=$('exportPicked'),deleteBtn=$('deletePicked');
  const boxes=[];
  function sync(){
    const n=picked.size;
    all.checked=n===ids.length;all.indeterminate=n>0&&n<ids.length;
    all.disabled=format.disabled=!!historyBusy;
    exportBtn.disabled=deleteBtn.disabled=!n||!!historyBusy;
    $('selectionCount').textContent=l(n+' of '+ids.length+' selected','已选 '+n+' / '+ids.length+' 条');
    for(const b of boxes){b.checked=picked.has(b.value);b.disabled=!!historyBusy;}
  }
  all.onchange=()=>{for(const id of ids)all.checked?picked.add(id):picked.delete(id);sync();};
  format.onchange=()=>{historyFormat=format.value;};
  exportBtn.onclick=()=>exportHistory(ids.filter(id=>picked.has(id)),historyFormat);
  deleteBtn.onclick=()=>removeHistory(ids.filter(id=>picked.has(id)));
  for(const d of historyRows){
    const id=d.meta.started,row=document.createElement('div');row.className='historyRow';
    const label=document.createElement('label');label.className='pick';
    const box=document.createElement('input');box.type='checkbox';box.value=id;boxes.push(box);
    box.onchange=()=>{box.checked?picked.add(id):picked.delete(id);sync();};
    const b=document.createElement('b');b.textContent=new Date(id).toLocaleString(l('en','zh-CN'))+' · '+d.cvva.toFixed(3)+' logMAR';label.append(box,b);
    const note=document.createElement('span');note.className='note';note.textContent=[d.meta.simulation?l('Simulation','模拟'):d.meta.mode==='practice'?l('Practice','练习'):l('Headset test','头显测试'),names[d.meta.device]||d.meta.deviceLabel,({Both:l('Both eyes','双眼'),left:l('Left eye','左眼'),right:l('Right eye','右眼')})[d.meta.eye]].filter(Boolean).join(' · ');
    const actions=document.createElement('div');actions.className='rowActions';
    for(const [text,fn] of [[l('Open report','打开报告'),async()=>{const r=await loadRun(id);if(!r)throw Error();result=r;preferences.eye=paperEye(r.meta.eye);if(names[r.meta.device])preferences.device=r.meta.device;setPage('result');$('body')?.scrollIntoView();}],
      [l('Delete','删除'),()=>removeHistory([id])]]){
      const btn=document.createElement('button');btn.className='btn minor';btn.textContent=text;btn.disabled=!!historyBusy;btn.onclick=()=>fn().catch(()=>notify(l('Could not access this saved test.','无法访问这条本机记录。')));actions.append(btn);
    }
    row.append(label,note,actions);list.append(row);
  }
  sync();
}
let selected={eye:'Both',device:'',deviceLabel:'',repeats:0,renderScale:1},timer,problem='';
function notify(text){$('status').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('status').textContent='',5000);}
function esc(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');}
function wire(id,fn){if($(id))$(id).onclick=fn;}
function setPage(next){if(page==='history'&&next!=='history')picked.clear();page=next;problem='';render();if(next==='history')refreshHistory();}
function titlebar(){
  document.documentElement.lang=l('en','zh-CN');document.title=l('OVVA · Visual clarity benchmark','OVVA · 视觉清晰度基准测试');
  $('repoLink').setAttribute('aria-label',l('OVVA repository on GitHub','前往 GitHub 上的 OVVA 项目仓库'));
  $('wordmark').textContent=l('Vision lab','视觉实验室');
  let demo=$('videoDemo');if(!demo){demo=document.createElement('a');demo.id='videoDemo';demo.href='./examples/recorded-demo/';document.querySelector('footer a').before(demo);}
  demo.textContent=l('Watch a full simulated session','观看完整模拟录像');
  for(const id of ['en','zh']){$(id).className=id===lang?'on':'';$(id).setAttribute('aria-pressed',String(id===lang));}
}
function diagram(){
  const E='<path d="M-3 -3h6v1.2h-4.8v1.2h4v1.2h-4v1.2H3V3h-6z" fill="#f2f3dc"/>';
  let marks='';
  for(const r of [26,52,78,104]){
    marks+='<circle r="'+r+'" fill="none" stroke="#456671" stroke-dasharray="'+(r===78?'3 4':'0')+'"/>';
    for(let i=0;i<8;i++){const a=i*Math.PI/4;
      marks+='<g transform="translate('+Math.cos(a)*r+' '+Math.sin(a)*r+') rotate('+((i+r)%4)*90+')">'+E+'</g>';}
  }
  return '<div class="diagram" aria-hidden="true"><svg viewBox="0 0 450 205" preserveAspectRatio="xMidYMid slice"><defs><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#294654" stroke-width=".7"/></pattern></defs><rect width="450" height="205" fill="url(#grid)"/><g transform="translate(261 101)"><path d="M-220 0h415M0 -120v240" stroke="#4d6d73"/>'+marks+'<circle r="4" fill="#ff795a"/><path d="M5 -4L78 -78h64" fill="none" stroke="#ed805f"/></g><text x="359" y="19" fill="#ff9a79" font-family="monospace" font-size="10">CVVA</text></svg><span class="mono">FIG. 00 &nbsp;/&nbsp; '+l('Optotype field','视标场')+'</span></div>';
}
function shell(){
  return '<section class="hero"><div><div class="eyebrow">OVVA &nbsp;/&nbsp; '+l('Research instrument','研究工具')+'</div><h1>'+l('Visual clarity<br>benchmark','虚拟现实<br>视觉清晰度测试')+'</h1><p>'+l('Measure central acuity and map how visual clarity changes across your headset’s field of view.','测量头显中的中心视敏度，并观察从视野中央到边缘的清晰度变化。')+'</p></div>'+diagram()+'</section><nav class="nav" aria-label="'+l('Workspace','工作区')+'">'+[['setup',l('Test setup','测试设置')],['paper',l('Paper reference','论文参考')],['result',l('Your results','本次结果')],['history',l('History','历史记录')]].map(([k,t])=>'<button id="tab-'+k+'" '+(page===k?'class="active" aria-current="page"':'')+' '+(k==='result'&&!result?'disabled':'')+'>'+t+'</button>').join('')+'</nav><div id="body"></div>';
}
const option=(k,s,v)=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+s+'</option>';
function setup(){
  const sim=entry==='simulation';
  const help=!window.isSecureContext?l('Open this page over trusted HTTPS or on localhost to enable WebXR.','请通过可信的 HTTPS 或 localhost 打开本页以启用 WebXR。'):
    sim?l('Use the arrow keys to answer, Space to continue and Backspace to repeat or finish. Connect a headset and reload to switch to a headset test.','用方向键作答，空格继续，退格重做或结束。连接头显后刷新本页即可重新检测。'):
    supported?l('Use a headset controller with a thumbstick or touchpad, or a connected keyboard.','可使用带摇杆或触控板的头显控制器，也可连接键盘。'):
    l('For a measured run, open this page in a WebXR headset browser or connect a PC VR headset. You can practice here.','正式测量请在头显浏览器中打开本页，或连接 PC VR 头显。当前设备可进行练习。');
  const steps=[
    [l('Adjust your headset','调整头显'),l('Move the headset until the E letters look as sharp as possible.','调整佩戴位置，直到 E 字视标尽可能清晰。')],
    [l('Find your central threshold','测量中心阈值'),l('Identify the opening of each tumbling E. You can repeat a round after an accidental input.','判断每个旋转 E 字的开口方向。若误按，可以重做该轮。')],
    [l('Measure peripheral clarity','测量周边清晰度'),l('Test successively wider rings. Stop when any of the eight letters falls outside your field of view.','逐步扩大测试环。八个视标中只要有一个超出视野，即可结束。')]];
  $('body').innerHTML='<div class="cols"><section class="card"><div class="row wraprow"><span class="fig">'+l('01 / Configuration','01 / 参数设置')+'</span><span class="badge '+(supported?'':'neutral')+'">'+(sim?l('Desktop simulation','桌面模拟'):supported?l('XR ready','XR 已就绪'):checked?l('2D practice','二维练习'):l('Checking XR…','检测 XR…'))+'</span></div><h2>'+l('Configure your test','配置测试')+'</h2><p class="sub">'+l('Choose a viewing condition before starting.','开始前请选择观看条件。')+'</p><div class="fields">'+
    '<label>'+l('Viewing eye','测试眼')+'<select id="eye">'+[['Both',l('Both eyes','双眼')],['left',l('Left eye only','仅左眼')],['right',l('Right eye only','仅右眼')]].map(([k,t])=>option(k,t,selected.eye)).join('')+'</select></label>'+
    '<label>'+l('Extra runs per outer ring','每个周边环追加轮数')+'<select id="repeats">'+[0,1,2,3,4].map(k=>option(k,k,selected.repeats)).join('')+'</select></label>'+
    '<label class="full">'+l('Headset model','头显型号')+'<select id="model">'+option('',l('Other / unspecified','其他 / 未指定'),selected.device)+Object.entries(names).map(([k,v])=>option(k,v,selected.device)).join('')+'</select></label></div><div class="choices"><button id="startXR" class="btn primary" '+(checked&&!supported?'hidden ':'')+(!supported||launching?'disabled':'')+'>'+(sim?l('Start desktop simulation','开始桌面模拟'):l('Enter VR','进入 VR'))+' ↗</button><button id="practice" class="btn'+(checked&&!supported?' primary':'')+'" '+(launching?'disabled':'')+'>'+l('2D practice','二维练习')+' →</button></div><p class="note">'+help+'</p>'+(problem?'<p class="notice" role="alert">'+esc(problem)+'</p>':'')+'</section>'+
    '<section class="card"><div class="fig">'+l('02 / Protocol','02 / 流程')+'</div><h2>'+l('How it works','测试流程')+'</h2>'+steps.map(([t,s],i)=>'<div class="step"><span class="num">0'+(i+1)+'</span><div><h3>'+t+'</h3><p class="note">'+s+'</p></div></div>').join('')+'</section></div><p class="note">'+storageHint()+'</p>';
  $('eye').onchange=e=>selected.eye=e.target.value;$('repeats').onchange=e=>selected.repeats=Number(e.target.value);
  const custom=document.createElement('label');
  custom.innerHTML=l('Other model (optional)','其他型号（选填）')+'<input maxlength="80" id="deviceName" placeholder="'+l('e.g. Quest 3','例如 Quest 3')+'">';
  $('model').closest('.fields').append(custom);
  $('deviceName').value=selected.deviceLabel;$('deviceName').oninput=e=>selected.deviceLabel=e.target.value;
  const customVisibility=()=>{custom.style.display=selected.device===''?'grid':'none';$('model').parentElement.classList.toggle('full',!!selected.device);};
  $('model').onchange=e=>{selected.device=e.target.value;customVisibility();};customVisibility();
  const scaleField=document.createElement('div');scaleField.className='scaleField full';
  const scaleTitle=l('XR render scale','XR 渲染分辨率倍率');
  scaleField.innerHTML='<label for="renderScale">'+scaleTitle+'</label><div class="scaleControls"><input id="renderScale" type="range" min="10" max="500" step="1" aria-describedby="scaleHelp"><label><input id="scaleNumber" type="number" min="10" max="500" step="1" inputmode="numeric" aria-label="'+scaleTitle+' (%)"> %</label></div><div class="scaleEnds"><span>10%</span><span>500%</span></div>';
  custom.after(scaleField);
  const slider=$('renderScale'),number=$('scaleNumber');
  slider.disabled=number.disabled=!supported||launching;
  function apply(n){selected.renderScale=n/100;slider.value=number.value=n;slider.setAttribute('aria-valuetext',n+'%');}
  apply(Math.round(selected.renderScale*100));
  let dragging=false;
  slider.onpointerdown=()=>{dragging=true;};slider.onkeydown=()=>{dragging=false;};
  slider.oninput=()=>apply(scalePercent(slider.value,dragging));
  slider.onchange=()=>{dragging=false;};
  number.oninput=()=>{if(number.value!=='' && number.validity.valid){selected.renderScale=number.valueAsNumber/100;slider.value=number.value;slider.setAttribute('aria-valuetext',number.value+'%');}};
  number.onchange=number.onblur=()=>apply(number.value===''?Math.round(selected.renderScale*100):scalePercent(number.value));
  const scaleHelp=document.createElement('small');scaleHelp.id='scaleHelp';
  scaleHelp.textContent=l('Drag near a multiple of 50% to snap, or type an exact percentage. 100% uses the recommended size. 500% requests 5× the width and height (25× the pixels). The headset may cap or reject it. Check the measured pixels in your results.',
    '拖动时靠近 50% 的倍数会吸附，也可直接输入整数。100% 为推荐尺寸。500% 请求将宽和高各放大 5 倍，像素数为 25 倍；头显可能限制或拒绝。实际分辨率见结果。');
  scaleField.append(scaleHelp);
  if(sim){
    $('model').innerHTML=option('preset',preset.preset+' · IWER','preset');$('model').disabled=true;custom.hidden=true;custom.style.display='none';
    const notice=document.createElement('p');notice.className='notice';
    notice.textContent=l('Try the two-eye Quest 3 view on your monitor. Desktop simulations do not measure headset acuity and have no rank.',
      '在显示器上体验 Quest 3 双眼画面。桌面模拟无法测量真实头显视力，结果不参与排名。');
    const example=document.createElement('a');example.href='?example=iwer#body';example.textContent=l('View the recorded simulation →','查看已跑完的模拟报告 →');notice.append(' ',example);
    $('body').prepend(notice);
  }else{
    const note=document.createElement('small');note.textContent=l('Self-reported. WebXR does not supply a headset model.','由使用者填写。WebXR 不提供头显型号。');
    $('model').after(note);
  }
  wire('practice',()=>start(false));wire('startXR',()=>start(true));
}
function strings(r){
  const phase=r.phase, isVR=r.meta.mode==='xr',sim=r.meta.simulation;
  const next=sim?l('Press Space to continue.','按空格继续。'):isVR?l('Press the trigger to continue.','按扳机继续。'):l('Select Continue or press Space.','点击继续或按空格。');
  const alt=sim?l('Press Backspace','按退格键'):isVR?l('Squeeze the grip or move the stick left','按侧握键或向左拨摇杆'):l('Use the second button or Backspace','点击第二个按钮或按退格键');
  const stage=r.stage===1?l('Central acuity','中心视敏度'):l('Peripheral clarity','周边清晰度');
  if(phase==='fit')return [sim?l('Quest 3 simulation','Quest 3 双眼模拟'):l('Adjust the fit','调整佩戴位置'),sim?l('Inspect the letters in each eye.','请查看左右眼中的 E 字视标。'):isVR?l('Adjust your headset until the letters look clear.','调整头显，直到 E 字视标清晰。'):l('Desktop practice uses enlarged E letters. No headset ranking is calculated.','桌面练习会放大 E 字，不计算头显排名。'),
    ...(isVR?[scaleSummary(r.meta.rendering,l),eyeSizes(r.meta.views,l)].filter(Boolean):[]),next];
  if(phase==='guide')return [l('Read the opening of the E','判断 E 字开口方向'),l('Preview eight letters, then identify them one at a time.','先预览八个视标，再逐个判断方向。'),sim?l('Answer with the arrow keys.','按方向键作答。'):isVR?l('Move the stick or swipe the pad toward the opening. Release to center between answers.','向开口方向拨动摇杆或滑动触控板，每次作答后回中。'):l('Use arrow keys or the four direction buttons.','使用方向键或屏幕上的四个方向按钮。'),l('One miss ends a central round. Repeat the round if you pressed the wrong control.','中心测试答错一次即结束该轮。如果误按，可以重做该轮。'),next];
  if(phase==='review')return [l('Accidental input?','刚才是否误按？'),l('Keep genuine recognition errors. Repeat only if you pressed a different direction by mistake.','请保留真实的识别错误。仅在看清方向却按错键时重做。'),next,alt+l(' to repeat this round.','可重做本轮。')];
  if(phase==='preview')return [stage+' · '+r.fov+'°',r.stage===1?l('Eight letters are ready. Answer carefully.','八个视标已就位，请仔细作答。'):l('Can you see all eight positions?','能看到全部八个位置吗？'),sim?l('Press Space to start the round.','按空格开始本轮。'):isVR?l('Trigger starts the round.','按扳机开始本轮。'):l('Select Start round or press Space.','点击开始本轮或按空格。'),...(r.stage===2?[alt+l(' to finish if a letter is outside your view.','可在视标超出视野时结束测试。')]:[])];
  if(phase==='done'){
    const peripheral=r.rows.filter(row=>row.stage===2);
    const rate=peripheral.length?Math.round(100*peripheral.filter(row=>row.correct).length/peripheral.length)+'%':'—';
    return [r.meta.simulation?l('Simulation complete','模拟完成'):l('Test complete','测试完成'),l('Central acuity','中心视敏度')+'  '+r.cvva.toFixed(3)+' logMAR',
      r.ceiling?l('The central measurement reached the search limit.','中心测量达到搜索边界。'):l('Lower logMAR means a smaller gap was resolved.','logMAR 越低，能分辨的缺口越小。'),
      l('Peripheral accuracy','周边正确率')+'  '+rate,sim?l('Press Space for graphs and downloads.','按空格查看图表并下载结果。'):l('Press the trigger for your graphs and downloads.','按扳机返回网页查看图表并下载结果。')];
  }
  return [stage+' · '+r.fov+'°',l('Which way does the E open?','E 字开口朝向哪里？')];
}
function practiceImage(r){
  if(!['fit','preview','trial'].includes(r.phase))return '';
  const draw=(slot,d,f,expected)=>{
    const [az,el]=ringAngles(f,slot);
    const extent=Math.max(27,f/2+9),x=300+az*108/extent,y=130-el*108/extent;
    const size=Math.max(6,Math.min(40,23/d));
    return '<g transform="translate('+x+' '+y+') rotate('+(-directions.indexOf(expected)*90)+') scale('+size/5+')"><path transform="translate(-2.5 -2.5)" d="M0 0h5v1H1v1h4v1H1v1h4v1H0Z"/></g>';
  };
  let shapes='';
  if(r.phase==='fit'){for(let f of [15,35,55])for(let i=0;i<8;i++)shapes+=draw(i,2,f,directions[i%4]);}
  else for(const item of r.phase==='trial'?[r.items[r.index]]:r.items)shapes+=draw(item.slot,r.distance,r.fov,item.expected);
  return '<div class="stimulus"><svg role="img" aria-label="'+l('Tumbling E target field','旋转 E 字测试场')+'" viewBox="0 0 600 260">'+shapes+'</svg></div>';
}
function action(key){
  if(!run)return;
  if(run.phase==='done'){
    if(key==='confirm'){const active=xr;xr=null;run=null;active?.quit();setPage('result');$('body')?.scrollIntoView();}
    return;
  }
  if(key==='confirm')run.confirm();
  else if(key==='alternative'||(key==='left'&&run.meta.mode==='xr'&&['preview','review'].includes(run.phase)))run.alternative();
  else run.answer(key);
  if(run.phase==='done'){
    result=run.data();remember(result);
    if(names[result.meta.device])preferences.device=result.meta.device;
    preferences.eye=paperEye(result.meta.eye);
    if(xr){page='result';render();window.scrollTo(0,0);return;}
    run=null;setPage('result');$('body')?.scrollIntoView();return;
  }
  if(page==='session')sessionView();
}
function sessionView(){
  const r=run,text=strings(r),vr=r.meta.mode==='xr';
  const stageLabel=r.phase==='fit'||r.phase==='guide'?l('Preparation','准备'):l('Stage '+r.stage+' of 2','阶段 '+r.stage+' / 2');
  const secondary=r.phase==='review'?l('Repeat round','重做本轮'):r.phase==='preview'&&r.stage===2?l('Outside view · finish','超出视野 · 结束'):null;
  main.innerHTML='<section class="card session"><div class="row wraprow"><span class="fig">'+(r.meta.simulation?l('Desktop simulation','桌面模拟'):vr?l('Immersive VR','沉浸式 VR'):l('2D practice','二维练习'))+' &nbsp;/&nbsp; '+stageLabel+'</span><button class="btn minor" id="cancel">'+l('Exit test','退出测试')+'</button></div><h2>'+text[0]+'</h2>'+
    text.slice(1).map(s=>'<p class="note">'+s+'</p>').join('')+
    (vr?'<p class="summarytext">'+(r.meta.simulation?l('The simulated left and right eye views appear on this screen.','此屏幕上显示模拟的左右眼视图。'):l('The target field is displayed inside the headset.','视标已在头显中显示。'))+'</p>':practiceImage(r))+
    (r.phase==='trial'?'<div class="pad" aria-label="'+l('Answer direction','作答方向')+'">'+[['up','↑',l('Up','上')],['left','←',l('Left','左')],['down','↓',l('Down','下')],['right','→',l('Right','右')]].map(([k,s,t])=>'<button class="btn" aria-label="'+t+'" id="ans-'+k+'">'+s+'</button>').join('')+'</div>':'<div class="choices"><button class="btn primary" id="confirm">'+(r.phase==='preview'?l('Start round','开始本轮'):r.phase==='review'?l('Accept round','保留本轮'):l('Continue','继续'))+'</button>'+(secondary?'<button class="btn" id="alt">'+secondary+'</button>':'')+'</div>')+'</section>';
  wire('confirm',()=>action('confirm'));wire('alt',()=>action('alternative'));
  directions.forEach(d=>wire('ans-'+d,()=>action(d)));
  wire('cancel',()=>{if(!window.confirm(l('Exit and discard this unfinished test?','退出并放弃本次未完成的测试？')))return;
    const active=xr;xr=null;run=null;active?.quit();setPage('setup');});
}
async function start(vr){
  if(launching||run||(vr&&!supported))return;
  const sim=vr&&entry==='simulation';
  const r=new Run({mode:vr?'xr':'practice',...selected,
    ...(sim?{device:'',deviceLabel:preset.preset,simulation:preset}:{})});run=r;
  problem='';
  if(vr){
    launching=true; setup();
    try{
      if(sim&&!window.ovvaSimulator)installSimulator(await import('../vendor/iwer/iwer-2.9.2.js'));
      const active=await enterXR(r,{action,lines:()=>r.phase==='trial'?[]:strings(r),card:()=>$('unityCard'),scalePreview:window.ovvaSimulator?.scalePreview,
        pixelsChanged:()=>{if(run===r&&page==='session'&&r.phase==='fit')sessionView();},end:failed=>{
        if(run!==r)return;
        run=null;xr=null;
        if(r.phase==='done'){setPage('result');$('body')?.scrollIntoView();return;}
        page='setup';problem=failed?l('XR rendering failed. Check the headset and restart.','XR 渲染失败。请检查头显并重新开始。'):l('The VR session ended before completion. Start a new test to measure again.','VR 会话在完成前结束。请重新开始测试。');render();
      }});
      if(run!==r){active.quit();return;}xr=active;
    }catch(error){run=null;xr=null;page='setup';
      if(sim&&error?.code!=='XR_SCALE'){
        simUnavailable=true;entry='practice';supported=false;
        problem=l('Desktop simulation could not start. Use 2D practice below, or enable WebGL and reload.','桌面模拟未能启动。可以使用下方的二维练习，或启用 WebGL 后刷新页面。');
      }else {
        problem=error?.code==='XR_SCALE'?l('The XR layer could not be created at the requested scale. Choose 100% or a lower scale and enter VR again.','当前倍率下无法创建 XR 渲染层。请选择 100% 或更低倍率，然后重新进入 VR。'):l('Could not open immersive VR. Check headset access, browser permission and your connection.','无法进入沉浸式 VR。请检查头显连接与浏览器权限。');
      }
      render();return;
    }
    finally{launching=false;if(page==='setup')render();}
  }
  page='session';render();window.scrollTo(0,0);
}
function render(){
  titlebar();if(page==='session'&&run){sessionView();return;}
  main.innerHTML=shell();
  for(const k of ['setup','paper','result','history'])wire('tab-'+k,()=>setPage(k));
  if(page==='setup')setup();
  else if(page==='history')historyView();
  else renderReport($('body'),page==='result'?result:null,ref,l,(id)=>{render();$(id)?.focus({preventScroll:true});},notify,historyRows);
  showSaveState();
}
for(const id of ['en','zh'])wire(id,()=>{lang=id;try{localStorage.setItem('ovva-language',lang);}catch{}render();});
document.addEventListener('keydown',e=>{
  if(!run||launching||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  const key={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',' ':'confirm',Backspace:'alternative'}[e.key];
  if(key){e.preventDefault();action(key);}
});
async function checkXR(){
  const ticket=++probe;
  const mode=simUnavailable?'practice':window.ovvaSimulator?'simulation':await chooseEntry({
    secure:window.isSecureContext, xr:nativeXR, webgl:!!window.WebGLRenderingContext,
    desktop:matchMedia('(any-pointer: fine) and (any-hover: hover)').matches
  });
  if(ticket!==probe||launching||run)return;
  const changed=!checked||entry!==mode;
  entry=mode;supported=mode!=='practice';checked=true;
  if(changed&&page==='setup')render();
}
let historyRead=0;
function refreshHistory(){
  const ticket=++historyRead;return listRuns().then(rows=>{
  if(ticket!==historyRead)return;
  historyRows=rows.sort(newest);saved.clear();historyRows.forEach(d=>saved.add(d.meta.started));
  if(['history','paper','result'].includes(page))render();
  }).catch(()=>{storageFailed=true;if(page==='history')render();});
}
refreshHistory();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!run){refreshHistory();checkXR();}});
render();checkXR();nativeXR?.addEventListener('devicechange',checkXR);
// Only the bundled synthetic recordings are accepted here.
const example=new URLSearchParams(location.search).get('example');
if(example==='iwer'||example==='video'){
  fetch('./examples/'+(example==='video'?'recorded-demo':'iwer-quest3')+'/session.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(d=>{
    if(d.schema!=='ovva-webxr/1' || d.meta?.simulation?.runtime!=='IWER')throw Error('Invalid example');
    if(run||page!=='setup')return;
    result=d;preferences.eye=paperEye(d.meta.eye);setPage('result');$('body')?.scrollIntoView();
  }).catch(()=>notify(l('Could not load the recorded simulation.','无法载入模拟示例。')));
}
fetch('./data/study3.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(data=>{
  // The paper encodes monocular conditions as L/R. Keep session eye names native to XRView.
  ref=data;if(page==='paper'||page==='result')render();
}).catch(()=>{ref=null;if(page==='paper'||page==='result')render();});
