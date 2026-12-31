const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),E=require('../history-early-seat-map.js'),C=require('../history-coverage.js');
const raw=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json'),before=structuredClone(raw);delete before.localResearch.initialWinnerNotice;
const names=['provincial-council-kaohsiung-1989-official','provincial-council-yilan-1989-1998-official','provincial-council-taipei-1989-official','taipei-1989-provincial-mayor-bulletin','provincial-council-1989-hsinchu-city-reporting'];const args=names.map(n=>require('../sources/history-expansion/'+n+'.json'));
const stable=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['elected','gender','initialElectedEvidence','initialElectedNotice','sourceStatus'].includes(k)));
test('1989 provincial initial winners exact notice replay preserves all raw votes and other facts',()=>{
 const old=E.provincialEvidence(before,...args),next=E.provincialEvidence(raw,...args);
 assert.equal(old.length,157);assert.equal(next.length,157);
 assert.equal(old.filter(x=>x.gender!=null).length,44);assert.equal(next.filter(x=>x.gender!=null).length,99);
 assert.equal(old.filter(x=>x.elected===true).length,7);assert.equal(next.filter(x=>x.elected===true).length,76);
 assert.equal(old.filter(x=>x.elected===false).length,8);assert.equal(next.filter(x=>x.elected===false).length,8);
 next.forEach((r,i)=>{assert.deepEqual(stable(r),stable(old[i]));if(r.elected!==true)assert.deepEqual(r,old[i]);});
 const blocked=next.find(x=>x.name==='曾華德'||x.name==='曾华德');assert.ok(blocked);assert.notEqual(blocked.elected,true);assert.equal(blocked.votes,20575);
 const held=raw.localResearch.initialWinnerNotice.rows.filter(x=>!x.accepted);assert.equal(held.length,1);assert.equal(held[0].votes,20567);
 const tampered=structuredClone(raw);tampered.localResearch.initialWinnerNotice.rows[0].votes++;
 assert.throws(()=>E.provincialEvidence(tampered,...args));
});
test('production coverage agrees with the exact runtime and does not double-count legacy genders',async()=>{
 const load=override=>C.loadExpansionCoverage('provincial-council',1989,require('../assets/opencc.js').Converter({from:'t',to:'cn'}),async p=>({ok:true,json:async()=>p==='sources/history-expansion/provincial-council-1989-secondary-staging.json'?override:JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))}));
 const old=await load(before),next=await load(raw),metric=(v,l)=>v.all.metrics.find(m=>m.label===l);
 assert.equal(metric(old,'候选人性别').complete,43);assert.equal(metric(next,'候选人性别').complete,99);
 assert.equal(metric(next,'正式当选标记独立核实').complete,76);assert.equal(metric(next,'正式当选标记独立核实').total,77);
});
