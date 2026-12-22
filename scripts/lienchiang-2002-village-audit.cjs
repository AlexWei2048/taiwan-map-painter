'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir='reports/research-handoffs/20261222-2002-lienchiang-local/';
const pins={
  "paper-replayed-groups.json": "e0a31aab793d7b4ecfd2d2d9e2355d3e4aa06ca77a41d58c4d61ad7ac3c75d39",
  "crosscheck-extract.json": "94ffd620551cc767b3b25c0bc1dfb2297c0a5b044ffbade5de01ef0d577f5fb4",
  "tickets-T.json": "14eaa637c834f42720e0ce41e6be5de62a966146e28b6d6a1aa5db6334dafbfe",
  "tickets-L.json": "abfc05f63b34aa8692e59db13f47df8be6f4eae8c1a6df9e1a83218219fa9f17",
  "tickets-D.json": "35d4b5d4fb9516870da6c6157a1561432a0a95163dccc59b4ac7ffdbd4e8b994",
  "profiles-D.json": "6ee05b65b1457e1b7d56f03d1602def800bc8269c12f87fbf1123581326b4304",
  "chief-tickets-T.json": "f99e63ecd94c90bcc0f2b8c28bfa62dd75829447607abf6248a303cbd0517125",
  "chief-tickets-D.json": "a74a59c7896ebd543d0fd12cd87a67ade17179d849738367d19b27159a00b6c1",
  "chief-profiles-D.json": "0c00f67645ab8dfc618fc847d127d9addaef838988f2f556eae08dbe552ac2cc",
  "council-tv.csv": "e464cb672e066e18a592f154f26e00a20da8d3ea917180b5dfc1a66dd5f54ed4",
  "proof-50.pdf": "9616103bc167230702d412f953c04ce8ab44892a2f337e4caa8a2e307b33e93d",
  "proof-52.pdf": "ace2d404ad4097fe9253790dd8d092fee9ba44e3420e84350143e21f9026e97d"
};
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],rawFields=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];
const scopeCodes=[
 ['09007010001'],['09007010002','09007010003'],['09007010004','09007010005','09007010006','09007010007','09007010008','09007010009'],
 ['09007020001','09007020002','09007020003'],['09007020005','09007020006','09007020004'],['09007030001','09007030002','09007030003'],['09007030005','09007030004'],['09007040001','09007040002']
];
function audit(read,s,formal,root=path.resolve(__dirname,'..')){
 let checks=0;const eq=(a,b)=>{A.deepEqual(a,b);checks++},ok=a=>{A.ok(a);checks++};
 const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(root,p))).digest('hex');
 for(const [file,h] of Object.entries(pins))eq(hash(dir+file),h);
 eq(hash('assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),'9ccd249742497dd5f4adfc930b47577a6001a804a400cac879768e5ccd4f55d1');
 const C=require('../history-village-core.js');
 eq([s.year,s.electionDate,s.ballot,s.nature,s.countyCode,s.county,s.coverageScope,s.mapRenderable],[2002,'2002-01-26','regional','regular','09007','连江县','matsu2002_official_station_scope_corrected',false]);
 ok(['township','council'].includes(s.office));eq(s.coverage,{status:'complete',includedOriginalUnits:8,excludedOriginalUnits:0,remainingTowns:[],individualVillages:1,combinedGroups:7,coveredVillages:22});
 const o=s.office,prefix=o==='township'?'chief-':'',groups=read(dir+'paper-replayed-groups.json')[o],cross=read(dir+'crosscheck-extract.json');
 const flat=f=>Object.values(read(dir+f)).flat();
 const T=flat(prefix+'tickets-T.json'),D=flat(prefix+'tickets-D.json'),P=flat(prefix+'profiles-D.json'),L=o==='council'?flat('tickets-L.json'):null;
 const registry=read('assets/village-geography.json'),geometry=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json');
 const units=new Map(s.units.map(u=>[u.stationIds?.[0],u])),cs=new Map(s.candidates.map(c=>[c.id,c]));
 eq([s.units.length,units.size,groups.length,cross[o].length],[8,8,8,8]);
 const towns=['','南竿乡','北竿乡','莒光乡','东引乡'],roll=new Map(),seen=new Set(),single=[],combined=[];
 const ticket=rows=>Object.fromEntries(rows.map(r=>[String(r.cand_no),r.ticket_num]));
 const pbase='2002-'+o+':连江县:regional:';
 for(const c of s.candidates){
  const f=formal.candidacies.find(x=>x.candidacy_id===c.id);ok(f);
  eq([c.contestId,c.candidacyRef,c.number,c.name,c.nameOfficial,c.party,c.officialElected,c.gender,c.incumbent],[f.contest_id,f.candidacy_id,f.ballot_number,f.candidate_name,f.candidate_name_official,f.party_name,f.elected_official,f.gender,f.incumbent_at_election]);
 }
 eq(cs.size,formal.candidacies.filter(c=>c.contest_id.startsWith(pbase)).length);
 for(const g of groups){
  const i=g.station,j=g.contest,n=String(i).padStart(4,'0'),u=units.get(n),r=T.filter(x=>x.tbox_no===n),t=r[0];
  ok(u&&t);
  const cid=pbase+(o==='council'?'第'+j+'选举区':towns[j]);
  const canonical=g.nameOriginal.replace('福澳村','福沃村').replace('后澳村','后沃村').replace('田澳村','田沃村'),key=[t.prv_code,t.city_code,t.area_code,t.dept_code,t.li_code].join(':');
  eq([u.id,u.county,u.countyCode,u.town,u.townOfficial,u.townCode,u.nameOfficial,u.originalReportingName,u.unitType,u.contestId,u.districtCode,u.sourceCode,u.stationIds,u.sourceRows],[key,'连江县','09007',towns[j],g.town,'090070'+j+'0',canonical,g.nameOriginal,g.unitType,cid,t.area_code,null,[n],[i]]);
  eq(u.sourceGrain,'explicit_station_village_mapping');
  eq(u.stationEvidence,[{id:n,mappingSheetRow:i,sourceFile:'https://client.matsu.idv.tw/literature/matsunews/2002_01.pdf#page=50',sourceDate:'2002-01-26',sourcePage:50,printedVillageScope:g.nameOriginal}]);
  eq(u.statistics,g.statistics);eq(ticket(r),g.votes);eq(Object.fromEntries(u.votes.map(([id,v])=>[cs.get(id)?.number,v])),g.votes);ok(u.votes.every(([id])=>cs.get(id)?.contestId===cid));
  const nccu=cross[o][i-1];eq(nccu.station,i);eq(nccu.votes,g.votes);eq(nccu.statistics,g.statistics);
  if(o==='council'){
   eq(ticket(L.filter(x=>x.li_code===n&&x.dept_code===t.dept_code)),g.votes);
   const label=g.nameOriginal.split('、')[0].replace('塘岐','塘歧').replace('坂里','板里');
   eq(Object.fromEntries(cross.councilTV.filter(x=>x.town===g.town&&x.label===label).map(x=>[x.number,x.votes])),g.votes);
  }
  const codes=scopeCodes[i-1];
  ok(codes.every(c=>c.startsWith(u.townCode)&&!seen.has(c)));codes.forEach(c=>seen.add(c));
  const m=s.historicalReferenceScope;
  if(i===1){eq(u.historicalHouseholdVillageCode,codes[0]);eq(m.unitCodes[u.id],codes[0]);single.push(u.id);}
  else {eq(u.historicalHouseholdMemberCodes,codes);if(i===3)eq(m.combinedCodes[u.id],undefined);else {eq(m.combinedCodes[u.id],codes);combined.push(u.id);}}
  const a=roll.get(cid)||{j,stats:[0,0,0,0],votes:{}};
  fields.forEach((f,k)=>a.stats[k]+=g.statistics[f]);for(const [k,v] of Object.entries(g.votes))a.votes[k]=(a.votes[k]||0)+v;roll.set(cid,a);
 }
 eq(seen.size,22);eq(roll.size,4);eq(Object.keys(s.historicalReferenceScope.unitCodes),single);eq(Object.keys(s.historicalReferenceScope.combinedCodes).sort(),combined.sort());
 for(const [cid,a] of roll){
  const f=formal.contests.find(x=>x.contest_id===cid),profile=P.filter(x=>Number(x.dept_code)===a.j);
  ok(f);eq(profile.length,1);eq(a.stats,fields.map(k=>f[k]));eq(a.votes,Object.fromEntries(formal.candidacies.filter(x=>x.contest_id===cid).map(x=>[x.ballot_number,x.votes])));
  eq(a.votes,ticket(D.filter(x=>Number(x.dept_code)===a.j)));
  eq(a.stats,(o==='council'?['invalid_ticket','valid_ticket','votable_population','vote_ticket']:rawFields).map(k=>profile[0][k]));
 }
 eq(C.validate(s),[]);const plan=C.shardGeometrySelection(registry,s);
 eq(plan.status,'historical_reference');eq(plan.exactElectionDayBoundary,false);
 eq(C.shardReferenceMatches(s,geometry).size,1);eq(C.shardCombinedReferences(s,geometry).size,6);
 return {checks,issues:[]};
}
module.exports={audit};
