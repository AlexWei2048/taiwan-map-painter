'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),PRE='assets/village-precincts/2026-council-reporting-',FILE=PRE+'extension-820-yilan.json',PROOF='sources/villages/2026-yilan-original-scope-820/';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const GRAIN='original_printed_reporting_unit_not_legal_village_mapping',HEAD='f5113513a9ceed77a55081fd8029991249862925';
const H=x=>crypto.createHash('sha256').update(x).digest('hex'),sha=p=>H(fs.readFileSync(path.join(ROOT,p)));
const member=l=>l.join('').split(/[、，,]+/u).map(s=>s.trim()).filter(Boolean).sort();
const ids=x=>x.map(r=>r.station).sort();
const controls='sources/villages/2026-council-reporting-control-919-920.json';
function audit(read,previous) {
 const m=read(FILE),e=read(PROOF+'independent-scope-check.json');
 assert.equal(m.grain,GRAIN); assert.equal(m.researchHead,HEAD);assert.equal(m.researchPR,820);assert.equal(m.date,'2026-11-28');
 assert.equal(m.control.file,controls);assert.equal(m.control.sha256,sha(controls));
 assert.equal(e.notice.sha256,'7b603a8a02ba990ec96e9b2d3ff3f64315e83453fea916a5b7206a6f597c18d7');
 assert.equal(e.notice.number,'宜選一字第1153150117號');
 assert.deepEqual(Object.keys(m.evidence).sort(),['fixed-research-replay.json','independent-scope-check.json','official-queries.json.gz','signed-notice.pdf']);
 for(const [p,digest] of Object.entries(m.evidence))assert.equal(sha(PROOF+p),digest);
 assert.equal(sha(PROOF+'signed-notice.pdf'),e.notice.sha256);
 assert.deepEqual([m.newPrecinctVoteCells,m.newVillageVoteCells,m.newVillageMappings,m.newExactBoundaries,m.heldOtherOriginalZeros],[0,0,0,0,29]);
 const group={}, totals={rows:0,statisticsFields:0,stationRows:0,controls:0,zero:0,combined:0,noPriorPartial:0};
 const cMap=new Map(read(controls).contests.filter(c=>c.countyCode==='10002').map(c=>[c.contestId,c]));
 const proof=new Map(e.units.map(r=>[r.reportingKey,r]));assert.equal(e.units.length,6);assert.equal(proof.size,6);
 const allstats=Object.fromEntries(F.map(k=>[k,0]));
 assert.equal(m.files.length,2);
 const expected={plains:[2,132,134],mountain:[4,123,127]};
 for(const p of m.files){
  const b=p.ballot,k='10002:'+b; assert.ok(Object.hasOwn(expected,b)&&!Object.hasOwn(group,k));
  assert.equal(p.priorFile,PRE+'10002-'+b+'.json');assert.equal(p.file,PRE+'10002-'+b+'-820-original-expanded.json');
  assert.equal(p.priorSha256,sha(p.priorFile));assert.equal(p.sha256,sha(p.file));
  const a=read(p.priorFile),z=read(p.file),inc=z.units.slice(a.units.length),g=previous.groups[k];
  assert.deepEqual([p.increment,a.units.length,z.units.length],expected[b]);assert.equal(p.total,z.units.length);assert.equal(inc.length,p.increment);assert.equal(g.file,p.priorFile);assert.equal(g.rows,a.units.length);
  assert.deepEqual(z,{...a,units:[...a.units,...inc]});
  const seen=new Set(a.units.map(u=>u.reportingKey)),used=new Set(a.units.flatMap(u=>u.stationEvidence.map(s=>u.contestId+':'+s.station)));
  const extra={rows:0,statisticsFields:0,stationRows:0,controls:0,zero:0,combined:0,noPriorPartial:0};
  for(const u of inc){
   const c=cMap.get(u.contestId),q=proof.get(u.reportingKey);assert.ok(c&&q&&!seen.has(u.reportingKey));seen.add(u.reportingKey);
   assert.equal(u.reportingKey,H(JSON.stringify([m.date,u.contestId,u.townOfficial,u.originalMembers])).slice(0,24));
   assert.deepEqual([u.unitId,u.mappingNotProposed,u.boundaryNotProposed,u.researchPR,u.researchHead,u.scopeStatus,u.ballot,u.countyCode,u.electionDate],[null,true,true,820,HEAD,GRAIN,b,'10002',m.date]);
   assert.equal(u.workbookSha256,c.workbookSha256);assert.equal(c.ballot,b);assert.equal(q.contestId,u.contestId);assert.equal(q.town,u.townOfficial);assert.deepEqual(q.originalMembers,u.originalMembers);
   assert.equal(u.scopeType,u.originalMembers.length>1?'combined_original_village_labels':'original_single_village_reporting_unit');
   const raw=c.rows.filter(r=>r.town===u.townOfficial&&JSON.stringify(member(r.lines))===JSON.stringify(u.originalMembers));
   assert.deepEqual(ids(raw),ids(u.stationEvidence));assert.deepEqual(ids(raw),ids(q.proofs));
   const st=Object.fromEntries(F.map(x=>[x,0])),v={};
   for(const r of raw){
    const sk=u.contestId+':'+r.station;assert.ok(!used.has(sk));used.add(sk);
    assert.deepEqual(u.stationEvidence.find(x=>x.station===r.station),{station:r.station,rows:r.rows,sheet:r.sheet,originalLabelLines:r.lines});
    const pr=q.proofs.find(s=>s.station===r.station);assert.deepEqual(pr.ballotProfileMembers.slice().sort(),u.originalMembers);
    assert.deepEqual(pr.statistics,r.statistics);assert.deepEqual(pr.votes,r.votes);
    for(const x of ['officialCandidatePage','officialStatisticsPage']){assert.match(pr[x].url,/^https:\/\/vote\.cec\.gov\.tw\/2026-local\/zh-TW\//);assert.match(pr[x].sha256,/^[0-9a-f]{64}$/);}
    for(const x of F)st[x]+=r.statistics[x];
    for(const [x,t] of Object.entries(r.votes))v[x]=(v[x]??0)+t;
   }
   assert.deepEqual(st,u.statisticsAfter);assert.deepEqual(v,u.candidateVotesControlOnly);
   assert.equal(Object.values(v).reduce((a,b)=>a+b,0),st.valid_votes);assert.equal(st.valid_votes+st.invalid_votes,st.ballots_cast);assert.ok(st.registered_voters>=st.ballots_cast&&st.registered_voters>0);
   for(const x of F)allstats[x]+=st[x];
   extra.rows++;extra.statisticsFields+=4;extra.stationRows+=raw.length;extra.controls+=Object.keys(v).length;extra.combined+=+(u.originalMembers.length>1);extra.noPriorPartial++;
  }
  group[k]={...g,file:p.file};for(const k1 of Object.keys(extra)){totals[k1]+=extra[k1];group[k][k1]=(group[k][k1]??0)+extra[k1];}
 }
 assert.deepEqual(F.map(x=>allstats[x]),[30,19,18,1]);assert.deepEqual(totals,m.totals);
 assert.deepEqual(totals,{rows:6,statisticsFields:24,stationRows:7,controls:10,zero:0,combined:3,noPriorPartial:6});
 return {file:FILE,groups:group,...totals};
}
module.exports={audit,FILE};
