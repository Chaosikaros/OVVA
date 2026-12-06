// Run through playwright-cli run-code --filename, from output/playwright/.
async page => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const check=(v,m)=>{if(!v)throw Error(m);};
  await page.goto('http://127.0.0.1:4173/');
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.getByRole('button',{name:'Paper reference'}).click();
  await page.locator('#deviceFilter').selectOption('PimaxCrystal');
  await page.locator('#cond').selectOption('C');
  await page.getByText('Inspect values and trial counts',{exact:true}).click();check(await page.locator('details[open] tbody tr').count()>0,'Missing paper values');
  await page.getByRole('button',{name:'中文',exact:true}).click();
  await page.getByRole('button',{name:'测试设置'}).click();
  await page.getByRole('button',{name:/二维练习/}).click();
  const click=id=>page.locator('#'+id).click();
  await click('confirm');await click('confirm');
  // Read only the visible SVG direction, like a participant reading the practice optotype.
  const answer=async yes=>{
    const angle=Number((await page.locator('.stimulus svg > g').getAttribute('transform')).match(/rotate\(([-\d.]+)\)/)[1]);
    const d=['right','up','left','down'][(-angle/90+(yes?0:1))%4];
    await page.keyboard.press(({right:'ArrowRight',up:'ArrowUp',left:'ArrowLeft',down:'ArrowDown'})[d]);
  };
  await click('confirm');await answer(false);await click('alt');
  for(let i=0;i<10;i++){
    await click('confirm');
    if(i===1){for(let j=0;j<8;j++)await answer(true);}else await answer(false);
    await click('confirm');
  }
  await click('confirm');for(let j=0;j<8;j++)await answer(j%2===0);
  await click('alt');await page.getByText('你的清晰度报告',{exact:true}).waitFor();
  check((await page.locator('.metrics').innerText()).includes('50.0%'),'Wrong peripheral accuracy');
  await click('explain');check(await page.locator('.summarytext').count()===0,'Explanation remained');await click('explain');
  await click('heat');check(await page.locator('#ownHeat').count()===0,'Heatmap remained');await click('heat');
  await click('lines');check(await page.locator('#curve').count()===0,'Chart remained');await click('lines');
  await page.locator('#deviceFilter').selectOption('QuestPro');
  for(const key of ['png','json','csv']){
    const pending=page.waitForEvent('download');await click(key);const download=await pending;
    await download.saveAs('report.'+key);check(!await download.failure(),'Download failed: '+key);
  }
  await page.screenshot({path:'report-page.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'论文参考'}).click();
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Mobile overflow');
  await page.screenshot({path:'reference-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'测试设置'}).click();await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.setViewportSize({width:1280,height:900});
  check(!errors.length,errors.join('\n'));return 'Desktop run, retry, bilingual navigation, three exports, filters, toggles and mobile layout passed';
}
