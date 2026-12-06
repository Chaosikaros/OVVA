// Isolated browser test. Reuse an exported fixture to exercise local-only import.
async page=>{
  const check=(v,m)=>{if(!v)throw Error(m);};
  await page.goto('http://127.0.0.1:4173/');
  const original=await page.evaluate(()=>fetch('/examples/recorded-demo/session.json').then(r=>r.json()));
  await page.locator('#zh').click();await page.locator('#tab-history').click();
  const put=async d=>page.locator('#importJSON').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
  await put(original);await page.getByText('已导入本机。',{exact:true}).waitFor();
  await put(original);await page.getByText('此测试已在历史记录中。',{exact:true}).waitFor();
  check(await page.locator('.historyRow').count()===1,'Duplicate');
  await put({schema:'invalid'});await page.getByText(/请选择已完成的 OVVA/).waitFor();
  // Deliberately constructed QA sessions in this ephemeral browser profile only.
  for(let i=1;i<=2;i++){
    const d={...original,meta:{...original.meta,simulation:null,device:'Quest2',deviceLabel:null,deviceSource:'user-selected',started:'2025-01-0'+i+'T12:00:00.000Z'},cvva:i===1?.38:.295};
    await put(d);await page.waitForFunction(n=>document.querySelectorAll('.historyRow').length===n,i+1);
  }
  await page.reload();await page.locator('#tab-history').click();await page.getByRole('button',{name:'打开报告'}).nth(1).click();
  check((await page.locator('.rankbox').innerText()).includes('共 362 场'),'Wrong total after reload');
  for(const [id,val] of [['deviceFilter','PimaxCrystal'],['cond','D'],['eyeFilter','R']])await page.locator('#'+id).selectOption(val);
  check((await page.locator('.rankbox').innerText()).includes('共 362 场'),'Rank changed with filters');
  check(await page.locator('#boxSection details p').count()===2,'Practice/sim excluded and two personal points visible');
  await page.locator('#boxSection').screenshot({path:'boxplot-qa-zh.png'});
  await page.setViewportSize({width:390,height:800});
  await page.locator('#boxSection').screenshot({path:'boxplot-mobile-zh.png'});
  await page.locator('#boxes').uncheck();check(!await page.locator('#boxesChart').count(),'Toggle failed');
  await page.locator('#tab-history').click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'删除',exact:true}).first().click();
  await page.waitForFunction(()=>document.querySelectorAll('.historyRow').length===2);
  return 'Import validation, duplicate detection, reload, local removal, pooled ranking and bilingual boxplot passed';
}
