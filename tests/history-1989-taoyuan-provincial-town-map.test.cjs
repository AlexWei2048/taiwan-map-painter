const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js'),A=require('../history-candidate-archive.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),features=require('../assets/village-history/2011-01-01/10003-thirteen-town-reference.json'),raw=require('../sources/history-expansion/provincial-council-1989-taoyuan-town-secondary.json'),roster=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json');
const county=A.stagedRecords(roster,'provincial-council',1989).filter(x=>x.county==='桃園縣'&&x.ballot==='regional').map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}));
test('1989 provincial council Taoyuan six township candidate returns are displayed with 7 missing towns and no inferred statistics',()=>{
 const m=E.taoyuan1989ProvincialTownData(raw,features,county,n),o=E.overview(m.rows);assert.equal(m.rows.length,66);assert.equal(m.towns.length,13);assert.equal(m.rows.reduce((s,r)=>s+r.votes,0),305604);assert.equal(o.statistics.valid_votes.value,null);assert.equal(o.listed,0);
 assert.deepEqual(m.towns.map(t=>E.earlyVoteLead(m.rows.filter(r=>r.town===t.name))?.votes??null),[null,30726,null,11437,null,null,null,null,14723,33259,6345,5461,null]);assert(m.towns.every(t=>t.exactElectionDayBoundary===false));assert.equal(m.rows.find(x=>x.town==='中坜市'&&x.number===11).share,100*30726/117454);
});
test('1989 Taoyuan provincial scope rejects changed source, geometry or parent identity without fallback',()=>{
 let x=structuredClone(raw);x.candidates[0].townVotes[0]++;assert.throws(()=>E.taoyuan1989ProvincialTownData(x,features,county,n),/核验失败/);
 x=structuredClone(raw);x.towns[0].valid_votes=117454;assert.throws(()=>E.taoyuan1989ProvincialTownData(x,features,county,n),/核验失败/);
 x=structuredClone(raw);x.source.screenshotVerified=false;assert.throws(()=>E.taoyuan1989ProvincialTownData(x,features,county,n),/核验失败/);
 let g=structuredClone(features);g[0].memberIds.pop();assert.throws(()=>E.taoyuan1989ProvincialTownData(raw,g,county,n),/核验失败/);
 let c=structuredClone(county);c[0].votes++;assert.throws(()=>E.taoyuan1989ProvincialTownData(raw,features,c,n),/核验失败/);
});
