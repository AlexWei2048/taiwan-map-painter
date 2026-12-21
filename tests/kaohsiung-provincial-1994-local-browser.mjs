import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
let b;
before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(async()=>b?.close());
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8833/';
test('Kaohsiung 1994 minority township archive uses source rows and does not color unverified boundaries',{timeout:40000},async()=>{
 const p=await b.newPage({viewport:{width:1150,height:900},acceptDownloads:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(url+'#/history/provincial-council/1994/'+encodeURIComponent('高雄县'));
  const panel=p.locator('#historyKh94Minority');
  await p.locator('#historyYear').waitFor();
  await p.waitForFunction(()=>document.querySelector('#historyCounty')?.value==='高雄县');
  assert.equal(await p.locator('#historyCounty').inputValue(),'高雄县');
  await panel.locator('summary').click({timeout:7000});
  await panel.locator('table').waitFor({timeout:12000});
  assert.equal(await panel.locator('svg').count(),0);
  assert.equal(await panel.locator('tbody tr').count(),27);
  assert.equal(await panel.getByText('384',{exact:true}).count()>0,true);
  await panel.locator('#kh94Ballot').selectOption('mountain');
  assert.match(await panel.innerText(),/林福喜.*21.*22/s);
  assert.match(await panel.innerText(),/黄金英.*40.*39/s);
  assert.equal(await panel.locator('tbody tr').count(),27);
  await panel.locator('#kh94Town').selectOption('凤山市');
  assert.equal(await panel.locator('tbody tr').count(),1);
  assert.match(await panel.locator('tbody').innerText(),/凤山市.*178.*114.*108.*6/s);
  const wait=p.waitForEvent('download');await panel.getByRole('button',{name:'下载当前范围 CSV'}).click();
  const csv=await readFile(await (await wait).path(),'utf8');
  assert.match(csv,/凤山市/);assert.doesNotMatch(csv,/投票所|领票未投|席次|当选/);
  assert.match(csv,/https:\/\/web\.cec\.gov\.tw\/api\/file\//);
  assert.match(await panel.innerText(),/历史边界未核实，不着色/);
  await p.goto(url+'#/history/provincial-council/1994/'+encodeURIComponent('屏东县'));
  await p.waitForFunction(()=>document.querySelector('#historyCounty')?.value==='屏东县');
  assert.equal(await panel.count(),0);assert.deepEqual(errors,[]);
 }finally{await p.close()}
});
