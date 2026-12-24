import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
test('Partial historical overlays draw original reporting units in the right county', {timeout:600000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const errors=[],jobs=[];
 for(const code of ['10020','10019','10017','10018','10003','10021','09020']){
  const pack=read('../assets/village-history/partial-'+code+'.json');
  for(const [k,[date,count,links]] of Object.entries(pack.cases))jobs.push(async()=>{
   const s=read('../assets/village-elections/'+k.slice(0,-6)+'/'+code+'.json');
   const p=await b.newPage({viewport:{width:s.year%2?390:1280,height:920}});
   p.on('pageerror',e=>errors.push([k,e.message]));
   const yr=s.office==='mayor'||s.office==='council'&&s.year===2005?s.year+1:s.year;
   try{
    await p.goto(base+'#/history/'+s.office+'/'+yr+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+s.ballot);
    await p.waitForSelector('#villageResultsSection',{timeout:22000});
    const [actual,rows,paths]=await p.evaluate(()=>{
     const data=HistoryVillages.getData();
     return [data.shards[0].electionDate,data.units.length,[...document.querySelectorAll('#villageMap path[data-unit]')].filter(n=>n.getBoundingClientRect().width>0).map(n=>[n.dataset.unit,n.getAttribute('d')])];
    });
    assert.equal(actual,date);assert.equal(rows,count);
    const m=new Map(paths);assert.equal(m.size,links.length);assert.equal(paths.length,links.length);
    for(const [id,,fk] of links)assert.ok(m.get(id)===pack.geos[fk][3]);
    if(s.year===2008)assert.equal(await p.locator('#villageMap path[data-reporting-level="town"]').count(),2);
    if(['1993-mayor-regional-09020','2002-council-regional-10017','2008-legislative-plains-10020','2005-national-assembly-party-10020','1996-president-regional-10021'].includes(k)){
     const id=links[0][0],row=s.units.find(u=>u.id===id);
     await p.selectOption('#villageTownFilter',row.townCode);
     const path=p.locator('#villageMap path[data-unit="'+id+'"]');
     await path.focus();await p.keyboard.press('Enter');
     await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});
     const title=await p.locator('#historyDialogTitle').innerText();
     assert.ok(title.includes(row.town)||title.includes(row.name),title);
     await p.keyboard.press('Escape');
     const [pending]=await Promise.all([p.waitForEvent('download',{timeout:8000}),p.getByRole('button',{name:'导出 SVG',exact:true}).first().click({timeout:7000})]);
     const svg=read('node:fs').readFileSync(await pending.path(),'utf8');
     assert.ok(svg.includes('非投票日法定边界')&&svg.includes(id));
    }
    console.log(k,m.size);
   }catch(e){errors.push([k,e.message.slice(0,130)]);console.log('FAIL',k,e.message.slice(0,110))}
   finally{await p.close()}
  });
 }
 assert.equal(jobs.length,50);
 async function next(){while(jobs.length)await jobs.shift()()}
 await Promise.all([next(),next()]);
 assert.deepEqual(errors,[]);
});
