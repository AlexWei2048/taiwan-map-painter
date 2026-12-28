'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),m=require('../assets/history-local-1994.json'),p=require('../reports/research-handoffs/20261228-closed495-changhua-1994-gender-counts-actual-coverage.json'),e=require('../reports/coverage-evidence-v2.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const get=x=>x.counties.find(c=>c.county==='彰化县'),title='1994年彰化县26乡镇市参选性别人数（官方汇总）';
test('1994 Changhua exact official 26 gender aggregates are publicly visible, not individual candidate completion',()=>{
 const x=C.analyze(m,'township',norm,{evidence:e}),c=get(x),sec=c.centralEarlySections.find(s=>s.title===title);
 a.equal(c.status,'partial');a.deepEqual(sec.rows,p.runtime.fullLoaded.tableRows);a.equal(sec.rows.length,27);
 a.equal(p.existingDataStatus.formalDataIncrement,0);a.deepEqual(sec.rows[0],['全县',55,53,2]);
 const y=structuredClone(x),yc=get(y);yc.centralEarlySections=yc.centralEarlySections.filter(s=>s.title!==title);if(!yc.centralEarlySections.length)delete yc.centralEarlySections;
 const idx=m.partialTownshipReturns.findIndex(x=>x.gender_counts_source_report==='sources/history-expansion/research/1994-changhua-township-gender/evidence.json');
 for(const modify of [
 q=>q.year=1995,q=>q.partialTownshipReturns[idx].profiles.pop(),q=>q.partialTownshipReturns[idx].profiles[0].male_candidates=2,q=>q.partialTownshipReturns[idx].profiles[7].female_candidates=0,q=>q.partialTownshipReturns[idx].source_sha256='0'.repeat(64),q=>q.partialTownshipReturns[idx].profiles.find(v=>v.town==='田尾鄉').source_correction=null,q=>q.partialTownshipReturns.push(q.partialTownshipReturns[idx]),q=>q.contests.find(d=>d.contest_id==='1994-township:彰化县:regional:伸港乡').valid_votes++
 ]){const q=structuredClone(m);modify(q);a.equal(C.appendChanghua1994TownshipCandidateCounts(y,q,norm),y);}
 a.equal(C.appendChanghua1994TownshipCandidateCounts(x,m,norm),x);
 a.equal(p.sourceConflict.printedBallots,16464);a.equal(p.sourceConflict.existingFormalBallots,14464);
 a.equal(m.partialTownshipReturns[idx].profiles.find(v=>v.town==='田尾鄉').ballots_cast,14464);
});
