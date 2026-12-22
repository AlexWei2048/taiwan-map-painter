'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir='reports/research-handoffs/20261222-2001-lienchiang-regional/';
const pins={
 'corrected-groups.json':'f06fa88d11c9d209835174690d2508ff8aeaf62ea4c9e07a4d156ed871c21fb9',
 'geometry-proof.json':'76a366fca871aa938005ed536da4bc246d61d10ae71908ee0cb12c5a310209e8',
 'nccu-lienchiang-extract.json':'822494fea5cdaf6a98eeb9162e00ca03cc642955d07e974ba294d50d46a7739e',
 'tv-lienchiang-extract.json':'b8fd57815e2749d0ac02a99a91cfd055aeb52d886709e279a0857e2e35fb5184',
 'tv-lienchiang.csv':'bb78ed4139e290f9047d5b876dfdbf6b2261f0f01d2bd2382979ba898ad7a934',
 'tickets-T.json':'b68c2c6f7123c8da3e421781a75465b6814290e3617a9d417eb9b51a192b0284',
 'profiles-T.json':'f6c6e282b6a8dbcefa871ecf22c2a27777ba446910ab37b73c58ab0090af96e6',
 '2001-04002-tickets-L.json':'f9c02a20310a56e3484a2caeecffe07d753146e60528705799a1fe4170e8e8b6',
 '2001-04002-tickets-D.json':'354b12d359a22e3e714ee9449d4b90f408b371bf88f4043708d77b0f94f01a56',
 '2001-04002-profiles-L.json':'8417c57580e0a916c6e0d79298050cb3696738aeb03b2dff46fe9122da934f01',
 '2001-04002-profiles-D.json':'0a054e1557e12c12979a034b61a286e58385e0989b513beea9310350cc7e4087',
 'geo-2011-09007.json':'4b42f538b7af508260a16e27a79e46e065cb71aa1c182e190666e507060e119b',
 'ris2004.zip':'760f0eb6818a1c99569f19f7d8999b38efab9c52894ea26f188bb141edfb962d',
 'ris2008.zip':'eb1cb6e031d8666b64fd2e7d68542e47ffe9d8ca8afd120c20b679f6683c515c'
};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',p))).digest('hex');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],rawFields=['votable_population','vote_ticket','valid_ticket','invalid_ticket'];
const cid='legislative:2001:regional:连江县:连江县选举区';
function audit(read,s,formal,turnout){
 let checks=0;
 const eq=(a,b)=>{A.deepEqual(a,b);checks++},ok=a=>{A.ok(a);checks++};
 for(const [f,h] of Object.entries(pins))eq(hash(dir+f),h);
 eq(hash('assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),'9ccd249742497dd5f4adfc930b47577a6001a804a400cac879768e5ccd4f55d1');
 eq([s.year,s.electionDate,s.office,s.ballot,s.nature,s.countyCode,s.county,s.coverageScope,s.mapRenderable],[2001,'2001-12-01','legislative','regional','regular','09007','连江县','matsu2001_official_station_scope_corrected',false]);
 eq(s.coverage,{status:'complete',includedOriginalUnits:9,excludedOriginalUnits:0,remainingTowns:[],individualVillages:3,combinedGroups:6,coveredVillages:22});
 const groups=read(dir+'corrected-groups.json'),geo=read(dir+'geometry-proof.json'),nccu=read(dir+'nccu-lienchiang-extract.json'),tv=read(dir+'tv-lienchiang-extract.json');
 const t=read(dir+'tickets-T.json'),p=read(dir+'profiles-T.json'),dt=read(dir+'2001-04002-tickets-D.json'),dp=read(dir+'2001-04002-profiles-D.json');
 eq([groups.length,Object.keys(t).length,Object.keys(p).length,s.units.length,nccu.length,tv.length],[9,9,9,9,9,9]);
 const units=new Map(s.units.map(u=>[u.stationIds?.[0],u])),cs=new Map(s.candidates.map(c=>[c.id,c.number]));
 eq(units.size,9);eq(cs.size,2);
 for(const c of s.candidates){
  const r=formal.candidacies.find(r=>r.candidacy_id===c.id);
  ok(r);eq([c.contestId,c.candidacyRef,c.name,c.number,c.party,c.officialElected],[cid,r.candidacy_id,r.candidate_name,r.ballot_number,r.party_name,r.elected_official]);
 }
 const roll=new Map(),all={stats:[0,0,0,0],votes:{'1':0,'2':0}},ids=new Set(),combinedKeys=[],singleKeys=[];
 for(const g of groups){
  const i=g.station,n=String(i).padStart(4,'0'),u=units.get(n),scope=geo.groupScopes[String(i)];
  ok(u);const dept={'09007010':'001','09007020':'002','09007030':'003','09007040':'004'}[g.townCode],key='04:002:01:'+dept+':'+n;
  eq([u.id,u.county,u.countyCode,u.town,u.townOfficial,u.townCode,u.nameOfficial,u.originalReportingName,u.originalDatabaseDept,u.unitType,u.contestId,u.districtCode,u.sourceCode,u.stationIds,u.sourceRows],
     [key,'连江县','09007',g.town,g.townOfficial,g.townCode,scope.nameOfficial,g.nameOfficial,g.originalDatabaseDept,g.unitType,cid,'01',null,[n],[i]]);
  eq(u.stationEvidence,[{id:n,mappingSheetRow:i,sourceFile:'https://client.matsu.idv.tw/literature/matsunews/2001_12.pdf#page=1',sourceDate:'2001-12-01',sourcePage:1,printedVillageScope:g.nameOfficial}]);
  eq(u.sourceGrain,'explicit_station_village_mapping');
  const rawKey=Object.keys(t).find(k=>k.endsWith('_'+n)),ts=t[rawKey],ps=p[rawKey][0];
  eq(ts.map(r=>r.tbox_no),[n,n]);eq(ps.tbox_no,n);
  eq(ts.map(r=>r.dept_code),[g.originalDatabaseDept,g.originalDatabaseDept]);
  const ev=Object.fromEntries(ts.map(r=>[String(r.cand_no),r.ticket_num]));
  const st=Object.fromEntries(fields.map((f,j)=>[f,ps[rawFields[j]]]));
  eq(ev,g.votes);eq(st,g.statistics);eq(u.statistics,st);eq(Object.fromEntries(u.votes.map(([id,n])=>[cs.get(id),n])),ev);
  eq(nccu[i-1].votes,ev);eq(nccu[i-1].stats,st);eq(tv[i-1].votes,ev);
  eq(tv[i-1].fullScopeMatch,i!==9);
  ok(scope.codes.every(k=>k.startsWith(u.townCode)&&!ids.has(k)));
  for(const k of scope.codes)ids.add(k);
  if(u.unitType==='village'){
   eq(u.historicalHouseholdVillageCode,scope.codes[0]);eq(s.historicalReferenceScope.unitCodes[u.id],scope.codes[0]);singleKeys.push(u.id);
  }else{
   eq(u.historicalHouseholdMemberCodes,scope.codes);
   if(i===4){eq(s.historicalReferenceScope.combinedCodes[u.id],undefined);eq(geo.geometry.safeGroups[String(i)],false);}
   else{eq(s.historicalReferenceScope.combinedCodes[u.id],scope.codes);combinedKeys.push(u.id);}
  }
  const a=roll.get(g.town)||{stats:[0,0,0,0],votes:{'1':0,'2':0}};
  fields.forEach((f,j)=>{a.stats[j]+=st[f];all.stats[j]+=st[f]});
  for(const k of Object.keys(ev)){a.votes[k]+=ev[k];all.votes[k]+=ev[k]}
  roll.set(g.town,a);
 }
 eq(ids.size,22);eq(singleKeys.length,3);eq(combinedKeys.length,5);
 eq(Object.keys(s.historicalReferenceScope.unitCodes).sort(),singleKeys.sort());eq(Object.keys(s.historicalReferenceScope.combinedCodes).sort(),combinedKeys.sort());
 eq(geo.geometry.validFeatures,16);eq(geo.geometry.exactElectionDayBoundary,false);
 const q=turnout.ballots.regional;
 for(const [town,a] of roll){
  const g=groups.find(g=>g.town===town),dept={'09007010':'001','09007020':'002','09007030':'003','09007040':'004'}[g.townCode];
  const dr=Object.values(dt).flat().filter(r=>r.dept_code===dept),ds=Object.values(dp).flat().find(r=>r.dept_code===dept);
  eq(a.votes,Object.fromEntries(dr.map(r=>[String(r.cand_no),r.ticket_num])));
  eq(a.stats,rawFields.map(f=>ds[f]));
  eq(a.stats,q.town['连江县'][town]);
  eq(a.votes,Object.fromEntries(formal.rows.filter(r=>r.electorate==='regional'&&r.level==='town'&&r.county==='连江县'&&r.town===town).map(r=>[r.number,r.votes])));
 }
 eq(roll.size,4);eq(all.stats,q.county['连江县']);
 for(const level of ['county','district'])eq(all.votes,Object.fromEntries(formal.rows.filter(r=>r.electorate==='regional'&&r.level===level&&r.county==='连江县').map(r=>[r.number,r.votes])));
 return {checks,issues:[]};
}
module.exports={audit};
