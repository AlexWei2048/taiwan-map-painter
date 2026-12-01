'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),L=require('../history-local.js'),P=require('../history-presidential.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const json=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>json(p.split('?')[0])});

test('external record comparison normalizes typography and still detects real changes',()=>{
 const s={year:2022,elections:[{office:'township',election_id:'e'}],contests:[{election_id:'e',contest_id:'d',county_name:'甲县',district_name:'甲乡',seats:1,registered_voters:12,ballots_cast:10,valid_votes:9,invalid_votes:1}],candidacies:[{candidacy_id:'x',contest_id:'d',candidate_name:'甲 Sayun．Watan',ballot_number:'1',party_name:'无党籍及未经政党推荐',gender:'女',incumbent_at_election:false,elected_official:true,votes:9}],rows:[]};
 const evidence={entries:[],verifiedChecks:[{year:2022,office:'township',county:'甲县',kind:'candidate_records',expected:[['x','甲Sayun.Watan','1','无党籍','女',false,true,9]]}]};
 const check=ss=>C.analyze(ss,'township',String,{evidence}).all.verificationChecks[0];
 assert.equal(check(s).passed,true);
 for(const patch of [{votes:8},{gender:'男'},{incumbent_at_election:true},{candidate_name:'乙 Sayun．Watan'}])assert.equal(check({...s,candidacies:[{...s.candidacies[0],...patch}]}).passed,false);
 assert.equal(check({...s,candidacies:[]}).passed,false);
 assert.equal(s.candidacies[0].candidate_name,'甲 Sayun．Watan');
});

test('all 990 independently transcribed presidential checks reach the runtime and pass',async()=>{
 const evidence=json('reports/coverage-evidence-v2.json');let checked=0;
 for(const year of P.YEARS){
  const s=await P.load(year,fetcher),r=C.analyze(s,'president',norm,{evidence});
  const checks=r.all.verificationChecks;
  assert.ok(checks.length>0);assert.equal(checks.filter(c=>!c.passed).length,0,JSON.stringify(checks.filter(c=>!c.passed)));
  assert.ok(r.counties.every(c=>c.verifiedFieldCount>0));
  checked+=checks.length;
 }
 assert.equal(checked,990);
});

test('2004 Taipei plains correction matches all 108 independently labelled source rows and preserves county totals',()=>{
 const s=json('assets/history-legislative-2004.json'),t=json('assets/history-legislative-turnout-2004.json').ballots.plains,report=json('reports/2004-taipei-plains-source-verification-20261201.json');
 const rows=s.rows.filter(r=>r.level==='town'&&r.county==='台北市'&&r.electorate==='plains');
 assert.equal(rows.length,108);assert.equal(report.changedTowns,7);
 for(const source of report.sources)for(const expected of source.rows){
  const actual=rows.filter(r=>r.town===expected.town&&Number(r.number)===expected.number);
  assert.equal(actual.length,1);assert.equal(actual[0].votes,expected.votes);
 }
 assert.deepEqual([0,1,2,3].map(i=>Object.values(t.town.台北市).reduce((n,p)=>n+p[i],0)),report.county);
 for(const [town,profile] of Object.entries(t.town.台北市))assert.equal(rows.filter(r=>r.town===town).reduce((n,r)=>n+r.votes,0),profile[2]);
 const evidence=json('reports/coverage-evidence-v2.json'),check=evidence.verifiedChecks.find(e=>e.year===2004&&e.kind==='town_candidate_votes');
 assert.equal(C.analyze(s,'legislative',norm,{evidence:{entries:[],verifiedChecks:[check]}}).all.verificationChecks[0].passed,true);
});

test('2002 Kaohsiung party correction leaves original data and election results intact',async()=>{
 const raw=json('assets/history-local-2002.json'),s=await L.load(2002,fetcher),id='2002-council:高雄市:indigenous:原住民选区:5';
 const before=raw.candidacies.find(c=>c.candidacy_id===id),after=s.candidacies.find(c=>c.candidacy_id===id);
 assert.equal(before.party_name,'无党团结联盟');assert.equal(after.party_name,'台湾团结联盟');
 for(const field of ['candidacy_id','votes','elected_official','gender','incumbent_at_election'])assert.equal(after[field],before[field]);
 assert.ok(s.rows.filter(r=>r.county==='高雄市'&&r.name==='洪林雨萍').every(r=>r.party==='台湾团结联盟'));
});

test('exported matrix reflects geographic conflicts and its totals match all cells',()=>{
 const m=json('reports/data-completeness.matrix.json');
 const cell=m.offices.legislative.rows.find(r=>r.county==='连江县').years.find(c=>c.year===1998);
 // The independently corrected 1998 plains electorate must reconcile at both levels.
 const t=json('assets/history-legislative-turnout-1998.json').ballots.plains;
 assert.deepEqual(t.county['连江县'],[16,1,1,0]);
 assert.deepEqual([0,1,2,3].map(i=>Object.values(t.town['连江县']).reduce((n,p)=>n+p[i],0)),t.county['连江县']);
 assert.notEqual(cell.status,'conflict');assert.notEqual(cell.dataStatus,'conflict');
 // Unresolved conflicts must remain visible, rather than being suppressed globally.
 assert.equal(m.offices.legislative.rows.find(r=>r.county==='连江县').years.find(c=>c.year===1992).status,'conflict');
 for(const table of Object.values(m.offices)){
  const counts={};for(const row of table.rows)for(const c of row.years)counts[c.status]=(counts[c.status]||0)+1;
  assert.deepEqual(counts,table.counts);
 }
});
