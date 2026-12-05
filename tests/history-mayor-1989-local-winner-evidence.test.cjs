'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json');
const proof=r('mayor-1989-four-local-winner-evidence'),base=r('mayor-1989-secondary-staging');
const run=(p=proof)=>C.earlyLocalCoverage(base,'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),p);
test('four 1989 local winner sources raise evidence coverage, not stored votes or unproven turnout',()=>{
 const old=run(null),now=run(),h=now.counties.find(r=>r.county==='新竹市'),l=m=>m.label;
 for(const k of ['towns','townRows','candidates'])a.equal(now.all[k],old.all[k]);
 a.deepEqual(now.all.metrics.find(m=>l(m)==='正式当选人'),{group:'identity',label:'正式当选人',complete:18,total:21});
 a.equal(h.status,'conflict');a.match(h.coverageNotes.join(' '),/姓名异文仍保留/);
 a.equal(h.metrics.find(m=>l(m)==='县市完整投票统计').complete,0);
 a.deepEqual(h.mayorLocalWinnerEvidence[0].profile,{registered_voters:198937,ballots_cast:139340,published_turnout_percent:'70.04',valid_votes:null,invalid_votes:null});
 a.equal(now.all.metrics.find(m=>l(m)==='现任身份').complete,4);
 a.equal(now.counties.filter(e=>e.mayorLocalWinnerEvidence).length,4);
 for(const f of [x=>x.records[2].county='臺南縣',x=>x.records[1].existing_votes++,x=>x.records[3].profile.invalid_votes=4270,x=>x.records[0].source.url=x.records[1].source.url]){const p=structuredClone(proof);f(p);a.throws(()=>run(p),/1989县市长地方当选佐证/);}
});
