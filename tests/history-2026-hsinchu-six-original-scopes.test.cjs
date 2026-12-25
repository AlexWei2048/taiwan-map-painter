const {test}=require('node:test');
const assert=require('node:assert/strict');
const proof=require('../reports/research-handoffs/20261225-hsinchu-six-original-scopes/proof.json');
const raw={plains:require('../assets/village-precincts/2026-council-plains-10004.json'),mountain:require('../assets/village-precincts/2026-council-mountain-10004.json')};
const formal={plains:require('../assets/village-elections/2026-council-plains/10004.json'),mountain:require('../assets/village-elections/2026-council-mountain/10004.json')};
const core=require('../assets/history-2026.json');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const totals=rows=>{const out={};for(const r of rows){for(const [k,v] of Object.entries(r.statistics))out[k]=(out[k]||0)+v;for(const [id,num,v] of r.votes)out[id]=(out[id]||0)+v;}return out;};
const labelList=row=>row.originalLabels.join('').split(/[、，,]/).filter(Boolean);
const rejectOnMutation=(row,data)=>{const x=data.stations.find(y=>y.contestId===row.cid&&y.station===row.station);assert.ok(x);assert.equal(x.townOfficial,row.town);assert.deepEqual(labelList(x),row.labels);assert.deepEqual(x.originalLabels,row.rawLabelLines);assert.deepEqual(x.statistics,row.stats);assert.deepEqual(Object.fromEntries(x.votes.map(v=>[v[0],v[2]])),row.votes);
assert.ok(row.notice.ballot.includes(row.ballot==='plains'?'平地':'山地'));assert.equal(row.notice.town,row.town);
if(row.labels.length>1){assert.deepEqual(row.notice.indigenousVillage.split('\n').sort(),[...row.labels].sort());}else{assert.equal(row.cid,'council:10004:12');assert.equal(row.station,'0261');assert.deepEqual(row.labels,['北平里']);assert.equal(row.zeroOutside.length,1);assert.equal(row.zeroOutside[0].station,'0260');assert.match(row.zeroOutside[0].notice.notes,/山地原住民議員票移/);assert.doesNotMatch(row.zeroOutside[0].notice.notes,/平地/);}
for(const z of row.zeroOutside){const a=data.stations.find(y=>y.contestId===row.cid&&y.station===z.station);assert.ok(a);assert.deepEqual(a.statistics,z.statistics);assert.ok(Object.values(z.statistics).every(v=>v===0));assert.deepEqual(Object.fromEntries(a.votes.map(v=>[v[0],v[2]])),z.votes);assert.ok(Object.values(z.votes).every(v=>v===0));}
const related=data.stations.filter(y=>y.contestId===row.cid&&y.townOfficial===row.town&&labelList(y).some(n=>row.labels.includes(n)));assert.ok(related.every(y=>y.station===row.station||row.zeroOutside.some(z=>z.station===y.station)));
assert.equal(Object.values(row.votes).reduce((a,b)=>a+b,0),row.stats.valid_votes);assert.equal(row.stats.valid_votes+row.stats.invalid_votes,row.stats.ballots_cast);assert.ok(row.stats.registered_voters>=row.stats.ballots_cast);
};
test('six Hsinchu original scoped returns align with frozen workbook, official scope, and district/town parent',()=>{
 assert.equal(proof.sources.workbookSHA256,'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd');assert.equal(proof.sources.noticeSHA256,'82fb7f280c961b829e25e199c0c65ce95db3faced2928a3113b4f4ebe63fcfdf');
 assert.deepEqual(proof.summary,{newUnits:6,combined:5,villages:1,candidateCells:18,statisticCells:24,positiveVotes:12,electorate:31});
 for(const r of proof.rows){rejectOnMutation(r,raw[r.ballot]);const d=formal[r.ballot],u=d.units.find(y=>y.id===r.unitId);assert.ok(u);assert.deepEqual(u.statistics,r.stats);assert.deepEqual(Object.fromEntries(u.votes),r.votes);assert.deepEqual(u.stationIds,[r.station]);assert.deepEqual(u.printedVillageLabels,r.labels);assert.equal(u.sourceReportingKey,r.reportingKey);assert.equal(u.unitType,r.labels.length===1?'village':'combined');assert.equal(d.units.filter(y=>y.contestId===r.cid&&y.stationIds.includes(r.station)).length,1);
 const townTotal=totals(raw[r.ballot].stations.filter(y=>y.contestId===r.cid&&y.townOfficial===r.town));
 assert.deepEqual(townTotal,r.townRaw);assert.deepEqual(Object.fromEntries(core.rows.filter(y=>y.level==='town'&&y.town===u.town&&y.candidateId.startsWith(r.cid+':')).map(y=>[y.candidateId,y.votes])),r.townParentVotes);
 }
 for(const [ballot,cid] of [['plains','council:10004:12'],['mountain','council:10004:13']]){const z=core.contests.find(x=>x.contest_id===cid),total=totals(raw[ballot].stations.filter(x=>x.contestId===cid));assert.deepEqual(total,proof.parentChecks[cid].countyFormal);for(const k of K)assert.equal(total[k],z[k]);for(const c of core.candidacies.filter(y=>y.contest_id===cid))assert.equal(total[c.candidacy_id],c.votes);}
});
test('rejects altered source vote, split original combined scope, false outside-zero and cross-ballot inference',()=>{
 const r=proof.rows[0],clone=x=>JSON.parse(JSON.stringify(x));let bad=clone(r);bad.votes[Object.keys(bad.votes)[0]]=1;assert.throws(()=>rejectOnMutation(bad,raw.plains));
 bad=clone(r);bad.labels=['照門里'];assert.throws(()=>rejectOnMutation(bad,raw.plains));
 bad=clone(r);bad.zeroOutside[0].statistics.registered_voters=1;assert.throws(()=>rejectOnMutation(bad,raw.plains));
 bad=clone(proof.rows.find(x=>x.ballot==='plains'&&x.station==='0261'));bad.zeroOutside[0].notice.notes='平地/山地原住民議員票移至第0261號投開票所';assert.throws(()=>rejectOnMutation(bad,raw.plains));
 const source=clone(raw.plains);source.stations.push({...source.stations.find(x=>x.station==='0243'),station:'9999'});assert.throws(()=>rejectOnMutation(r,source));
});
