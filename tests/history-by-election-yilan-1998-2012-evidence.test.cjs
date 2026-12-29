'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dir='sources/history-expansion/research/1998-2012-yilan-by-election-books/';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const csv=p=>fs.readFileSync(path.join(root,dir+p),'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
const report=read('reports/research-handoffs/20261206-yilan-1998-2012-by-election-acceptance.json');
test('2012 Yilan by-election registration evidence: 44 station keys and all five candidates reconcile, not station votes',()=>{
 const m=read('assets/history-by-elections.json'),meta=read(dir+'metadata.json'),roll=csv('electorate-by-station.csv'),rows=csv('candidate-returns.csv');
 a.equal(roll.length,44);a.equal(rows.length,5);
 for(const q of report.township){
  const matches=m.contests.filter(x=>x.id===q.id);a.equal(matches.length,1);const c=matches[0],e=meta.contests.find(x=>x.id===q.id);
  const rs=roll.filter(x=>x[0]===e.town),cs=rows.filter(x=>x[0]===e.town);
  a.equal(rs.length,q.stations);a.deepEqual(rs.map(x=>+x[1]),Array.from({length:q.stations},(_,i)=>i+1));
  const sums=[0,0,0];for(const row of rs){const vals=row.slice(3,6).map(Number);a.ok(vals.every(n=>Number.isSafeInteger(n)&&n>=0));a.equal(vals[0],vals[1]+vals[2]);vals.forEach((n,i)=>sums[i]+=n)}
  a.deepEqual(sums,[q.electorate,q.male,q.female]);a.equal(c.seats,1);a.equal(cs.length,q.candidates);a.equal(c.candidates.length,cs.length);
  for(const row of cs){const [,n,name,gender,party,votes,elected]=row;const x=c.candidates.filter(y=>y.number===+n);a.equal(x.length,1);a.deepEqual([x[0].name,x[0].gender,x[0].party,x[0].votes,x[0].elected],[name,gender,party.replace(/\s/g,'')||'無黨籍',+votes,elected==='True'])}
  for(const k of ['electorate','ballots','valid','invalid'])a.equal(c.turnout[k],q[k]);
  a.equal(q.ballots,q.valid+q.invalid);a.ok(q.ballots<=q.electorate);a.equal(cs.reduce((n,x)=>n+Number(x[5]),0),q.valid);a.equal(cs.filter(x=>x[6]==='True').length,q.winners);
 }
});
test('1998 Yilan provincial by-election original date and 24 township vote cells reconcile without creating duplicate contest or completing turnout',()=>{
 const z=read('sources/history-expansion/provincial-council-yilan-1989-1998-official.json');
 const records=z.records.filter(r=>r.nature==='by-election');a.equal(records.length,1);const c=records[0];
 const d=read(dir+'1998-provincial-date-evidence.json');a.equal(c.date,d.date);a.equal(c.date,report.province.date);a.equal(c.townVotes.length,12);
 const first=[17591,9809,9612,8631,8419,6214,4779,8443,5676,3409,243,269],second=[21259,14922,12496,6904,10200,7816,10290,13759,10438,7495,385,233];
 for(let i=0;i<12;i++){a.deepEqual(c.townVotes[i].votes.map(v=>[v.number,v.votes]),[[1,first[i]],[2,second[i]]]);a.equal(c.townVotes[i].valid_votes,first[i]+second[i])}
 a.deepEqual(c.candidates.map(x=>[x.number,x.name,x.votes,x.elected]),[[1,'文祖湘',83095,false],[2,'陳歐珀',116197,true]]);
 a.deepEqual([first.reduce((n,v)=>n+v,0),second.reduce((n,v)=>n+v,0)],report.province.candidateTotals);
 a.equal(c.statistics.valid_votes,199292);for(const k of ['registered_voters','ballots_cast','invalid_votes'])a.equal(c.statistics[k],null);
 a.deepEqual(c.candidates.map(x=>[x.number,x.name,x.incumbent]),[[1,'文祖湘',false],[2,'陳歐珀',false]]);a.equal(d.alreadyCatalogued,true);
 a.deepEqual(c.vacancyReview,{source:'https://web.cec.gov.tw/api/file/7fa7852b-c2fe-4128-8bfb-5e3f90dbb317.pdf',sha256:'91a4158fdcb2f0b30265b7dc52f56327ab5cf9fb42b21874ca30bab4898091ca',printedPages:[133,134],priorHolder:'劉守成',scope:'中选会第235次会议记载刘守成就任县长后所遗一席。两人仅按该补缺席位记非现任，不判断是否曾任其他职位。'});
 a.deepEqual(c.resultSheetReview,{sha256:'3d54953ff0d804b62dfc34a6a94e84213b16f4ef468e354c365f94428ee99eee',date:'2026-12-29',pages:[1],candidateRows:2,townCells:24});a.deepEqual(c.sources,['https://web.cec.gov.tw/api/file/a415a2c2-9478-45fc-82e8-98035be0fe24.pdf',c.vacancyReview.source]);
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),v=C.provincialCouncilByElectionCoverage(z,norm);a.equal(v.records[0].sourceReview,'verified');a.equal(v.results[0].all.status,'core');a.deepEqual(C.provincialByElectionAudit(z,null,norm).tasks.map(x=>x.field).sort(),['district_scope','town_turnout','turnout']);
 for(const tamper of [r=>r.vacancyReview.priorHolder='陳歐珀',r=>r.vacancyReview.sha256='wrong',r=>r.candidates[0].incumbent=null,r=>r.candidates[1].incumbent=true,r=>{r.townVotes[0].votes[0].votes++;r.townVotes[0].votes[1].votes--;r.townVotes[1].votes[0].votes--;r.townVotes[1].votes[1].votes++}]){const x=structuredClone(z);tamper(x.records[1]);const rejected=C.provincialCouncilByElectionCoverage(x,norm);a.equal(rejected.records[0].sourceReview,'pending');a.notEqual(rejected.results[0].all.status,'core');}

});
