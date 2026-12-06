'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dir='sources/history-expansion/research/1998-pingtung-council-source-adjudication/';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function csv(p){return fs.readFileSync(path.join(root,dir+p),'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g).filter(x=>x!=='').map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"')))}
test('Pingtung 1998 NCCU candidate and district/town evidence supports all ten retain-current decisions',()=>{
 const b=read('assets/history-local-1998.json'),p=read('sources/history-council-town-profiles-1998.json'),proof=read('reports/research-handoffs/20261206-pingtung-1998-nccu-adjudication-acceptance.json');
 const ds=b.contests.filter(c=>c.election_id==='1998-council'&&c.county_name==='屏东县'),ids=new Map(ds.map(c=>[c.contest_id,c.district_number]));
 const cs=new Map(b.candidacies.filter(c=>ids.has(c.contest_id)).map(c=>[[ids.get(c.contest_id),Number(c.ballot_number)].join(':'),c])),ps=new Map(p.contests.filter(c=>ids.has(c.contest_id)).flatMap(c=>c.town_profiles.map(x=>[[ids.get(c.contest_id),x.official_town].join(':'),x])));
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],seen=new Set(),stats=new Map(),townSeen=new Set(),sums={};
 a.equal(ds.length,16);a.equal(cs.size,133);
 for(const [d,n,name,sex,party,vote,share,elected,inc] of csv('candidacies.csv')){const k=d+':'+n,c=cs.get(k);a.ok(c&&!seen.has(k));seen.add(k);a.equal(c.candidate_name_official,name);a.equal(c.gender,sex==='M'?'男':'女');a.ok(c.party_name_official===party||(['無','無黨籍','無黨籍及未經政黨推薦'].includes(c.party_name_official)&&party==='無黨籍及未經政黨推薦'));a.deepEqual([c.votes,c.elected_official,c.incumbent_at_election],[+vote,elected==='Y',inc==='Y'])}
 for(const [d,,...v] of csv('district-returns.csv')){const c=ds.find(x=>x.district_number===+d);a.ok(c&&!stats.has(d));a.deepEqual(fields.map(k=>c[k]),v.slice(0,4).map(Number));stats.set(d,v.slice(0,4).map(Number))}
 for(const [d,t,...v] of csv('district-8-9-town-returns.csv')){const key=d+':'+t,x=ps.get(key);a.ok(x&&!townSeen.has(key));townSeen.add(key);a.deepEqual(fields.map(k=>x[k]),v.slice(0,4).map(Number));sums[d]??=[0,0,0,0];fields.forEach((k,i)=>sums[d][i]+=x[k])}
 for(const d of ['8','9'])a.deepEqual(sums[d],stats.get(d));a.deepEqual([seen.size,stats.size,townSeen.size],[133,16,38]);
 const decisions=csv('resolutions.csv');a.equal(decisions.length,proof.counts.decisions);for(const [d,scope,field,n,paper,nccu,cur,pages,decision] of decisions){const v=field==='registered_voters'?(scope==='總計'?stats.get(d)[0]:ps.get(d+':'+scope).registered_voters):cs.get(d+':'+n).candidate_name_official;a.equal(String(v),nccu);a.equal(nccu,cur);a.notEqual(paper,cur);a.equal(decision,'retain_current')}
});
