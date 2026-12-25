const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const s=read('assets/village-elections/1998-township-regional/09007.json');
const m=read('assets/village-elections/manifest.json');
const local=read('assets/history-local-1998.json');
const e=read('reports/research-handoffs/20261225-matsu1998-township-returns.json');
const C=require('../history-village-core.js');
const pins=[["matsu:1998:township:0001","介壽村","village",["介壽村"],[1215,855,826,29],[["1998-township:连江县:regional:南竿乡:1",388],["1998-township:连江县:regional:南竿乡:2",438]],["0001"],"連江縣南竿鄉介壽村"],["matsu:1998:township:0002","復興村、經澤村","combined",["復興村","經澤村"],[1053,836,807,29],[["1998-township:连江县:regional:南竿乡:1",411],["1998-township:连江县:regional:南竿乡:2",396]],["0002"],"連江縣南竿鄉復興村"],["matsu:1998:township:0003","清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村","combined",["清水村","仁愛村","津沙村","馬祖村","珠螺村","四維村"],[946,715,685,30],[["1998-township:连江县:regional:南竿乡:1",306],["1998-township:连江县:regional:南竿乡:2",379]],["0003"],"連江縣南竿鄉清水村"],["matsu:1998:township:0008","中柳村、樂華村","combined",["中柳村","樂華村"],[497,378,328,50],[["1998-township:连江县:regional:东引乡:1",328]],["0008"],"連江縣東引鄉中柳村"]];
function checkPinned(v){
 assert.deepEqual(v.units.map(u=>[u.id,u.nameOfficial,u.unitType,u.referenceMemberNames,Object.values(u.statistics),u.votes,u.stationIds,u.originalRepresentativeLabel]),pins);
 assert.deepEqual(v.units.map(u=>u.stationEvidence[0].printedVillageScope),pins.map(p=>p[3].join('、')));
 assert.ok(v.units.every(u=>u.stationEvidence[0].sourcePage===17&&u.stationEvidence[0].sourceDate==='1998-01-09'));
 assert.ok(v.provenance.some(p=>p.id==='matsunews-1998-01-09-page17'&&p.sha256==='3034277ecf2545fe141dcb232ab935b0c2b2b5ef1393d6ec2ba9099c120b9e56'));
 assert.deepEqual(C.validate(v),[]);
}
test('1998 Lienchiang township original scopes and counts replay',()=>{
 checkPinned(s);assert.equal(s.units.length,4);
 const townRows=e.sourceReplay.officialCountyReturn.towns;
 for(const [t,v,p] of townRows){
  const id='1998-township:连江县:regional:'+t;
  const formal=local.contests.find(c=>c.contest_id===id);
  assert.deepEqual(p,[formal.registered_voters,formal.ballots_cast,formal.valid_votes,formal.invalid_votes]);
  const c=local.candidacies.filter(c=>c.contest_id===id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
  assert.deepEqual(c.map(x=>x.votes),v);
  const units=s.units.filter(u=>u.contestId===id);
  if(['北竿乡','莒光乡'].includes(t)){assert.equal(units.length,0);continue;}
  assert.deepEqual(units.reduce((z,u)=>z.map((n,i)=>n+u.votes[i][1]),v.map(()=>0)),v);
  assert.deepEqual(units.reduce((z,u)=>z.map((n,i)=>n+Object.values(u.statistics)[i]),[0,0,0,0]),p);
 }
 assert.deepEqual(s.coverage.remainingTowns,['北竿乡','莒光乡']);
 assert.equal(s.units.filter(u=>u.unitType==='combined').length,3);
 assert.equal(s.units.flatMap(u=>u.referenceMemberNames).length,11);
 assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),7);
 assert.equal(e.delta.votingStatistics,16);
 const d=m.datasets.find(d=>d.id==='1998-township-regional');
 assert.deepEqual(d.counties.filter(c=>c.code==='09007'),[{code:'09007',name:'连江县',file:'assets/village-elections/1998-township-regional/09007.json',units:4,villages:1,combined:3,unresolved:0,towns:2,coverage:'partial'}]);
 assert.equal(d.unitCount,5785);assert.equal(d.candidateVoteCells,15638);
});
test('reject shifted vote, misreported single village, unsupported scope or source',()=>{
 const bad=mut=>{const v=structuredClone(s);mut(v);assert.throws(()=>checkPinned(v));};
 bad(v=>{v.units[0].votes[0][1]++;v.units[0].votes[1][1]--;});
 bad(v=>v.units[1].unitType='village');
 bad(v=>v.units[2].referenceMemberNames.pop());
 bad(v=>v.units[0].statistics.registered_voters++);
 bad(v=>v.units[3].stationEvidence[0].sourcePage=16);
 bad(v=>v.provenance.find(p=>p.id==='matsunews-1998-01-09-page17').sha256='bad');
 bad(v=>v.units[3].originalRepresentativeLabel='連江縣東引鄉樂華村');
});
