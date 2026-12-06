// Run in a fresh Playwright profile on the staged /OVVA/ homepage.
async page=>{
  const check=(v,m)=>{if(!v)throw Error(m);};
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>requests.push(r.url()));
  const original=await page.evaluate(()=>fetch('./examples/recorded-demo/session.json').then(r=>r.json()));
  const runs=[1,2,3].map(i=>({...original,cvva:i/10,meta:{...original.meta,started:'2025-01-0'+i+'T12:00:00.000Z',ended:'2025-01-0'+i+'T12:05:00.000Z'}}));
  const wrap=runs=>({schema:'ovva-webxr-history/1',runs});
  const put=async d=>page.locator('#importJSON').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
  const count=n=>page.waitForFunction(n=>document.querySelectorAll('.historyRow').length===n&&!document.querySelector('#restore')?.disabled,n);
  const repo=page.getByRole('link',{name:'OVVA repository on GitHub'});
  check(await repo.getAttribute('href')==='https://github.com/Chaosikaros/OVVA','Wrong repository');
  await page.setViewportSize({width:320,height:800});
  const inView=el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;};
  check(await repo.evaluate(inView),'Repository link outside mobile header');
  await page.locator('#tab-history').click();
  await put(wrap(runs));await count(3);
  const boxes=page.locator('.historyRow input[type=checkbox]'),all=page.locator('#pickAll');
  check(await page.locator('#deletePicked').isDisabled()&&await page.locator('#exportPicked').isDisabled(),'Empty selection actions enabled');
  await all.check();check(await page.locator('.historyRow input:checked').count()===3,'Select all failed');
  await all.uncheck();
  await boxes.nth(0).check();await boxes.nth(2).check();
  await page.locator('#zh').click();
  check(await page.getByRole('link',{name:'前往 GitHub 上的 OVVA 项目仓库'}).isVisible(),'No localized link');
  check(await page.locator('#selectionCount').innerText()==='已选 2 / 3 条'&&await all.evaluate(e=>e.indeterminate),'Selection lost on language switch');
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'History exceeds mobile viewport');
  const download=async format=>{
    await page.locator('#exportFormat').selectOption(format);
    const [d]=await Promise.all([page.waitForEvent('download'),page.locator('#exportPicked').click()]);
    check(d.suggestedFilename().startsWith('OVVA-'+format+'-2-'),'Incorrect export naming');
    const stream=await d.createReadStream(),parts=[];
    for await(const part of stream)parts.push(part);
    return Buffer.concat(parts);
  };
  const selected=[runs[2],runs[0]],backup=JSON.parse((await download('json')).toString());
  check(JSON.stringify(backup)===JSON.stringify(wrap(selected)),'Incorrect JSON selection');
  const summary=await download('summary'),trials=await download('trials');
  check(summary.toString().split('\r\n').length===3,'Incorrect summary row count');
  check(trials.toString().split('\r\n').length===1+2*original.trials.length,'Incorrect trial row count');
  check(!trials.toString().includes(runs[1].meta.started)&&!summary.toString().includes(runs[1].meta.started),'Exported unchecked test');
  check(!requests.some(u=>u.includes('/vendor/jszip/')),'ZIP library was loaded before ZIP export');
  const zipBytes=await download('zip');
  const archive=await page.evaluate(async b64=>{
    const zip=await window.JSZip.loadAsync(b64,{base64:true,checkCRC32:true});
    const photos={};
    for(const path of Object.keys(zip.files).filter(k=>k.endsWith('.png'))){
      const data=await zip.file(path).async('uint8array'),v=new DataView(data.buffer,data.byteOffset,data.byteLength);
      photos[path]=[v.getUint32(0),v.getUint32(16),v.getUint32(20)];
    }
    return {photos,json:await zip.file('history.json').async('string'),summary:await zip.file('summary.csv').async('string'),trials:await zip.file('trials.csv').async('string')};
  },zipBytes.toString('base64'));
  check(JSON.stringify(JSON.parse(archive.json))===JSON.stringify(backup),'ZIP backup differs');
  check(archive.summary===summary.toString()&&archive.trials===trials.toString(),'ZIP CSV differs');
  check(Object.keys(archive.photos).length===2&&selected.every(d=>String(archive.photos['cards/'+d.meta.started.replaceAll(':','-')+'.png'])==='2303741511,1920,1080'),'Invalid or missing selected PNGs');
  const confirm=async accept=>{
    let prompt='';page.once('dialog',async d=>{prompt=d.message();await (accept?d.accept():d.dismiss());});
    await page.locator('#deletePicked').click();check(prompt.includes('2 条'),'Incorrect confirmation count');
  };
  await confirm(false);await count(3);check(await page.locator('.historyRow input:checked').count()===2,'Cancel changed selection');
  await confirm(true);await count(1);
  await page.reload();await page.locator('#tab-history').click();await count(1);
  check(await boxes.first().inputValue()===runs[1].meta.started,'Wrong surviving test');
  const remaining=await page.evaluate(async ids=>{
    const h=await import('./src/history.js');return (await Promise.all(ids.map(id=>h.loadRun(id)))).map(Boolean);
  },runs.map(d=>d.meta.started));
  check(String(remaining)==='false,true,false','Raw records do not match visible history');
  await put({...backup,runs:[runs[0],{}]});await page.getByText(/请选择已完成的 OVVA/).waitFor();await count(1);
  await put(backup);await count(3);
  await put(backup);await page.getByText('已导入 0 条，跳过 2 条重复记录。').waitFor();await count(3);
  check(errors.length===0,errors.join('\n'));
  return {selected:2,backupRecords:backup.runs.length,cards:Object.keys(archive.photos).length,trialRows:2*original.trials.length,survivedDeletion:1,restored:3};
}
