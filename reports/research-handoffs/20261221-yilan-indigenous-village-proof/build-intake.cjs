'use strict';
const fs=require('node:fs'),A=require('node:assert/strict');
const R=p=>JSON.parse(fs.readFileSync(p)), P='reports/research-handoffs/20261221-yilan-indigenous-village-proof/';
const selected=R(P+'reconcile-result.json').matched, safe=new Set(R(P+'geometry-result.json').safeMapIds);
const official=R('assets/history-2026.json');
const census=R('assets/village-elections/2026-council-regional/10002.json');
const pairs=new Map(census.units.filter(u=>u.unitType==='village').map(u=>[JSON.stringify([u.townOfficial,u.nameOfficial]),u]));
const mf='assets/village-elections/manifest.json',manifest=R(mf);
const rec=require('../../../scripts/village-reconciliation.cjs'), Core=require('../../../history-village-core.js');
for(const ballot of ['plains','mountain']){
 const rows=selected.filter(x=>x.ballot===ballot),dataFile='assets/village-elections/2026-council-'+ballot+'/10002.json';
 const fixed=R('assets/village-precincts/2026-council-reporting-10002-'+ballot+'.json');
 const byKey=new Map(fixed.units.map(x=>[x.reportingKey,x]));
 const contests=new Set(rows.map(x=>x.contest)), unitCodes={};
 const candidates=official.candidacies.filter(c=>contests.has(c.contest_id)).map(c=>({id:c.candidacy_id,candidacyRef:c.candidacy_id,contestId:c.contest_id,number:c.ballot_number,name:c.candidate_name,party:c.party_name,gender:c.gender,incumbent:c.incumbent_at_election,officialElected:c.elected_official}));
 const units=rows.map(x=>{
  const t=pairs.get(JSON.stringify([x.town,x.name]));
  const p=byKey.get(x.reportingKey);A.ok(t&&p);A.deepEqual(p.originalMembers,[x.name]);A.equal(p.townOfficial,x.town);
  A.deepEqual(p.statisticsAfter,x.stats);A.deepEqual(p.candidateVotesControlOnly,Object.fromEntries(x.votes.map(([id,v])=>[id,v])));
  const id=['2026-11-28',x.contest,x.town,x.name].join(':');if(safe.has(x.refCode))unitCodes[id]=[x.refCode,t.name];
  return {id,county:t.county,countyOfficial:t.countyOfficial,countyCode:'10002',town:t.town,townOfficial:t.townOfficial,townCode:t.townCode,townCodeStatus:t.townCodeStatus,name:t.name,nameOfficial:t.nameOfficial,sourceCode:null,sourceCodeStatus:'not_in_source_pending',districtCode:x.contest.split(':').at(-1),contestId:x.contest,unitType:'village',statistics:x.stats,votes:x.votes.map(([id,v])=>[id,v]),sourceId:'807+820',sourceGrain:'original_single_village_reporting_unit',sourceReportingKey:x.reportingKey,candidateSource:{file:ballot==='plains'?'平地.csv':'山地.csv',rows:Object.fromEntries(x.votes.map(([id,v,row])=>[id,row]))},verification:'source_and_parent_reconciled',boundaryStatus:'missing',comparability:'unverified'};
 });
 const shard={schemaVersion:1,year:2026,electionDate:'2026-11-28',nature:'regular',office:'council',ballot,countyCode:'10002',county:'宜兰县',mapRenderable:false,candidates,units,
 provenance:[{file:P+'reconcile-result.json',access:'record',delivery:'official_source_reconciliation',researchPR:807},{file:'assets/village-precincts/2026-council-reporting-10002-'+ballot+'.json',access:'record',delivery:'official_source_reconciliation',researchPR:820}],
 verification:{cec:{status:'record',researchPRs:[820]},taiwanvotes:{status:'record',note:'固定原表逐字段核对；不视为独立选务统计源。'},nccu:{status:'not_listed'},decision:'仅收经独立复验的单村原印统计。选区和乡镇全量对账把未收入部分单列，并不把该分片合计当成全区票数。'},
 acceptance:{researchPR:807,pairedReportingPR:820,sourceCommit:'7f5df6a0cc62024431deef97d450a46dfbc3d7c8',partialCoverage:true},coverageScope:'yl807_'+ballot+'_verified_partial_villages',
 scopedReference:{kind:'yl807-'+ballot+'-nlsc-single-village',version:'nlsc-2026-11-26',date:'2026-11-26',sha256:'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',electionDayLegalBoundary:false,unitCodes}};
 A.deepEqual(Core.validate(shard),[]);const re=rec.reconcile(shard);A.deepEqual(re.issues,[]);shard.acceptance.parentChecks=re.checks;
 const ds=manifest.datasets.find(x=>x.id==='2026-council-'+ballot), old=ds.counties.find(x=>x.code==='10002');
 A.ok(!old);ds.counties.push({code:'10002',name:'宜兰县',file:dataFile,units:units.length,villages:units.length,combined:0,unresolved:0,towns:new Set(units.map(x=>x.townCode)).size,sourceDeclaredVillageCount:null,expectedVillageCount:null});
 ds.counties.sort((a,b)=>a.code.localeCompare(b.code));ds.unitCount+=units.length;ds.candidateVoteCells+=units.reduce((n,x)=>n+x.votes.length,0);ds.parentChecks+=re.checks;ds.coverage.includedCounties=ds.counties.length;
 fs.writeFileSync(dataFile,JSON.stringify(shard)+'\n');console.log([ballot,units.length,Object.keys(unitCodes).length,re.checks]);
}
fs.writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
