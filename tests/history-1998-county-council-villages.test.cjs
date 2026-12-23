const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1998 county council regional and indigenous ballots bind distinct candidate rosters and direct same-day historical reference geometry',()=>{
 const m=read('assets/village-elections/manifest.json'),reg=read('assets/village-geography.json');
 for(const [ballot,groups,votes,maps,n]of [['regional',6374,91936,2360,23],['plains',3138,12142,904,9],['mountain',3800,9329,1449,12]]){
  const d=m.datasets.find(x=>x.id==='1998-council-'+ballot);const countyEntries=d.counties.filter(e=>!['63000','64000'].includes(e.code));assert.equal(countyEntries.length,n);let u=0,v=0,g=0;
  for(const e of countyEntries){const s=read(e.file);assert.deepEqual(C.validate(s),[]);u+=s.units.length;v+=s.units.reduce((n,x)=>n+x.votes.length,0);for(const x of s.units)assert.ok(x.votes.every(([id])=>id.startsWith(x.contestId+':')));const p=C.shardGeometrySelection(reg,s),expected=Object.keys(s.historicalReferenceScope.unitCodes).length;if(expected){assert.equal(p.status,'historical_reference');assert.equal(p.exactElectionDayBoundary,false);const mm=originalReferenceMatches(C,s,p.files.flatMap(read));assert.equal(mm.size,expected);g+=mm.size;}else assert.equal(p.status,'boundary_pending')}
  assert.deepEqual([u,v,g],[groups,votes,maps]);
 }
 const e=read('reports/research-handoffs/20261222-1998-county-council/tv-reconciliation.json');assert.equal(e.nameVariants.length,12);assert.equal(e.bad.length,0);assert.equal(e.counts['regional:voteCells'],91936);
});
test('1998 original partial fields stay unknown, exact candidate zeros never become a leading party or fabricated valid votes',()=>{
 const m=read('assets/village-elections/manifest.json');let missing=0,partial=0,known=0,zeroUnknown=0;
 for(const d of m.datasets.filter(d=>d.id.startsWith('1998-council-')))for(const e of d.counties){const s=read(e.file);for(const u of s.units){
  if(u.statisticsCoverage!=='partial_original')continue;partial++;missing+=u.missingStatisticsFields.length;known+=Object.values(u.statistics).filter(Number.isSafeInteger).length;
  assert.deepEqual(u.missingStatisticsFields,Object.keys(u.statistics).filter(k=>u.statistics[k]===null));
  if(u.statistics.valid_votes===null){zeroUnknown++;assert.equal(u.votes.reduce((n,x)=>n+x[1],0),0);const r=C.result(u,s.candidates);assert.equal(r.validRate,null);assert.equal(r.leaders.length,0);assert.ok(['ineligible','zero-candidate-votes'].includes(r.status));assert.equal(C.summary([r]).valid_votes,null);}
 }}
 assert.deepEqual([partial,missing,zeroUnknown],[3065,10915,3062]);
 const s=read('assets/village-elections/1998-council-plains/10001.json'),u=s.units.find(u=>u.statistics.valid_votes===null);
 assert.ok(u);const x={...s,units:[structuredClone(u)]};assert.deepEqual(C.validate(x),[]);x.units[0].votes[0][1]=1;assert.notDeepEqual(C.validate(x),[]);x.units[0].votes[0][1]=0;x.year=1997;assert.notDeepEqual(C.validate(x),[]);
});
