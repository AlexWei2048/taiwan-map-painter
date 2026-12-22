const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js'),A=require('../history-candidate-archive.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),features=require('../assets/village-history/2011-01-01/10003-thirteen-town-reference.json'),raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json');
const county=A.stagedRecords(raw,'legislative',1989).filter(x=>x.county==='桃園縣'&&x.ballot==='regional').map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}));
test('1989 Taoyuan six reported township vote tables map separately from seven missing towns',()=>{
 const m=E.taoyuan1989TownData(raw,features,county,n);assert.equal(m.rows.length,48);assert.equal(m.towns.length,13);assert.equal(m.rows.reduce((s,r)=>s+r.votes,0),274766);assert.equal(E.overview(m.rows).statistics.valid_votes.value,null);assert.equal(E.overview(m.rows).listed,0);
 const v=m.towns.map(t=>E.earlyVoteLead(m.rows.filter(r=>r.town===t.name))?.votes??null);
 assert.deepEqual(v,[null,29913,null,14302,null,null,null,null,14498,17852,8791,8169,null]);assert.ok(m.towns.every(t=>t.exactElectionDayBoundary===false));
});
test('reject altered source cells, geometry and parent; no reuse of bad printed percentages',()=>{
 let x=structuredClone(raw);x.localResearch.townGroups.find(g=>g.county==='桃園縣').towns[0].candidates[0].votes++;assert.throws(()=>E.taoyuan1989TownData(x,features,county,n),/核验失败/);
 let f=structuredClone(features);f[0].memberIds.pop();assert.throws(()=>E.taoyuan1989TownData(raw,f,county,n),/核验失败/);
 let c=structuredClone(county);c[0].votes++;assert.throws(()=>E.taoyuan1989TownData(raw,features,c,n),/核验失败/);
 const m=E.taoyuan1989TownData(raw,features,county,n);let r=m.rows.find(x=>x.town==='中坜市'&&x.number===8);assert.ok(Math.abs(r.share-100*13536/106944)<1e-10);assert.ok(Math.abs(r.share-14.49)>1);
});
