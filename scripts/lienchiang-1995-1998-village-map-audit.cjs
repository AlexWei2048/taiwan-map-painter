'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const dir='reports/research-handoffs/20261222-1995-1998-lienchiang-region/';
const pins={'previous-1995.json':'bc65b933c273fe47cf8e668571a725b29377798d6581f8e1a885d6ce7375cec9','previous-1998.json':'2bd205a87b51fc5408594e38a03ff696b321ac22b1430d7b1bdce26888caaae9','pr118-evidence.json':'af84a48a3bd6c018a7b3c31d93f9221376c3b1de27c0b24e1665321d64803db7','proof1995-5.pdf':'614b5541c7249f6ad913e5801b8b6c12062a117c421c24afb4b22e284904b5dd','proof1998-11.pdf':'98dac02dd668b5ce853e24c5ee4ff4b13711bea991ccec0f57e1f05f8f1e6b50'};
const raw95=['介壽村、復興村、經澤村','清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村','塘岐村、后沃村、橋仔村','白沙村、坂里村、芹壁村','青帆村、田沃村、西坵村','大坪村、福正村','中柳村、樂華村'];
const raw98=['介壽村','復興村、經澤村',...raw95.slice(1)];
function audit(read,s,reconcile){
 let checks=0;const eq=(a,b)=>{A.deepEqual(a,b);checks++};const ok=a=>{A.ok(a);checks++};
 for(const [f,h] of Object.entries(pins))eq(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',dir+f))).digest('hex'),h);
 ok([1995,1998].includes(s.year));const y=s.year,source=read(dir+'pr118-evidence.json'),pr=source['lienchiang'+y],old=read(dir+'previous-'+y+'.json'),raw=y===1995?raw95:raw98;
 eq([s.year,s.electionDate,s.office,s.ballot,s.nature,s.countyCode,s.county,s.coverageScope,s.mapRenderable],[y,y===1995?'1995-12-02':'1998-12-05','legislative','regional','regular','09007','连江县','matsu1995_1998_official_station_scope_corrected',false]);
 eq(s.candidates,old.candidates);eq(s.units.length,raw.length);eq(pr.rows.length,raw.length);
 eq(s.coverage,{status:'complete',includedOriginalUnits:raw.length,excludedOriginalUnits:0,remainingTowns:[],individualVillages:y===1995?0:1,combinedGroups:7,coveredVillages:22});
 for(let i=0;i<raw.length;i++){
  const u=s.units[i],p=old.units[i],v=pr.rows[i],station=String(i+1).padStart(4,'0');
  eq([u.id,u.county,u.countyOfficial,u.countyCode,u.town,u.townOfficial,u.townCode,u.districtCode,u.contestId,u.sourceCode,u.originalReportingCode,u.originalReportingKey],[p.id,p.county,p.countyOfficial,p.countyCode,p.town,p.townOfficial,p.townCode,p.districtCode,p.contestId,p.sourceCode,p.originalReportingCode,p.originalReportingKey]);
  eq(u.originalElectronicName,p.nameOfficial);eq(u.votes,p.votes);eq(u.statistics,p.statistics);eq(u.votes.map(x=>x[1]),v.regionalCandidateVotes);
  eq(u.originalReportingName,raw[i]);eq(u.nameOfficial,y===1998?raw[i].replace('經澤村','福澳村'):raw[i]);
  eq(u.unitType,raw[i].includes('、')?'combined':'village');eq(u.sourceGrain,'explicit_station_village_mapping');eq(u.stationIds,[station]);eq(u.sourceRows,[i+1]);
  eq(u.stationEvidence,[{id:station,mappingSheetRow:i+1,sourceFile:source.sources['m'+y].url,sourceDate:y===1995?'1995-12-03':'1998-12-06',sourcePage:source.sources['m'+y].pdfPages[0],printedVillageScope:raw[i]}]);
  // Paper's 1995 mixed vote statistics contain one separate plains ballot and printed subtotal error;
  // retain original formal regional statistics, explicitly verified in old audit below.
  if(y===1998)eq(Object.values(u.statistics),[v.electorate,v.ballots,v.regionalCandidateVotes[0],v.invalidPrinted]);
  else if(i===0){eq(v.regionalValidPrinted,1285);eq(v.plainsCandidate4VotesPrinted,1);eq(Object.values(u.statistics),[1508,1315,1297,18]);}
  else eq(Object.values(u.statistics),[v.mixedElectorate,v.mixedBallots,v.regionalCandidateVotes.reduce((n,q)=>n+q,0),v.invalidPrinted]);
 }
 const prior=reconcile(old);eq(prior.issues,[]);ok(prior.checks>0);
 const registry=read('assets/village-geography.json'),geometry=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json');
 eq(C.validate(s),[]);const plan=C.shardGeometrySelection(registry,s);eq(plan.status,'historical_reference');eq(plan.exactElectionDayBoundary,false);
 eq(C.shardReferenceMatches(s,geometry).size,y===1995?0:1);eq(C.shardCombinedReferences(s,geometry).size,6);
 return {checks:checks+prior.checks,issues:[]};
}
module.exports={audit};
