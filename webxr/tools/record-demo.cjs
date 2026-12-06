// Run with Playwright on NODE_PATH, Chrome, FFmpeg and the IWER preview on 4174.
// All actions inside XR go through IWER's simulated right-hand controller.
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process');
const target=path.resolve(__dirname,'../examples/recorded-demo');
const work=path.resolve(process.argv[2]||'output/recordings',new Date().toISOString().replace(/[:.]/g,'-'));
(async()=>{
  await fs.mkdir(work,{recursive:true});await fs.mkdir(target,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  try{
    const ctx=await browser.newContext({viewport:{width:1600,height:900},recordVideo:{dir:work,size:{width:1600,height:900}},acceptDownloads:true});
    const clock=performance.now(),chapters=[],page=await ctx.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
    const video=page.video();
    const pause=ms=>page.waitForTimeout(ms);
    const subtitle=(chapter,detail,trial=null)=>{
      if(chapters.at(-1)?.title!==chapter)chapters.push({title:chapter,seconds:Math.max(0,(performance.now()-clock)/1000)});
      return page.evaluate(([chapter,detail,trial])=>{
      let bar=document.getElementById('recording-caption');
      if(!bar){
        bar=document.createElement('div');bar.id='recording-caption';
        bar.style.cssText='position:fixed;z-index:2147483647;left:50%;transform:translateX(-50%);bottom:14px;max-width:94vw;width:max-content;display:flex;align-items:center;gap:16px;pointer-events:none;background:#122b38;color:white;padding:10px 22px;border-radius:7px;box-shadow:0 2px 18px #0004;font:500 19px/1.5 "Microsoft YaHei",sans-serif';
        for(const css of ['color:#ffd397;font-weight:700','font-weight:700','color:#e8efef']){const s=document.createElement('span');s.style.cssText=css;bar.append(s);}
        document.body.append(bar);
      }
      bar.children[0].textContent='IWER 模拟录像';bar.children[1].textContent=chapter;bar.children[2].textContent=detail;
      let inset=document.getElementById('recording-inset');
      if(!inset){
        inset=document.createElement('aside');inset.id='recording-inset';
        inset.style.cssText='position:fixed;z-index:2147483647;top:18px;left:20px;width:242px;pointer-events:none;color:white;background:#17303e;padding:14px 18px;border-radius:8px;font:16px/1.45 "Microsoft YaHei",sans-serif;box-shadow:0 2px 12px #0002';
        inset.innerHTML='<b>本题视标 · 放大示意</b><div style="display:flex;align-items:center;justify-content:space-around;margin:7px 0"><svg width="56" height="56" viewBox="0 0 64 64"><path id="inset-letter" d="M7 7h50v10H17v10h40v10H17v10h40v10H7z" fill="white"/></svg><svg width="66" height="66" viewBox="-33 -33 66 66"><circle r="24" stroke="#abc2c9" fill="none"/><path d="M-29 0h58M0 -29v58" stroke="#688793"/><circle id="inset-dot" r="4" fill="#ffab7c"/></svg></div><small style="color:#d4e2e4">开口方向 &nbsp; / &nbsp; 当前环上的位置</small>';
        document.body.append(inset);
      }
      inset.hidden=!trial;inset.style.display=trial?'block':'none';
      if(trial){
        document.getElementById('inset-letter').setAttribute('transform','rotate('+({right:0,up:-90,left:180,down:90}[trial.expected])+' 32 32)');
        const a=trial.slot*Math.PI/4,dot=document.getElementById('inset-dot');
        dot.setAttribute('cx',24*Math.cos(a));dot.setAttribute('cy',-24*Math.sin(a));
      }
    },[chapter,detail,trial]);};
    const scroll=selector=>page.locator(selector).first().evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'start'}));
    const download=async(id,name)=>{const wait=page.waitForEvent('download');await page.locator('#'+id).click();const file=await wait;await file.saveAs(path.join(target,name));if(await file.failure())throw Error(name);};
    await page.goto(process.env.OVVA_SIM_URL||'http://127.0.0.1:4174/');
    await page.waitForFunction(()=>!!window.ovvaSimulator&&!document.querySelector('#startXR')?.disabled);
    await subtitle('01  测试设置','网页版默认英语，可切换中文。');await pause(1800);
    await page.locator('#zh').click();await scroll('#body');await subtitle('01  测试设置','Meta Quest 3 模拟头显  ·  双眼  ·  每环不追加轮数');await pause(2600);
    await page.evaluate(async()=>{const {Run}=await import('/src/protocol.js');const original=Run.prototype.prepare;
      Run.prototype.prepare=function(){original.call(this);window.recordedRun=this;};});
    await page.locator('#startXR').click();await page.waitForFunction(()=>window.recordedRun?.meta.views.right?.[0]>0);
    const control=async key=>page.evaluate(async key=>{
      const c=window.ovvaSimulator.device.controllers.right;
      const ticks=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      if(key==='trigger'||key==='squeeze'){
        c.updateButtonValue(key,1);await ticks();c.updateButtonValue(key,0);await ticks();
      }else{
        c.updateAxes('thumbstick',...{right:[1,0],left:[-1,0],up:[0,-1],down:[0,1]}[key]);await ticks();
        c.updateAxes('thumbstick',0,0);await ticks();
      }
    },key);
    const arrows={right:'→',up:'↑',left:'←',down:'↓'},wrong={right:'up',up:'left',left:'down',down:'right'};
    for(let i=0;i<140;i++){
      const s=await page.evaluate(()=>{const r=window.recordedRun;return {phase:r.phase,stage:r.stage,fov:r.fov,d:r.distance,index:r.index,expected:r.items[r.index]?.expected,slot:r.items[r.index]?.slot,n:r.rounds.length};});
      if(s.phase==='done')break;
      const central=s.stage===1,chapter=central?'03  中心阈值':'04  周边清晰度';
      if(s.phase==='fit'||s.phase==='guide'){
        await subtitle('02  佩戴与说明',s.phase==='fit'?'左右两幅画面分别由 WebXR 的左、右眼视口渲染。':'逐个判断 E 字开口。录像通过模拟控制器提交方向。');
        await pause(s.phase==='fit'?3800:4200);await control('trigger');
      }else if(s.phase==='preview'&&!central&&s.fov===45){
        await subtitle(chapter,'进入 45° 环预览，演示在此按侧握键结束。');await pause(2600);await control('squeeze');
      }else if(s.phase==='preview'){
        await subtitle(chapter,central?'第 '+(s.n+1)+' 轮  ·  距离 '+s.d.toFixed(3)+' m  ·  预览 8 个位置':'环直径 '+s.fov+'°  ·  在中心阈值字号下测试 8 个位置');
        await pause(central?(s.n<2?1300:460):1500);await control('trigger');
      }else if(s.phase==='review'){
        await subtitle(chapter,'保留本轮作答，继续缩小中心阈值的搜索范围。');await pause(s.n<2?1700:480);await control('trigger');
      }else if(s.phase==='trial'){
        const correct=central?s.d<=1.5:s.index<({15:7,25:6,35:5}[s.fov]);
        const key=correct?s.expected:wrong[s.expected];
        await subtitle(chapter,(central?'第 '+s.n+' 轮':s.fov+'° 环')+'  ·  第 '+(s.index+1)+'/8 题  ·  模拟摇杆 '+arrows[key],s);
        await pause(central?540:650);await control(key);
      }else throw Error('Unexpected phase '+s.phase);
    }
    await page.waitForFunction(()=>window.recordedRun.phase==='done');
    await subtitle('05  头显内结果卡','左右眼都显示同一张结果卡。绿色表示本次在该位置没有答错。');await pause(3700);
    await page.screenshot({path:path.join(target,'stereo-result.png'),style:'#recording-caption{visibility:hidden}'});
    await control('trigger');await page.waitForFunction(()=>!document.querySelector('[data-webxr_runtime]'));
    await scroll('.unity-card-panel');await subtitle('06  网页结果卡','卡片可单独导出为 1920 × 1080 PNG。黑色为未采样区域。');await pause(3700);
    await download('cardPng','result-card.png');await pause(900);
    await page.locator('#goDetail').click();await subtitle('07  详细报告','模拟作答的周边正确率为 75%。本次结果不参与真人排名。');await pause(3400);
    await download('json','session.json');await download('csv','trials.csv');await download('png','report.png');
    await subtitle('07  导出','已保存结果卡、详细报告截图、原始 JSON 和逐题 CSV。');await pause(1800);
    await scroll('#ownHeat >> xpath=ancestor::section');await subtitle('08  论文对照','左侧是本次模拟，右侧是论文 Quest Pro 双眼参考组；颜色表示错误率。');await pause(4000);
    await scroll('#curve >> xpath=ancestor::section');await subtitle('08  论文对照','红色虚线是本次作答。其余三条曲线来自论文中的三款头显。');await pause(4200);
    await scroll('.unity-card-panel');await subtitle('09  完成','本片完整记录一次模拟流程，不能用于评价真人视力或头显光学表现。');await pause(2800);
    const data=JSON.parse(await fs.readFile(path.join(target,'session.json'),'utf8'));
    if(data.trials.length!==41||data.trials.filter(t=>t.stage===2&&t.correct).length!==18||errors.length)throw Error(JSON.stringify({trials:data.trials.length,errors}));
    await ctx.close();const raw=await video.path();console.log('Converting '+raw);
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',raw,'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',path.join(target,'walkthrough.mp4')],{stdio:'inherit'});
    await fs.writeFile(path.join(target,'chapters.json'),JSON.stringify(chapters.map(c=>({...c,seconds:Math.round(c.seconds*10)/10})),null,2)+'\n');
    const replay=await browser.newPage({acceptDownloads:true});
    await replay.goto(new URL('?example=video',process.env.OVVA_SIM_URL||'http://127.0.0.1:4174/').href);
    await replay.locator('#unityCard').waitFor();await replay.locator('#en').click();
    const english=replay.waitForEvent('download');await replay.locator('#cardPng').click();
    await(await english).saveAs(path.join(target,'result-card-en.png'));await replay.close();
    console.log(JSON.stringify({target,raw,trials:data.trials.length,rounds:data.rounds.length}));
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
