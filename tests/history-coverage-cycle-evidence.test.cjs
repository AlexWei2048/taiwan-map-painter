'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js');
const norm=x=>String(x);
function scenario(year,earlier,office,rows){
 const elections=[earlier,year].map(y=>({election_id:y+'-'+office,year:y}));
 const snapshot={year,cycleYears:[earlier,year],elections};
 const contests=new Map(rows.map(([county,y],i)=>[String(i),{county_name:county,election_id:y+'-'+office}]));
 const entry=(y,county,extra={})=>({year:y,county,office,...extra});
 return {snapshot,contests,entry,run:evidence=>C.cycleEvidence(snapshot,office,norm,C.countyKey,contests,evidence)};
}
test('2005/2006 restores earlier county evidence without borrowing aggregate totals',()=>{
 const {entry:e,run}=scenario(2006,2005,'council',[['桃园县',2005],['台北市',2006],['新竹县',2005],['新竹县',2006]]);
 const r=run({entries:[e(2005,'桃园县',{rosterVerified:true,expectedCandidates:5}),e(2005,'台北市',{rosterVerified:true}),e(2005,'新竹县',{rosterVerified:true}),e(2005,'全部地区',{expectedCandidates:99,sourceConflict:true,conflictNote:'原始冲突'}),e(2006,'桃园县',{sourceConflict:true,conflictNote:'现有冲突'}),e(2006,'台北市',{rosterVerified:true})],verifiedChecks:[e(2005,'桃园县',{kind:'candidate_records',expected:[1]}),e(2006,'桃园县',{kind:'candidate_records',expected:[1]}),e(2005,'桃园县',{kind:'candidate_records',expected:[2]}),e(2005,'全部地区',{kind:'regional_candidates',expected:99}),e(2005,'新竹县',{kind:'regional_candidates',expected:2}),e(2005,'台北市',{kind:'regional_candidates',expected:2})]});
 const p=r.entries.find(x=>x.county==='桃园县'),a=r.entries.find(x=>x.county==='全部地区');
 assert.equal(p.expectedCandidates,5);assert.equal(p.actualElectionYear,2005);assert.equal(p.sourceConflict,true);assert.match(p.conflictNote,/现有冲突/);
 assert.equal(a.expectedCandidates,undefined);assert.equal(a.sourceConflict,true);assert.equal(r.checks.length,2);assert.equal(r.entries.some(x=>x.county==='新竹县'),false);assert.equal(r.entries.find(x=>x.county==='台北市').year,2006);
});
test('2009/2010 separates merged areas from actual 2009 counties',()=>{
 for(const office of ['mayor','council']){
  const {entry:e,run}=scenario(2010,2009,office,[['桃园县',2009],['台中市',2010],['新北市',2010]]);
  const r=run({entries:[e(2009,'桃园县',{rosterVerified:true}),e(2009,'台中市',{rosterVerified:true}),e(2009,'台北县',{rosterVerified:true}),e(2010,'新北市',{rosterVerified:true})],verifiedChecks:[e(2009,'桃园县',{kind:'regional_candidates',expected:1}),e(2009,'台北县',{kind:'regional_candidates',expected:1})]});
  assert.equal(r.entries.find(x=>x.county==='桃园县').actualElectionYear,2009);assert.equal(r.entries.some(x=>x.county==='台中市'),false);assert.equal(r.entries.find(x=>x.county==='新北市').year,2010);assert.equal(r.checks.length,1);
 }
});
test('explicit 2009 township non-election counties do not override other offices or actual records',()=>{
 for(const county of ['台北县','台中县','台南县','高雄县']){
  assert.equal(C.applicability(county,2009,'township').status,'na');
  assert.equal(C.applicability(county,2009,'mayor'),null);
  assert.equal(C.applicability(county,2005,'township'),null);
 }
 assert.equal(C.applicability('桃园县',2009,'township'),null);
 assert.equal(C.matrixEntry({counties:[{county:'新北市／台北县',status:'core'}]},'台北县',2009,'township').status,'core');
});
test('single-year and non-grouped elections retain same-year scope',()=>{
 const {snapshot,contests,entry:e}=scenario(2006,2005,'council',[['桃园县',2005]]);
 const evidence={entries:[e(2005,'桃园县'),e(2006,'台北市')],verifiedChecks:[]};
 assert.deepEqual(C.cycleEvidence({...snapshot,cycleYears:undefined},'council',norm,C.countyKey,contests,evidence).entries,[e(2006,'台北市')]);
 assert.equal(C.cycleEvidence(snapshot,'township',norm,C.countyKey,contests,{entries:[{year:2005,county:'桃园县',office:'township'}]}).entries.length,0);
});
