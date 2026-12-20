'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const FILE='assets/village-precincts/2026-council-reporting-extension-828.json';
const KEY='67000:mountain',CID='council:67000:13',DATE='2026-11-28';
const GRAIN='original_printed_reporting_unit_not_legal_village_mapping';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',p))).digest('hex');
const labels=s=>s.split(/[、，,]/).map(x=>x.trim()).filter(Boolean).sort();
const group=u=>JSON.stringify([u.contestId,u.townOfficial,[...u.originalMembers].sort()]);
function audit(read,prior){
 const m=read(FILE),r=read(m.evidence),oldGroup=prior.groups[KEY];
 assert.equal(m.baseFile,oldGroup.file);assert.equal(m.oldRows,oldGroup.rows);
 assert.equal(hash(m.baseFile),m.baseSha256);assert.equal(hash(m.file),m.sha256);assert.equal(hash(m.evidence),m.evidenceSha256);
 for(const k of ['researchPR','researchHead','baselineMain'])assert.equal(m[k],r[k]);
 assert.equal(m.researchPR,828);assert.equal(m.date,DATE);assert.equal(m.grain,GRAIN);
 for(const k of ['newVotes','newVillageMappings','newBoundaries']){assert.equal(m[k],0);assert.equal(r[k],0);}
 assert.equal(r.originalRowsReplayed,1563);assert.equal(r.newPrintedGroups,1);assert.equal(r.newPrintedStatisticsFields,4);
 assert.equal(r.priorPrintedSha256,m.baseSha256);
 const old=read(m.baseFile),now=read(m.file);
 assert.deepEqual({...now,units:now.units.slice(0,m.oldRows)},old);
 assert.equal(m.addedRows,1);assert.equal(m.newRows,m.oldRows+1);assert.equal(now.units.length,m.newRows);
 const u=now.units.at(-1);assert.deepEqual(u,r.addition);
 assert.equal(u.countyCode,'67000');assert.equal(u.ballot,'mountain');assert.equal(u.contestId,CID);assert.equal(u.electionDate,DATE);
 assert.equal(u.townOfficial,'西港區');assert.deepEqual(u.originalMembers,['後營里','檨林里']);
 assert.equal(u.scopeStatus,GRAIN);assert.equal(u.scopeType,'original_composite_reporting_unit');
 assert.equal(u.unitId,null);assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);
 assert.deepEqual(u.targetFields,F);assert.equal(u.reportingKey,r.reportingKey);
 assert.equal(u.priorPartialStatistics,null);assert.equal(u.fullyMappedStatisticsBefore,null);
 assert.ok(!old.units.some(o=>group(o)===group(u)||o.contestId===CID&&o.stationEvidence.some(e=>e.station==='0359')));
 const control='assets/village-precincts/2026-council-mountain.json';
 // The formal stations are controls only; do not combine totals across grains.
 assert.equal(hash(control),r.stationSha256);
 const eligible=read(control).stations.filter(s=>s.contestId===CID&&s.townOfficial===u.townOfficial&&JSON.stringify(labels(s.originalVillageLabel))===JSON.stringify([...u.originalMembers].sort()));
 assert.deepEqual(eligible.map(s=>s.station),['0359']);const [st]=eligible;
 const [e]=u.stationEvidence;assert.equal(u.stationEvidence.length,1);assert.equal(e.station,st.station);
 assert.deepEqual([e.sheet,e.rows,e.originalLabelLines.join('')],[st.sourceSheet,[st.sourceRow,...st.continuationRows],st.originalVillageLabel]);
 assert.equal(st.unitId,null);assert.deepEqual(st.statistics,u.statisticsAfter);
 assert.deepEqual(Object.fromEntries(st.votes.map(v=>[v[0],v[2]])),u.candidateVotesControlOnly);
 const f=u.statisticsAfter;assert.ok(Object.values(f).every(x=>Number.isSafeInteger(x)&&x>=0));
 assert.equal(Object.values(u.candidateVotesControlOnly).reduce((a,b)=>a+b,0),f.valid_votes);
 assert.equal(f.valid_votes+f.invalid_votes,f.ballots_cast);assert.ok(f.ballots_cast<=f.registered_voters);
 const ds=read('assets/village-elections/manifest.json').datasets.find(d=>d.id==='2026-council-mountain');
 assert.ok(ds);
 const entries=ds.counties.filter(c=>c.code==='67000');
 assert.ok(entries.length<=1,'duplicate formal village county');const [formal]=entries;
 if(formal){
  const scoped=require('./council-reporting-tainan-798-mountain-audit.cjs');
  assert.equal(formal.file,scoped.dataFile);
  const result=scoped.audit(read,read(formal.file),read('assets/history-2026.json'));
  assert.equal(result.archiveOnlyGroups,125);
 }
 const delta={rows:1,statisticsFields:4,stationRows:1,controls:2,zero:0,combined:1,noPriorPartial:1};
 return {file:FILE,...delta,groups:{[KEY]:{...oldGroup,file:m.file,...Object.fromEntries(Object.entries(delta).map(([k,n])=>[k,(oldGroup[k]||0)+n]))}}};
}
module.exports={audit};
