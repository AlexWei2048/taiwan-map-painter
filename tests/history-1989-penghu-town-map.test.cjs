const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js'),A=require('../history-candidate-archive.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),features=require('../assets/village-history/2011-01-01/10016-six-town-reference.json');
for(const [office,totals] of [['legislative',[3768,1927,1197,798,524]],['provincial-council',[4748,2392,2922,1243,799]]]){
 const p=require('../assets/historical-election-returns/1989-penghu-'+office+'-regional-partial.json'),raw=require('../sources/history-expansion/'+office+'-1989-secondary-staging.json'),county=A.stagedRecords(raw,office,1989).filter(x=>x.ballot==='regional'&&x.county==='澎湖縣').map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)}));
 test('1989 '+office+' Penghu five town 2011 reference colors and missing Magong',()=>{
  const m=E.penghu1989TownData(p,features,office,county,n);assert.equal(m.rows.length,10);assert.equal(m.towns.length,6);assert.equal(m.rows.filter(r=>r.town==='马公市').length,0);assert.equal(m.towns[0].name,'马公市');
  assert.deepEqual(m.towns.slice(1).map(t=>E.earlyVoteLead(m.rows.filter(r=>r.town===t.name)).votes),totals);
  const g=raw.localResearch.townGroups.find(g=>g.county==='澎湖縣');assert.deepEqual(m.rows.map(r=>[r.town,r.number,r.name,r.votes]),g.towns.flatMap(t=>t.candidates.map(c=>[n(t.town),c.number,n(c.name),c.votes])).sort((a,b)=>m.rows.findIndex(r=>r.town===a[0]&&r.number===a[1])-m.rows.findIndex(r=>r.town===b[0]&&r.number===b[1])));const corrections=m.rows.filter(r=>r.sourceStatus.includes('报刊读值已复核'));assert.deepEqual(corrections.map(r=>[r.town,r.number,r.votes]),office==='legislative'?[[n('七美鄉'),2,127]]:[[n('西嶼鄉'),1,2922],[n('西嶼鄉'),2,1071]]);
  assert.equal(E.overview(m.rows).statistics.valid_votes.value,null);assert.equal(E.overview(m.rows).listed,0);assert.equal(E.overview(m.rows).confirmed,0);
  assert.equal(m.towns.every(t=>t.exactElectionDayBoundary===false),true);
 });
 test('1989 '+office+' reject altered station, votes, geometry and parent record',()=>{
  for(const edit of [x=>x.precincts[0].votes[0]++,x=>x.precincts[0].station='0001',x=>x.precincts[0].townAsPrinted='馬公市',x=>delete x.sourceCorrectionEvidence,x=>x.sourceCorrectionEvidence.cells[0].next++,x=>{const c=x.sourceCorrectionEvidence.cells[0];x.precincts.find(r=>Number(r.station)===c.station).votes[c.number-1]=c.old}]){const v=structuredClone(p);edit(v);assert.throws(()=>E.penghu1989TownData(v,features,office,county,n),/核验失败/)}
  const q=structuredClone(features);q[0].memberIds.pop();assert.throws(()=>E.penghu1989TownData(p,q,office,county,n),/核验失败/);
  const r=structuredClone(county);r[0].votes--;assert.throws(()=>E.penghu1989TownData(p,features,office,r,n),/核验失败/);
 });
}
