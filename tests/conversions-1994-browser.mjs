import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),base=process.env.MAP_TEST_URL||'http://127.0.0.1:8898/';
test('Both 1994 maps use the pre-merger names and original regional returns', {timeout:300000},async t=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const conversions=JSON.parse(read('node:fs').readFileSync('history-village-core.js','utf8').match(/const conversions94=Object.freeze\((.*)\);/)[1]);
 let total=0;
 for(const office of ['governor','provincial-council'])for(const code of ['10001','10006','10011','10012']){
  const s=read('../assets/village-elections/1994-'+office+'-regional/'+code+'.json');
  const p=await b.newPage({viewport:{width:code==='10006'?390:1360,height:880}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'#/history/'+office+'/1994/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');
  await p.waitForSelector('#villageMap path[data-unit]');
  const displayed=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('#villageMap path[data-unit]')].map(n=>[n.dataset.unit,[n.dataset.locationOnly,n.getAttribute('d'),HistoryVillages.getData().displayOnly.get(n.dataset.unit)?.id]])));
  const geo=new Map(read('../assets/village-history/2011-01-01/'+code+'-2008-reference.json').map(f=>[f.id,f.d]));
  for(const [key,r] of Object.entries(conversions))if(key.startsWith(code)){
   assert.deepEqual(displayed[r[office==='governor'?2:3]],['true',geo.get(key),key],key);total++;
  }
  assert.deepEqual(errors,[]);console.log(office,code,total);await p.close();
 }
 assert.equal(total,324);
});
