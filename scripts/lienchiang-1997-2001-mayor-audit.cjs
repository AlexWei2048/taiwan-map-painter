'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const dir='reports/research-handoffs/20261223-1997-2001-lienchiang-mayor/',pins={'1997-profiles-D.json':'e788875694f8e00868f90ec5688220c429b6540e49086c79937e77db4a5f527b','1997-tickets-D.json':'1e3f59056f02ee09aba6fe976f9ecfa6ef2c3503d6e599077548cc22c4e1a782','2001-profiles-D.json':'183956fe647851963c844ec057c40e94096b84331013c8d601fd69cdbb0a203e','2001-tickets-D.json':'85401ee51438196d379ea30502193c2020db9aea73e0c70eb7de7d5aa4bc097a','evidence.json':'686c91437c3cae0f395e3987eb5b3a1a0405de60712f23270e6f72e8449e6425','previous-1997.json':'6868a46a52d367b3bc7b8993e5d32d1e33e09d12896f00fa0f9babfa8664d8f4','previous-2001.json':'9ba34c2b700e2946463df50570b9cc2cff27ece2f937c8af3e1cfe34ce24eedb','proof-1.pdf':'bf0de69ae6df69d7b0d372b0aa340a2df47bf41190be31123ac56cccd6184040','proof97-59.pdf':'84dc54b0674644221d4f8445cbb3ed90a07cff724100a9dd07d5559e99d5c721'};
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],cecFields=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];
function audit(read,s,reconcile){
 let checks=0;const eq=(a,b)=>{A.deepEqual(a,b);checks++},ok=a=>{A.ok(a);checks++};
 for(const [f,h] of Object.entries(pins))eq(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',dir+f))).digest('hex'),h);
 const y=s.year,n=y===1997?7:9,old=read(dir+'previous-'+y+'.json'),ev=read(dir+'evidence.json')[y],rows=read(dir+y+'-tickets-D.json')['09_007_00_000_0000'],profiles=read(dir+y+'-profiles-D.json')['09_007_00_000_0000'],ds=read('assets/history-local-'+y+'.json'),con=ds.contests.find(x=>x.election_id===y+'-mayor'&&x.county_name==='连江县'),cs=ds.candidacies.filter(x=>x.contest_id===con.contest_id);
 eq([s.year,s.electionDate,s.office,s.ballot,s.nature,s.countyCode,s.county,s.coverageScope,s.mapRenderable],[y,y===1997?'1997-11-29':'2001-12-01','mayor','regional','regular','09007','连江县','matsu1997_2001_mayor_station_scope_corrected',false]);ok([1997,2001].includes(y));eq(s.candidates,old.candidates);eq(s.units.length,n);eq(s.coverage,{status:'complete',sourceUnits:n,includedUnits:n,remainingTowns:[]});
 const seen=new Set(),url='https://client.matsu.idv.tw/literature/matsunews/'+(y===1997?'1997_11.pdf#page=59':'2001_12.pdf#page=1');
 for(let i=0;i<n;i++){
  const u=s.units[i],e=ev[i],station=String(i+1).padStart(4,'0'),name=e.paperScopeAsPrinted.split('、').map(x=>x+'村').join('、');eq(u.nameOfficial,name);eq(u.originalReportingName,name);eq(u.votes.map(x=>x[1]),e.votes);eq(fields.map(k=>u.statistics[k]),e.statistics);eq(u.unitType,name.includes('、')?'combined':'village');eq(u.sourceGrain,'explicit_station_village_mapping');eq(u.stationIds,[station]);eq(u.sourceRows,[i+1]);eq(u.stationEvidence,[{id:station,mappingSheetRow:i+1,sourceFile:url,sourceDate:y===1997?'1997-11-30':'2001-12-01',sourcePage:y===1997?59:1,printedVillageScope:name}]);
  if(e.priorId){const p=old.units.find(x=>x.id===e.priorId);eq(u.id,p.id);eq(u.votes,p.votes);eq(u.statistics,p.statistics);eq(u.originalElectronicName,p.nameOfficial);}
  else {const ns=e.nccuStats;eq(ns['里'],ns['鄉鎮']+u.originalElectronicName);eq(e.nccuVotes.map(x=>Number(x['里_得票數'])),e.votes);eq(e.taiwanVotes.map(x=>Number(x['得票數'])),e.votes);eq([ns['里_選舉人數'],ns['里_投票數'],ns['里_有效票數']].map(Number),e.statistics.slice(0,3));eq(u.invalidVotesBasis,ns['里_無效票數']==='--'?'derived_from_printed_cast_minus_valid':'printed');eq(e.statistics[3],ns['里_無效票數']==='--'?Number(ns['里_投票數'])-Number(ns['里_有效票數']):Number(ns['里_無效票數']));}
  for(const c of u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode]){ok(!seen.has(c));seen.add(c);}
 }
 eq(seen.size,22);
 for(const t of new Set(s.units.map(u=>u.town))){
  const us=s.units.filter(u=>u.town===t),p=ds.townProfiles.find(x=>x.office==='mayor'&&x.county===s.county&&x.town===t),d=profiles.find(x=>x.dept_code===us[0].townCode.slice(-3));eq(fields.map(k=>us.reduce((n,u)=>n+u.statistics[k],0)),fields.map(k=>p[k]));eq(fields.map(k=>us.reduce((n,u)=>n+u.statistics[k],0)),cecFields.map(k=>d[k]));
  for(const c of s.candidates){const n=us.reduce((n,u)=>n+u.votes.find(x=>x[0]===c.id)[1],0);eq(n,rows.find(x=>x.dept_code===d.dept_code&&String(x.cand_no)===c.number).ticket_num);eq(n,ds.rows.find(x=>x.type==='mayor'&&x.level==='town'&&x.county===s.county&&x.town===t&&String(x.number)===c.number).votes);}
 }
 eq(fields.map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),fields.map(k=>con[k]));
 for(const c of cs)eq(s.units.reduce((n,u)=>n+u.votes.find(x=>x[0]===c.candidacy_id)[1],0),c.votes);
 const prior=reconcile(old);eq(prior.issues,[]);ok(prior.checks>0);
 const plan=C.shardGeometrySelection(read('assets/village-geography.json'),s),g=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json');eq(C.validate(s),[]);eq(plan.status,'historical_reference');eq(plan.exactElectionDayBoundary,false);eq(C.shardReferenceMatches(s,g).size,y===1997?0:3);eq(C.shardCombinedReferences(s,g).size,y===1997?6:5);return {checks:checks+prior.checks,issues:[]};
}
module.exports={audit};
