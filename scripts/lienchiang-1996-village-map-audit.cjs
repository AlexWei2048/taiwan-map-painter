'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const dir='reports/research-handoffs/20261223-1996-lienchiang-national/';
const pins={'previous-president.json':'9b1cf7a518663aa6e142f9d223b103e4b313b17ab5b4ee90908c640a0541e549','previous-national-assembly.json':'c33d4dd58eaa23160409b28c77bc7deccfcdc41ac3ce4b9de948e934d0cf7bf4','pr119-evidence.json':'e7cb26d9090f88e5c870c6074ea8f91fdc592e3a172083ea8ecc8ba18828dedc','proof-47.pdf':'f7fdb3f3813bb18b4e40df3f99a6ab392c1ad953f6c195b234dfdd21635fa427'};
const names=['介壽村、復興村、經澤村','清水村、仁愛村、津沙村、馬祖村、珠螺村、四維村','塘岐村、后沃村、橋仔村','白沙村、坂里村、芹壁村','青帆村、田沃村、西坵村','大坪村、福正村','中柳村、樂華村'];
const pv=[[180,458,14,509],[85,234,10,195],[40,177,7,114],[10,80,2,51],[13,46,0,40],[1,42,0,19],[27,184,2,85]],ps=[[1575,1175,1161,14],[739,537,524,13],[525,344,338,6],[240,149,143,6],[236,106,99,7],[152,64,62,2],[428,303,298,5]];
function audit(read,s,reconcile){
 let checks=0;const eq=(a,b)=>{A.deepEqual(a,b);checks++},ok=a=>{A.ok(a);checks++};
 for(const [f,h] of Object.entries(pins))eq(crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',dir+f))).digest('hex'),h);
 ok(['president','national-assembly'].includes(s.office));const old=read(dir+'previous-'+s.office+'.json'),proof=read(dir+'pr119-evidence.json'),p=proof.sources.m96,assembly=proof.assembly1996.rows;
 eq([s.year,s.electionDate,s.ballot,s.nature,s.countyCode,s.county,s.coverageScope,s.mapRenderable],[1996,'1996-03-23','regional','regular','09007','连江县','matsu1996_official_station_scope_corrected',false]);
 eq(s.candidates,old.candidates);eq(s.units.length,7);
 eq(s.coverage,{status:'complete',includedOriginalUnits:7,excludedOriginalUnits:0,remainingTowns:[],individualVillages:0,combinedGroups:7,coveredVillages:22});
 const seen=new Set();
 for(let i=0;i<7;i++){
  const u=s.units[i],v=old.units[i],station=String(i+1).padStart(4,'0');
  for(const k of ['id','county','countyOfficial','countyCode','town','townOfficial','townCode','contestId','districtCode','sourceCode','originalReportingKey','invalidVotesBasis','derivedVoteZeros','votes','statistics'])eq(u[k],v[k]);
  eq(u.originalElectronicName,v.nameOfficial);eq(u.nameOfficial,names[i]);eq(u.originalReportingName,names[i]);eq(u.unitType,'combined');eq(u.sourceGrain,'explicit_station_village_mapping');
  eq(u.votes.map(x=>x[1]),s.office==='president'?pv[i]:assembly[i].votes);eq(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]),s.office==='president'?ps[i]:assembly[i].statistics);
  eq(u.stationIds,[station]);eq(u.sourceRows,[i+1]);eq(u.stationEvidence,[{id:station,mappingSheetRow:i+1,sourceFile:p.url,sourceDate:'1996-03-24',sourcePage:47,printedVillageScope:names[i]}]);
  eq(u.referenceMemberNames,names[i].replace('經澤村','福沃村').split('、'));
  for(const code of u.historicalHouseholdMemberCodes){ok(!seen.has(code));seen.add(code);}
 }
 eq(seen.size,22);ok(s.provenance.some(x=>x.url===p.url&&x.sha256===p.sha256&&x.sourcePR===119));
 eq(C.validate(s),[]);const registry=read('assets/village-geography.json'),geom=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),plan=C.shardGeometrySelection(registry,s);
 eq(plan.status,'historical_reference');eq(plan.exactElectionDayBoundary,false);eq(C.shardReferenceMatches(s,geom).size,0);eq(C.shardCombinedReferences(s,geom).size,6);
 const prior=reconcile(old);eq(prior.issues,[]);ok(prior.checks>0);return {checks:checks+prior.checks,issues:[]};
}
module.exports={audit};
