'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js'),V=require('../scripts/village-evaluation.cjs'),H=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p))),geo=read('assets/village-geography.json'),history=read('assets/history-2026.json');
const issue=(s,u,fields)=>({county:s.county,town:u.town,unitId:u.id,name:u.name,sourceCode:u.sourceCode,unitType:u.unitType,fields});
function fixture(s){
 const plan=C.shardGeometrySelection(geo,s);A.notEqual(plan.status,'boundary_pending');
 const shapes=plan.files.flatMap(read).filter(f=>f.county===s.county),matched=C.shardReferenceMatches(s,shapes),issues=[],towns=new Map();
 for(const u of s.units){
  if(!towns.has(u.townCode))towns.set(u.townCode,{townCode:u.townCode,town:u.town,fields:['independent_source_review','election_date_boundary','cross_year_comparability']});
  if(u.statisticsCoverage==='partial_original')issues.push(issue(s,u,u.missingStatisticsFields.map(k=>'village_statistics:'+k)));
  if(!u.sourceCode)issues.push(issue(s,u,['official_village_code']));
  if(!matched.has(u.id))issues.push(issue(s,u,u.unitType==='village'?['reference_geometry_match']:u.scopeReason==='published_station_scope_differs'?['ballot_specific_scope_difference','historical_geometry']:u.unitType==='unresolved'?['shared_village_partial_return','historical_geometry']:['unsplit_combined_source_unit','historical_geometry']));
 }
 for(const t of towns.values())if(s.units.some(u=>u.townCode===t.townCode&&!u.sourceCode))t.fields.push('official_village_code');
 return {issues,tasks:[...towns.values()]};
}
for(const [ballot,wrongCount,newCount] of [['plains',37,5],['mountain',96,10]])test('Changhua '+ballot+' assigns every actual gap to its exact raw parent, never a name-same sibling',()=>{
 const p='assets/village-elections/2026-council-'+ballot+'/10007.json',s={...require('./helpers/changhua-2026-original16-proof.cjs').verifyAndPriorChanghua16(read(p)),file:p},prior=H.check(read,s,history),{issues,tasks}=fixture(s),idTown=new Map(s.units.map(u=>[u.id,u.townCode]));
 A.equal(prior.rows.length,newCount);A.deepEqual(C.validate(s),[]);
 const rawAssignment=tasks.flatMap(t=>issues.filter(i=>i.town===t.town&&idTown.get(i.unitId)!==t.townCode).flatMap(i=>i.fields.map(f=>[t.townCode,i.unitId,f])));
 A.equal(rawAssignment.length,wrongCount);
 const expected=tasks.map(t=>[t.townCode,issues.filter(i=>idTown.get(i.unitId)===t.townCode).map(i=>[i.unitId,i.name,i.fields])]),original=JSON.stringify(s);
 const result=V.evaluate(s,{issues},tasks,[]);A.equal(JSON.stringify(s),original);A.ok(result.checks>0);
 A.deepEqual(tasks.map(t=>[t.townCode,t.unitGaps??[]]),expected);
 const all=tasks.flatMap(t=>(t.unitGaps??[]).flatMap(([id,n,fields])=>fields.map(f=>[id,f]))),want=issues.flatMap(i=>i.fields.map(f=>[i.unitId,f]));
 A.equal(all.length,want.length);A.deepEqual(all.map(x=>JSON.stringify(x)).sort(),want.map(x=>JSON.stringify(x)).sort());
 for(const u of prior.rows){const rows=tasks.filter(t=>(t.unitGaps??[]).some(x=>x[0]===u.id));A.equal(rows.length,1);A.equal(rows[0].townCode,u.townCode);A.deepEqual(rows.flatMap(t=>t.unitGaps.filter(x=>x[0]===u.id).flatMap(x=>x[2])),['official_village_code','unsplit_combined_source_unit','historical_geometry']);}
 const bad=structuredClone(tasks);A.throws(()=>V.evaluate(s,{issues:[...issues,{...issues[0],unitId:'not-an-original-unit'}]},bad,[]),/exact village-gap parent identity/);
 const old={...prior.base,file:p},oldFixture=fixture(old);V.evaluate(old,{issues:oldFixture.issues},oldFixture.tasks,[]);A.deepEqual(oldFixture.tasks.map(t=>[t.townCode,t.unitGaps??[]]),oldFixture.tasks.map(t=>[t.townCode,oldFixture.issues.filter(i=>i.town===t.town).map(i=>[i.unitId,i.name,i.fields])]));
});
for(const ballot of ['plains','mountain'])test('Changhua '+ballot+' all later sixteen original rows retain unique exact parent field attribution',()=>{const file='assets/village-elections/2026-council-'+ballot+'/10007.json',s={...read(file),file},actual=require('../scripts/council-reporting-changhua-20270102-sixteen.cjs').check(read,s,history),{issues,tasks}=fixture(s),idTown=new Map(s.units.map(u=>[u.id,u.townCode]));A.equal(actual.rows.length,ballot==='plains'?9:7);const original=JSON.stringify(s),expected=tasks.map(t=>[t.townCode,issues.filter(i=>idTown.get(i.unitId)===t.townCode).map(i=>[i.unitId,i.name,i.fields])]);V.evaluate(s,{issues},tasks,[]);A.equal(JSON.stringify(s),original);A.deepEqual(tasks.map(t=>[t.townCode,t.unitGaps??[]]),expected);const all=tasks.flatMap(t=>(t.unitGaps??[]).flatMap(([id,n,fields])=>fields.map(f=>[id,f]))),want=issues.flatMap(i=>i.fields.map(f=>[i.unitId,f]));A.deepEqual(all.map(x=>JSON.stringify(x)).sort(),want.map(x=>JSON.stringify(x)).sort());for(const u of actual.rows){const rows=tasks.filter(t=>(t.unitGaps??[]).some(r=>r[0]===u.id));if(u.unitType==='combined'){A.equal(rows.length,1);A.equal(rows[0].townCode,u.townCode);const plan=C.shardGeometrySelection(geo,s),shapes=plan.files.flatMap(read).filter(f=>f.county===s.county),group=C.shardCombinedReferences(s,shapes).get(u.id);A.ok(group);A.equal(group.wholeGroupOnly,true);A.equal(plan.exactElectionDayBoundary,false);A.notEqual(group.exactElectionDayBoundary,true);A.ok(rows[0].fields.includes('election_date_boundary'));A.ok(rows[0].fields.includes('cross_year_comparability'));A.equal(u.sourceCode,null);A.equal(group.memberIds.length,u.printedVillageLabels.length);A.deepEqual(rows[0].unitGaps.filter(r=>r[0]===u.id).flatMap(r=>r[2]),['official_village_code','unsplit_combined_source_unit','historical_geometry']);}else A.equal(rows.length,0);}});
