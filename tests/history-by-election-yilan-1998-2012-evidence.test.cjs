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
 a.ok(c.candidates.every(x=>x.incumbent===null));a.equal(d.alreadyCatalogued,true);
});
