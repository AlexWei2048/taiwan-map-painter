import test from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
for(const [ballot,code] of [['regional','10002'],['regional','10014'],['plains','10013'],['mountain','10015']]){
 test('2002 '+ballot+' '+code+' actual village figures, missing statistics and dated map',{timeout:90000},async t=>{
 const s=read('../assets/village-elections/2002-council-'+ballot+'/'+code+'.json'),b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());const p=await b.newPage({viewport:{width:1280,height:920}});
 await p.goto(base+'#/history/council/2002/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+ballot);await p.waitForSelector('#villageResultsSection',{timeout:25000});
 const m=await p.locator('#villageMap path[data-unit]').count();assert.equal(m,Object.keys(s.historicalReferenceScope.unitCodes).length);
 assert.ok((await p.locator('#villageCouncil2002Scope').textContent()).includes('2002年1月26日'));assert.ok((await p.locator('#villageCoverage').textContent()).includes(m+'/'+s.units.length));
 const partial=s.units.find(u=>u.statistics.valid_votes===null&&s.historicalReferenceScope.unitCodes[u.id]);
 if(partial){const loc=p.locator('#villageMap path[data-unit="'+partial.id+'"]');assert.equal(await loc.count(),1);assert.ok((await loc.getAttribute('aria-label')).includes('原印有效票')||!['#000099','#1B9431'].includes(await loc.getAttribute('fill')));}
 });
}
