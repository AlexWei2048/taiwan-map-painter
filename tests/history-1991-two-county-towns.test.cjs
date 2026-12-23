'use strict';
const test=require('node:test'),a=require('node:assert/strict'),W=require('../history-early-workspace.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),scope=require('../sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json');
const rd=p=>require('../'+p);
for(const [key,id,nt,nv,ns,valid,colored] of [['taipei','65000',29,225,116,1262475,29],['kaohsiung','64000',27,172,108,512774,23]]){
 const raw=rd('sources/history-expansion/national-assembly-'+key+'-1991-official.json'),p=rd('reports/research-handoffs/20261223-1991-'+key+'-town-map.json'),f=rd('assets/village-history/2011-01-01/'+id+'-former-county-1991-town-reference.json');
 const parents=raw.districts.flatMap(d=>d.candidates.map(x=>({...x,county:norm(raw.county),district:'第'+d.number+'选区',ballot:'regional',name:norm(x.name)})));
 test('1991 '+key+' official local results link to reference maps without fabricating party or legal boundary',()=>{
  const q=W.official1991CountyTownData(p,raw,scope,parents,f,norm);
  a.equal(q.towns.length,nt);a.equal(q.rows.length,nv);a.equal(q.stats.valid_votes,valid);
  const gs=W.contests(q.rows);a.equal(gs.length,nt);a.equal(gs.reduce((s,g)=>s+Object.values(g.statistics).filter(Number.isSafeInteger).length,0),ns);
  a.equal(gs.filter(g=>W.earlyVoteLead(g.rows,{allowUnknownNonLeader:true})).length,colored);
  a.ok(q.rows.every(r=>r.elected===null&&r.reportedElected===null&&r.statistics.received_not_cast===undefined));
  if(key==='kaohsiung'){a.deepEqual(gs.filter(g=>!W.earlyVoteLead(g.rows,{allowUnknownNonLeader:true})).map(g=>g.district).sort(),['阿莲乡','弥陀乡','永安乡','梓官乡'].sort());}
 });
 test('1991 '+key+' exact town scope, candidate totals, reference geometry guards reject mutation',()=>{
  const copy=x=>JSON.parse(JSON.stringify(x));const x=copy(raw);x.districts[0].towns[0].votes[0]++;a.throws(()=>W.official1991CountyTownData(p,x,scope,parents,f,norm));const y=copy(scope);y.districts.find(d=>d.county===raw.county).official1991OriginalScope.townNames.push('另一乡');a.throws(()=>W.official1991CountyTownData(p,raw,y,parents,f,norm));const z=copy(f);z[0].exactElectionDayBoundary=true;a.throws(()=>W.official1991CountyTownData(p,raw,scope,parents,z,norm));
 });
}
const y=rd('sources/history-expansion/provincial-council-yilan-1989-1998-official.json'),p=rd('reports/research-handoffs/20261223-1989-yilan-provincial-town-map.json'),f=rd('assets/village-history/2011-01-01/10002-twelve-town-reference.json'),parents=y.records[0].candidates.map(x=>({...x,county:'宜兰县',ballot:'regional',name:norm(x.name)}));
test('1989 Yilan provincial 12 towns use complete 72 vote cells only, not manufactured turnout',()=>{
 const q=W.yilan1989ProvincialData(p,y,parents,f,norm);a.equal(q.rows.length,72);a.equal(q.towns.length,12);a.equal(q.rows.reduce((s,x)=>s+x.votes,0),214141);a.equal(W.contests(q.rows).filter(g=>W.earlyVoteLead(g.rows)).length,12);a.ok(q.rows.every(x=>Object.values(x.statistics).every(y=>y===null)));
 const z=JSON.parse(JSON.stringify(y));z.records[0].townVotes[0].votes[0].votes++;a.throws(()=>W.yilan1989ProvincialData(p,z,parents,f,norm));
});
test('1989 Taipei provincial: 29 towns, 551 votes and 116 statistics; official denominator remains 1762958',()=>{
 const raw=rd('sources/history-expansion/provincial-council-taipei-1989-official.json'),p=rd('reports/research-handoffs/20261223-1989-taipei-provincial-town-map.json'),f=rd('assets/village-history/2011-01-01/65000-former-county-1991-town-reference.json'),staged=rd('sources/history-expansion/provincial-council-1989-secondary-staging.json').contests.find(x=>x.county==='臺北縣'&&x.electorate==='regional');
 const parents=staged.candidates.map(x=>({...x,county:'台北县',ballot:'regional',name:norm(x.name),party:norm(x.party_as_listed)}));
 const q=W.taipei1989ProvincialData(p,raw,parents,f,norm);a.equal(q.rows.length,551);a.equal(q.towns.length,29);a.equal(q.stats.registered_voters,1762958);a.equal(q.stats.valid_votes,1265561);a.equal(W.contests(q.rows).reduce((s,g)=>s+Object.values(g.statistics).filter(Number.isSafeInteger).length,0),116);
 const x=JSON.parse(JSON.stringify(raw));x.regional.towns[0].statistics.registered_voters++;a.throws(()=>W.taipei1989ProvincialData(p,x,parents,f,norm));
});
