'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),L=require('../history-local.js');
const read=p=>JSON.parse(fs.readFileSync(p.split('?')[0],'utf8'));
const fixes=[{"year":1998,"date":"1998-01-24","name":"王大捷","town":"莒光乡","number":2,"votes":380,"start":"1994-03-01","end":"1998-02-28","url":"https://www.chukuang.gov.tw/Chhtml/Detail/2579?mcid=52317","locator":"第八节莒光乡公所，第五届任期"},{"year":2002,"date":"2002-01-26","name":"王朝生","town":"北竿乡","number":1,"votes":450,"start":"1998-03-01","end":"2006-03-01","url":"https://www.beigan.gov.tw/Chhtml/content/2199","locator":"历任乡长王朝生条","corroboration":"https://www.beigan.gov.tw/chhtml/Detail/2347?mcid=32449"}];
for(const f of fixes)test('PR129 official tenure '+f.year+' '+f.name,async()=>{
 const before=read('assets/history-local-'+f.year+'.json'),id=f.year+'-township:连江县:regional:'+f.town+':'+f.number;
 const ci=before.candidacies.findIndex(c=>c.candidacy_id===id),ri=before.rows.findIndex(r=>r.type==='township'&&r.level==='town'&&r.county==='连江县'&&r.town===f.town&&Number(r.number)===f.number&&r.name===f.name);
 assert.ok(ci>=0&&ri>=0);const after=L.enrichLienchiangTownshipTenure(before);assert.equal(after.candidacies[ci].incumbent_at_election,true);assert.equal(after.rows[ri].incumbent,true);assert.equal(before.candidacies[ci].incumbent_at_election,false);assert.equal(before.rows[ri].incumbent,false);assert.equal(after.candidacies[ci].votes,f.votes);assert.equal(after.candidacies[ci].elected_official,before.candidacies[ci].elected_official);
 const reverse=structuredClone(after);reverse.candidacies[ci].incumbent_at_election=false;delete reverse.candidacies[ci].incumbent_at_election_original;delete reverse.candidacies[ci].incumbent_source;reverse.rows[ri].incumbent=false;assert.deepEqual(reverse,before);
 const actual=await L.load(f.year,async p=>({ok:true,json:async()=>read(p)}));assert.equal(actual.candidacies.find(c=>c.candidacy_id===id).incumbent_at_election,true);assert.equal(actual.rows.filter(r=>r.type==='township'&&r.level==='town'&&r.county==='连江县'&&r.town===f.town&&Number(r.number)===f.number&&r.name===f.name)[0].incumbent,true);
 const bad=structuredClone(before);bad.candidacies[ci].votes++;assert.throws(()=>L.enrichLienchiangTownshipTenure(bad),/原快照不符/);
});

for(const f of fixes)test('PR129 coverage keeps raw roster and rejects missing proof '+f.year,async()=>{
 const H=require('../history-coverage.js'),e=read('reports/coverage-evidence-v2.json'),id=f.year+'-township:连江县:regional:'+f.town+':'+f.number;
 const entries=e.entries.filter(x=>x.year===f.year&&x.office==='township'&&x.county==='连江县'),verifiedChecks=e.verifiedChecks.filter(x=>x.year===f.year&&x.office==='township'&&x.county==='连江县'&&x.kind==='candidate_records');
 assert.equal(verifiedChecks.length,1);const snapshot=await L.load(f.year,async p=>({ok:true,json:async()=>read(p)}));
 const check=s=>H.analyze(s,'township',undefined,{evidence:{entries,verifiedChecks}}).counties.find(x=>x.county==='连江县').verificationChecks.find(x=>x.kind==='candidate_records');
 const a=check(snapshot);assert.equal(a.passed,true);assert.equal(a.originalExpected.find(x=>x[0]===id)[5],false);assert.equal(a.expected.find(x=>x[0]===id)[5],true);assert.equal(verifiedChecks[0].expected.find(x=>x[0]===id)[5],false);
 assert.equal(check({...snapshot,candidacies:snapshot.candidacies.map(x=>x.candidacy_id===id?{...x,incumbent_source:undefined}:x)}).passed,false);
 assert.equal(check({...snapshot,candidacies:snapshot.candidacies.map(x=>x.candidacy_id===id?{...x,votes:x.votes+1}:x)}).passed,false);
});
