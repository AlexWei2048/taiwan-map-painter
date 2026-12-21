const fs=require('fs'),A=require('assert/strict'),root=require('path').resolve(__dirname,'../../..'),core=require(root+'/history-village-core.js'),rec=require(root+'/scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(p));
const main=read(root+'/assets/history-2026.json');
const mayor=read(root+'/assets/village-elections/2026-mayor-regional/10014.json');
const pairs=new Map(mayor.units.filter(u=>u.unitType==='village').map(u=>[u.townOfficial+'|'+u.nameOfficial,u]));
const checked=read(process.argv[2]);const mf=root+'/assets/village-elections/manifest.json';const manifest=read(mf);const out={};
for(const x of checked){
 const b=x.ballot,sample=x.accepted.length;
 A.equal(sample,139);A.equal(x.pending.length,0);
 const candidates=x.parents.map(([id])=>{const c=main.candidacies.find(y=>y.candidacy_id===id);A.ok(c);return{id,candidacyRef:id,contestId:c.contest_id,number:c.ballot_number,name:c.candidate_name,party:c.party_name,gender:c.gender,incumbent:c.incumbent_at_election,officialElected:c.elected_official};});
 const units=x.accepted.map(({vote:v,reporting:r})=>{
  const y=pairs.get(v.town+'|'+v.rawVillageLabel);
  A.ok(y);A.ok(v.memberVillages.length===1&&r.originalMembers.length===1&&r.stationEvidence.every(w=>w.originalLabelLines.length===1&&w.originalLabelLines[0]===v.rawVillageLabel));
  return {id:[v.electionDate,v.contestId,v.town,v.rawVillageLabel].join(':'),county:y.county,countyOfficial:y.countyOfficial,countyCode:y.countyCode,town:y.town,townOfficial:y.townOfficial,townCode:y.townCode,townCodeStatus:y.townCodeStatus,name:y.name,nameOfficial:y.nameOfficial,sourceCode:null,sourceCodeStatus:'not_in_source_pending',districtCode:v.contestId.split(':').at(-1),contestId:v.contestId,unitType:'village',statistics:r.statisticsAfter,votes:Object.entries(v.candidateVotes).sort(([a],[b])=>a.localeCompare(b)),sourceId:'806+820',sourceGrain:'original_single_village_reporting_unit',sourceReportingKey:r.reportingKey,candidateSource:{file:v.originalCsvFile,rows:v.originalCsvRows},verification:'source_and_parent_reconciled',boundaryStatus:'missing',comparability:'unverified'};
 });
 const url='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/65c5692c3902049fa936c4e6ec173a6e0a34f4b8/sources/history-expansion/research/2026-taitung-indigenous-council-village-reconciliation/village-original-votes-and-evidence.json.gz';
 const s={schemaVersion:1,year:2026,electionDate:'2026-11-28',nature:'regular',office:'council',ballot:b,countyCode:'10014',county:'台东县',mapRenderable:false,candidates,units,
   provenance:[{file:'village-original-votes-and-evidence.json.gz',url,access:'record',delivery:'official_source_reconciliation',researchPR:806},{file:'assets/village-precincts/2026-council-reporting-10014-'+b+'.json',access:'record',delivery:'official_source_reconciliation',researchPR:820}],
   verification:{cec:{status:'record',researchPRs:[820]},taiwanvotes:{status:'record',note:'不宣称与官方源独立；原村里及候选人逐格对账。'},nccu:{status:'unchecked'},decision:'保留原表逐村里分票种统计范围，仅发布表格候选；不认证法定投开票所涵盖范围、当届边界或跨年可比性。'}};
 A.deepEqual(core.validate(s),[]); const re=rec.reconcile(s);A.deepEqual(re.issues,[]);
 const votes=units.reduce((n,u)=>n+u.votes.length,0); A.equal(votes,b==='plains'?457:342);s.acceptance={researchPR:806,pairedReportingPR:820,sourceCommit:'65c5692c3902049fa936c4e6ec173a6e0a34f4b8',reviewer:'蛋卷',date:'2026-12-21',parentChecks:re.checks};
 const key='2026-council-'+b, shard='assets/village-elections/'+key+'/10014.json';const d=manifest.datasets.find(d=>d.id===key);A.ok(!d.counties.some(c=>c.code==='10014'));d.counties.push({code:'10014',name:'台东县',file:shard,units:139,villages:139,combined:0,unresolved:0,towns:new Set(units.map(u=>u.townCode)).size,sourceDeclaredVillageCount:null,expectedVillageCount:null});d.counties.sort((a,b)=>a.code.localeCompare(b.code));d.unitCount+=units.length;d.candidateVoteCells+=votes;d.parentChecks+=re.checks;d.coverage.includedCounties=d.counties.length;
 fs.writeFileSync(root+'/'+shard,JSON.stringify(s)+'\n');out[b]={units:units.length,votes,stats:units.length*4,checks:re.checks};
}
fs.writeFileSync(mf+'.new',JSON.stringify(manifest,null,2)+'\n');fs.renameSync(mf+'.new',mf);
console.log(out);
