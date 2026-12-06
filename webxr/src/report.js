import {boxModel,drawBoxes} from './boxplot.js';
import { fieldFrom, personalField, standing, toCsv, curve } from './protocol.js';
import { names, colors, drawField, drawCurve, fieldTable } from './charts.js';
import { drawUnityCard } from './unity-card.js';
import {scaleSummary} from './render-scale.js';

export const preferences={device:'QuestPro',condition:'all',eye:'all',explain:true,heat:true,lines:true,boxes:true};
const $=id=>document.getElementById(id);
const pct=v=>(v*100).toFixed(1)+'%';
const eyeLabel=(eye,l)=>({Both:l('Both eyes','双眼'),left:l('Left eye','左眼'),right:l('Right eye','右眼')})[eye];
const opt=(key,label,current)=>'<option value="'+key+'" '+(key===current?'selected':'')+'>'+label+'</option>';
const metric=(val,label)=>'<div class="metric"><b>'+val+'</b><span>'+label+'</span></div>';
const check=(id,label)=>'<label><input type="checkbox" id="'+id+'" '+(preferences[id]?'checked':'')+'>'+label+'</label>';

export function save(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function snapshot(title,subtitle,blocks,filename){
  const W=1440,M=65,probe=document.createElement('canvas').getContext('2d');
  const ops=[];let y=58;
  function textLine(s,size,color='#213c47',weight=400){
    const font=weight+' '+size+'px system-ui, sans-serif';probe.font=font;let line='';
    function flush(){const text=line.trim(),top=y;ops.push(c=>{c.textBaseline='top';c.fillStyle=color;c.font=font;c.fillText(text,M,top);});y+=size*1.55;line='';}
    for(const token of (s.match(/[\u3000-\u9fff]|[^\s\u3000-\u9fff]+\s*|\s+/gu)??[])){
      if(line && probe.measureText(line+token).width>W-2*M)flush();line+=token;
    }
    if(line)flush();
  }
  textLine('OVVA   /   WEBXR',24,'#aa4636',700);textLine(title,46,'#122b38',700);textLine(subtitle,23);y+=12;
  for(const block of blocks){
    if(typeof block==='string'){textLine(block,23);y+=7;continue;}
    const imgs=block.filter(Boolean);if(!imgs.length)continue;
    const width=Math.min((W-2*M)/imgs.length,imgs.length===1&&!['curve','boxesChart'].includes(imgs[0].id)?600:W);
    const height=width*imgs[0].height/imgs[0].width,top=y-10;
    imgs.forEach((el,i)=>ops.push(c=>c.drawImage(el,M+i*width,top,width,height)));
    y+=height+23;
  }
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=Math.ceil(y+30);
  const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,canvas.height);
  for(const op of ops)op(c);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{if(!blob){reject(Error('PNG'));return;}save(blob,filename);resolve();},'image/png'));
}
let chartObserver=null;
export function renderReport(host,data,ref,l,onChange,notify,history=[]){
  chartObserver?.disconnect();
  const p=preferences, mine=personalField(data), ownCurve=curve(mine);
  const deviceTitle=names[data?.meta.device]||data?.meta.deviceLabel||l('Unspecified headset','未指定头显');
  const safeDevice=deviceTitle.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const viewport=Object.entries(data?.meta.views??{}).map(([k,v])=>eyeLabel(k,l)+' '+v.join(' × ')).join(' / ');
  const fb=data?.meta.rendering?.framebuffer;
  const sizes=[fb?l('XR framebuffer','XR 帧缓冲区')+' '+fb.join(' × '):'',viewport?l('Eye viewports','每眼视口')+' · '+viewport:''].filter(Boolean).join('  |  ');
  const renderLine=[scaleSummary(data?.meta.rendering,l),sizes?sizes+' px':''].filter(Boolean).join('  |  ');
  const noRef=l('Study data could not be loaded. Reload to retry. Your result and exports are still available.','论文数据加载失败，可刷新重试。本次结果和下载仍可使用。');
  const grp=(ref?.groups??[]).filter(g=>p.condition==='all'||g.condition===p.condition);
  const selected=grp.filter(g=>g.device===p.device),forChart=grp.filter(g=>p.eye==='all'||g.eye===p.eye);
  const paper=fieldFrom(forChart.filter(g=>g.device===p.device)),rank=standing(data,ref?.groups??[],history);
  const counts=ownCurve.reduce((a,row)=>a+row.n,0),perf=ownCurve.reduce((a,row)=>a+row.n*row.accuracy,0);

  const reference=names[p.device],allRes=l('All resolutions','全部分辨率'),allEye=l('All eye conditions','全部用眼条件');
  const conditionName=p.condition==='all'?allRes:p.condition,eyeName=({all:allEye,Both:eyeLabel('Both',l),L:eyeLabel('left',l),R:eyeLabel('right',l)})[p.eye];
  const simulation=!!data?.meta.simulation, labelMe=simulation?l('Simulated session','模拟测试'):l('Your session','本次测试'),practice=data?.meta.mode==='practice';
  const modeLabel=simulation?l('WebXR simulation · IWER','WebXR 模拟 · IWER'):practice?l('Desktop practice · enlarged targets','桌面练习 · 放大视标'):l('Immersive VR','沉浸式 VR');
  const lines=Object.keys(names).map(key=>({key,label:names[key],points:curve(fieldFrom(forChart.filter(g=>g.device===key)))})).filter(s=>s.points.length);
  if(data)lines.push({key:'personal',label:labelMe,points:ownCurve});
  const limitText=data?.limit?l('The 0–6 m search reached a boundary. Interpret central acuity as range-limited.','二分搜索触及 0–6 米边界，中心视敏度受测量范围限制。'):'';
  const metricText=data?[
    l('Central acuity','中心视敏度')+' '+data.cvva.toFixed(3)+' logMAR',
    l('Peripheral accuracy','周边正确率')+' '+(counts?pct(perf/counts):'—'),
    l('Widest completed ring','最宽已测环')+' '+(counts?ownCurve.at(-1).fov+'°':'—')]:[];
  const interpretation=data?[
    l('A lower central logMAR means you resolved a smaller gap in the E.','中心 logMAR 越低，表示你能分辨的 E 字缺口越小。'),
    counts?l('At your central threshold size, you identified '+perf+' of '+counts+' peripheral letters. The curve shows where accuracy changes as the ring widens.','在中心阈值对应的字号下，你正确识别了 '+counts+' 个周边视标中的 '+perf+' 个。折线显示环逐步扩大时正确率如何变化。'):
    l('No peripheral ring was completed. Peripheral accuracy and degradation are unavailable.','尚无完整周边环，无法计算周边正确率或衰减。'),
    l('Fit, eyesight and render resolution all affect this session. This research measure has no diagnostic use.','佩戴位置、个人视力和渲染分辨率都会影响本次结果。此研究测量不用于医学诊断。')
  ]:[];
  if(data && ownCurve.length){
    const shared=ownCurve.filter(point=>paper[point.fov]).at(-1);
    if(shared){
      const [correct,total]=paper[shared.fov].reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]);
      interpretation.splice(-1,0,l(
        'At '+shared.fov+'°, your accuracy was '+pct(shared.accuracy)+' over '+shared.n+' answers. For '+reference+' ('+conditionName+', '+eyeName+'), the study recorded '+pct(correct/total)+' over '+total+' answers.',
        '在 '+shared.fov+'° 环上，本次 '+shared.n+' 次作答的正确率为 '+pct(shared.accuracy)+'。参考组 '+reference+'（'+conditionName+'，'+eyeName+'）共 '+total+' 次作答，正确率为 '+pct(correct/total)+'。'));
    }
  }
  if(simulation)interpretation.splice(0,interpretation.length,l('The values summarize inputs to an emulated headset. Use the charts to check the protocol and rendering. They do not measure human vision or headset optics.','数值汇总了输入模拟器的作答，可用图表核对测试流程与渲染。模拟无法测量人的视力或头显光学表现。'));
  const rankText=!data?'':simulation?l('Simulation excluded from ranking.','模拟结果不参与排名。'):practice?l('Ranking is available after an immersive headset test.','使用头显完成沉浸式测试后可查看排名。'):limitText?limitText:!rank?noRef:
    l('Overall rank '+rank.rank+' of '+rank.total+' · '+rank.reference+' study sessions and '+(rank.otherLocal+1)+' local headset sessions.','总排名第 '+rank.rank+' 名，共 '+rank.total+' 场。包含论文全部 '+rank.reference+' 场和本机 '+(rank.otherLocal+1)+' 场头显实测。');
  const rankDetail=l('Lower logMAR ranks first. Scores are tied at 0.001 logMAR. All headsets, resolutions and eye conditions are pooled. Chart filters do not change this rank. The reference includes repeated sessions per participant. Headset and rendering differences affect the comparison.','按 logMAR 从低到高排列，取三位小数判定并列。总榜合并所有头显、分辨率及用眼条件，不随图表筛选改变。同一受试者可贡献多次实验，头显和渲染条件会影响比较。');
  const boxes=boxModel(ref?.groups??[],history,data);
  const boxTitle=l('Central acuity compared with Study 3','中心视力与论文实验 3 的比较');
  const boxCaption=l('A–D are the study’s four resolution conditions within each headset, pooled across headsets and eyes. Boxes show the middle 50% and median. Whiskers extend to observations within 1.5 IQR. Small gray dots are study sessions.',
    'A–D 是每款头显各自的四档论文渲染分辨率，这里合并所有头显和用眼条件。箱体表示中间 50%，横线是中位数。须延伸至 1.5 倍四分位距内最远的观测值，灰点是论文场次。');
  const boxLegend=l('◆ Current test and dashed guide   ·   ● Other local headset tests','◆ 当前报告和虚线标尺　　● 本机其他头显实测');
  const boxNote=l('Local results use their own column on the same logMAR axis. Practice, simulations and search-limit results are excluded.','本机实测单列，和论文共用 logMAR 纵轴。练习、模拟及触及搜索边界的结果不计入。');
  const boxHTML=ref&&(!data||p.boxes)?'<section class="card" id="boxSection"><span class="fig">CVVA / logMAR</span><h2>'+boxTitle+'</h2><p class="chartnote">'+boxNote+'</p><div class="boxwrap"><canvas id="boxesChart" class="chart" role="img" aria-label="'+boxTitle+'"></canvas></div><div class="legend">'+boxLegend+'</div><p class="note">'+boxCaption+'</p><details><summary>'+l('Quartiles and personal scores','查看四分位数和本机得分')+'</summary><div class="scroll"><table><thead><tr><th>'+l('Resolution','分辨率')+'</th><th>n</th><th>Q1</th><th>'+l('Median','中位数')+'</th><th>Q3</th></tr></thead><tbody>'+boxes.boxes.filter(b=>b.stats).map(({key,stats:s})=>'<tr><td>'+key+'</td><td>'+s.v.length+'</td>'+[s.q1,s.median,s.q3].map(v=>'<td>'+v.toFixed(3)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+boxes.local.map(v=>'<p class="note">'+new Date(v.id).toLocaleString(l('en','zh-CN'))+' · '+v.v.toFixed(3)+' logMAR'+(v.current?' ◆':'')+'</p>').join('')+'</details></section>':'';
  const chartCaption=l('Each point pools answers on a completed ring. Larger rings have fewer observations in the study.','每个点汇总一个完整环上的回答，论文数据中越外侧的环观测越少。');
  const heatCaption=l('Each dot is one tested position. Color shows errors divided by attempts. Hollow dots are unmeasured. Both maps use the same angular scale.','每个点对应一个视标位置。颜色表示错误次数占作答次数的比例，空心点表示未测。两图使用相同角度尺度。');
  const curveLegend=lines.map(s=>'<span><i class="swatch" style="background:'+colors[s.key]+'"></i>'+s.label+'</span>').join('');
  const filterHtml=ref?'<div class="filter"><label class="field">'+l('Reference headset','参考头显')+'<select id="deviceFilter">'+Object.entries(names).map(([k,v])=>opt(k,v,p.device)).join('')+'</select></label><label class="field">'+l('Study resolution','论文分辨率')+'<select id="cond">'+opt('all',allRes,p.condition)+['A','B','C','D'].map(k=>opt(k,k,p.condition)).join('')+'</select></label><label class="field">'+l('Chart eye condition','图表用眼条件')+'<select id="eyeFilter">'+Object.entries({all:allEye,Both:eyeLabel('Both',l),L:eyeLabel('left',l),R:eyeLabel('right',l)}).map(([k,v])=>opt(k,v,p.eye)).join('')+'</select></label></div>':'<p class="notice">'+noRef+'</p>';
  host.innerHTML=(data?'<section class="card"><span class="fig">'+modeLabel+'</span><h2>'+l('Your clarity report','你的清晰度报告')+'</h2><p class="sub">'+eyeLabel(data.meta.eye,l)+' · '+safeDevice+' · '+new Date(data.meta.started).toLocaleString(l('en','zh-CN'))+'</p><div class="metrics">'+metric(data.cvva.toFixed(3),l('Central logMAR','中心 logMAR'))+metric(counts?pct(perf/counts):'—',l('Peripheral accuracy','周边正确率'))+metric(counts?ownCurve.at(-1).fov+'°':'—',l('Widest completed ring','最宽已测环'))+'</div>'+(practice?'<p class="notice">'+l('Practice uses enlarged symbols and an uncalibrated screen. Values are for learning the workflow only.','练习使用放大视标，屏幕未经校准。数值仅供熟悉流程。')+'</p>':'')+(limitText?'<p class="notice">'+limitText+'</p>':'')+'<div class="reportOpts">'+check('explain',l('Interpretation','结果解释'))+check('boxes',l('Central acuity boxplot','中心视力箱线图'))+check('heat',l('Heatmaps','热图'))+check('lines',l('Accuracy curves','正确率折线'))+'</div>'+(p.explain?'<div class="summarytext">'+interpretation.map(t=>'<p>'+t+'</p>').join('')+'</div>':'')+'<div class="choices"><button class="btn primary" id="png">'+l('Download report PNG','下载报告截图 PNG')+'</button><button class="btn" id="json">'+l('Raw JSON','原始 JSON')+'</button><button class="btn" id="csv">'+l('Trial CSV','逐题 CSV')+'</button></div></section>':'')+
  '<section class="card"><div class="fig">'+l('Reference dataset / Study 03','参考数据 / 实验 03')+'</div><h2>'+l('Compare with the paper','与论文比较')+'</h2><p class="sub">'+l('30 participants · 3 headsets · 4 render resolutions · 360 sessions','30 名受试者 · 3 款头显 · 4 档渲染分辨率 · 360 场实验')+'</p>'+filterHtml+
  (ref&&p.condition!=='all'?'<p class="note">'+l('Selected headset render resolution','所选头显渲染分辨率')+' · '+selected[0].resolution.join(' × ')+'</p>':'')+
  (data?'<div class="rankbox">'+rankText+(rank?'<p class="note">'+rankDetail+'</p>':'')+'</div>':'')+
  '<p class="chartnote">'+l('Source: Wang et al., OVVA (IEEE TVCG, 2024), Study 3. Filters apply to the peripheral charts. The central boxplot and overall rank use the full study.','数据来自 Wang 等人的 OVVA 论文（IEEE TVCG，2024）实验 3。筛选用于周边图表。中心视力箱线图和总排名始终使用完整论文数据。')+' <a href="https://doi.org/10.1109/TVCG.2024.3372127" target="_blank" rel="noopener">DOI ↗</a></p></section>'+
  boxHTML+((!data||p.heat)?'<section class="card"><span class="fig">FIG. 01</span><h2>'+l('Spatial error rate','空间错误率')+'</h2><p class="chartnote">'+heatCaption+'</p><div class="heatpair">'+(data?'<figure><b>'+labelMe+'</b><canvas class="chart" id="ownHeat" role="img" aria-label="'+labelMe+'"></canvas></figure>':'')+(ref?'<figure><b>'+reference+'</b><canvas class="chart" id="refHeat" role="img" aria-label="'+reference+'"></canvas></figure>':'')+'</div><div class="legend">'+l('Error rate','错误率')+' &nbsp; 0% <i class="scale"></i> 100% &nbsp; ○ '+l('Unmeasured','未测')+'</div></section>':'')+
  ((!data||p.lines)?'<section class="card"><span class="fig">FIG. 02</span><h2>'+l('Accuracy across the field','各视场角的识别正确率')+'</h2><p class="chartnote">'+chartCaption+'</p><div class="curvewrap"><canvas class="chart" id="curve" role="img" aria-label="'+l('Accuracy by ring diameter','按环直径绘制的正确率')+'"></canvas></div><div class="legend">'+curveLegend+'</div><details><summary>'+l('Inspect values and trial counts','查看数值与作答次数')+'</summary><div class="scroll">'+fieldTable(lines,l)+'</div></details></section>':'');
  if($('boxesChart')){
    const el=$('boxesChart');drawBoxes(el,boxes,l);
    if(typeof ResizeObserver==='function'){
      let w=el.clientWidth;
      chartObserver=new ResizeObserver(()=>{if(el.clientWidth>0&&el.clientWidth!==w){w=el.clientWidth;drawBoxes(el,boxes,l);}});
      chartObserver.observe(el);
    }
  }
  const max=Math.max(75,...Object.keys(mine).map(Number),...Object.keys(paper).map(Number));
  if($('ownHeat'))drawField($('ownHeat'),mine,max,l);if($('refHeat'))drawField($('refHeat'),paper,max,l);
  const heatCanvas=$('refHeat')||$('ownHeat');
  if(heatCanvas){
    const detail=document.createElement('details'), stations=[l('Right','右'),l('Upper right','右上'),l('Up','上'),l('Upper left','左上'),l('Left','左'),l('Lower left','左下'),l('Down','下'),l('Lower right','右下')];
    const fields=[...(data?[[labelMe,mine]]:[]),...(ref?[[reference,paper]]:[])];
    const fovs=[...new Set(fields.flatMap(([,f])=>Object.keys(f).map(Number)))].sort((a,b)=>a-b);
    detail.innerHTML='<summary>'+l('Inspect errors and attempts by position','查看各位置的错误数与作答次数')+'</summary><div class="scroll"><table><thead><tr><th>'+l('Ring','视场角')+'</th><th>'+l('Position','位置')+'</th>'+fields.map(([key])=>'<th>'+key+'</th>').join('')+'</tr></thead><tbody>'+
      fovs.flatMap(f=>stations.map((name,i)=>'<tr><td>'+f+'°</td><td>'+name+'</td>'+fields.map(([,field])=>{
        const [ok,n]=field[f]?.[i]??[0,0];return '<td>'+(n?(n-ok)+' / '+n+' ('+pct(1-ok/n)+')':'—')+'</td>';
      }).join('')+'</tr>')).join('')+'</tbody></table></div>';
    heatCanvas.closest('section').append(detail);
  }
  if($('curve'))drawCurve($('curve'),lines,l);
  for(const [id,key] of [['deviceFilter','device'],['cond','condition'],['eyeFilter','eye']]){
    if($(id))$(id).onchange=e=>{p[key]=e.target.value;onChange(id);};
  }
  if(!data)return;
  host.firstElementChild.id='detailReport';
  const card=document.createElement('section');card.className='card unity-card-panel';
  card.innerHTML='<span class="fig">OVVA / '+l('Unity result panel','Unity 结果面板')+'</span><h2>'+l('Result card','结果报告卡')+'</h2><canvas id="unityCard" role="img"></canvas><div class="choices"><button id="cardPng" class="btn primary">'+l('Download card PNG','下载结果卡 PNG')+'</button><button id="goDetail" class="btn">'+l('View detailed report ↓','查看详细报告 ↓')+'</button></div><p class="note">'+l('Black areas were not sampled. Green marks a tested position with no errors. White marks half the highest error count in this run, and red marks the highest nonzero count. The comparison charts below use error rates.','黑色区域未采样。绿色表示该位置没有答错，白色表示错误次数达到本次最高值的一半，红色表示达到本次最高非零错误次数。下方与论文对比的热图使用错误率。')+'</p>';
  const saveState=document.createElement('p');saveState.id='saveState';card.append(saveState);
  host.prepend(card);drawUnityCard($('unityCard'),data,l);
  $('goDetail').onclick=()=>$('detailReport').scrollIntoView({block:'start'});
  if(renderLine){
    const note=document.createElement('p');note.className='note';
    note.textContent=renderLine;
    host.querySelector('.metrics').before(note);
  }
  for(const k of ['explain','boxes','heat','lines'])$(k).onchange=e=>{p[k]=e.target.checked;onChange(k);};
  const filename='OVVA-'+(simulation?'simulation':data.meta.mode)+'-'+data.meta.started.replace(/[:.]/g,'-');
  $('cardPng').onclick=()=>$('unityCard').toBlob(blob=>blob?save(blob,filename+'-card.png'):notify(l('Could not export the card.','无法导出结果卡。')),'image/png');
  $('json').onclick=()=>save(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),filename+'.json');
  $('csv').onclick=()=>save(new Blob(['\ufeff'+toCsv(data)],{type:'text/csv;charset=utf-8'}),filename+'.csv');
  $('png').onclick=async()=>{
    const blocks=[deviceTitle,...(renderLine?[renderLine]:[]),metricText.join('   ·   '),...(p.explain?interpretation:[]),rankText];
    if(rank)blocks.push(rankDetail);
    blocks.push(reference+'   /   '+conditionName+'   /   '+eyeName);
    if(p.boxes&&ref)blocks.push(boxTitle,[$('boxesChart')],boxLegend,boxNote,boxCaption);
    if(p.heat)blocks.push(l('Spatial error rate','空间错误率')+'   ·   '+labelMe+(ref?'   /   '+reference:''),[$('ownHeat'),$('refHeat')],heatCaption,l('Low → high error: mint → green → amber → red.','错误率由低至高依次为浅绿、绿、琥珀色、红色。'));
    if(p.lines)blocks.push(l('Accuracy across the field','各视场角的识别正确率'),[$('curve')],lines.map(s=>({PimaxCrystal:'◆ '+s.label+' ('+l('violet','紫')+')',Quest2:s.label+' ('+l('teal','青')+')',QuestPro:s.label+' ('+l('ochre','赭')+')',personal:s.label+' ('+l('dashed red','红色虚线')+')'})[s.key]).join('   ·   '),chartCaption);
    blocks.push('Wang et al. (2024)   ·   doi:10.1109/TVCG.2024.3372127');
    try{await snapshot(l('Visual clarity report','视觉清晰度报告'),modeLabel+'   ·   '+eyeLabel(data.meta.eye,l)+'   ·   '+data.meta.started,blocks,filename+'.png');}
    catch{notify(l('PNG export failed. Raw downloads are still available.','PNG 导出失败，仍可下载原始数据。'));}
  };
}
