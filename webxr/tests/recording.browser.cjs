// Check the demo, data and player on the same local server. Export the English
// version of the recorded card in the current test output directory.
async page=>{
  const origin=(typeof process==='object'&&process.env.OVVA_PREVIEW_URL)||'http://127.0.0.1:4173';
  await page.goto(origin+'/?example=video#body');await page.locator('#unityCard').waitFor();
  await page.locator('#zh').click();
  const result=await page.evaluate(async()=>{
    const base='examples/recorded-demo/',data=await(await fetch(base+'session.json')).json();
    const bitmap=await createImageBitmap(await(await fetch(base+'result-card.png')).blob());
    const live=document.querySelector('#unityCard'),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;
    const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);
    const trials=data.trials.filter(t=>t.stage===2&&t.valid);
    // Each of the 24 recorded positions in this demo was tested exactly once.
    for(const t of trials){
      const x=Math.round(2.4*(504+291*(t.azimuth+90)/180)),y=Math.round(2.4*(95+291*(90-t.elevation)/180));
      for(const cnv of [live,c]){
        const [r,g,b]=cnv.getContext('2d').getImageData(x,y,1,1).data;
        if((t.correct?!(g===255&&r===0):!(r===255&&g===0))||b!==0)throw Error('Wrong field sample '+x+','+y);
      }
    }
    return {width:bitmap.width,height:bitmap.height,cvva:data.cvva,answers:trials.length,rank:document.querySelector('.rankbox').textContent};
  });
  if(result.width!==1920||result.height!==1080||result.answers!==24||!result.rank.includes('模拟结果不参与排名'))throw Error(JSON.stringify(result));
  await page.locator('#en').click();
  if(!(await page.locator('#unityCard').getAttribute('aria-label')).includes('HMD: Meta Quest 3'))throw Error('English card metadata');
  const pending=page.waitForEvent('download');await page.locator('#cardPng').click();await(await pending).saveAs('result-card-en.png');
  await page.goto(origin+'/examples/recorded-demo/');
  const chapter=page.locator('#chapters button').filter({hasText:'头显内结果卡'});await chapter.click();
  await page.waitForFunction(()=>{const v=document.querySelector('video');return v.videoWidth===1600&&v.videoHeight===900&&v.currentTime>30&&!v.paused&&v.readyState>=2;});
  return {...result,player:await page.locator('video').evaluate(v=>({time:v.currentTime,duration:v.duration}))};
}
