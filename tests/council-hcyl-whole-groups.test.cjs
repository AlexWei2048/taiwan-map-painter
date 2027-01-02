'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),{check:checkPrevious}=require('../scripts/council-reporting-hcyl-whole-groups.cjs');
function check(read,s,h){if(s.countyCode!=='10002')return checkPrevious(read,s,h);const added=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,s,h),old=checkPrevious(read,added.base,h);return {...old,groups:[...old.groups,...added.rows]};}
const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file)));
for(const [co,b,singles,groups] of [['10004','plains',168,6],['10004','mountain',176,5],['10002','plains',218,4],['10002','mountain',199,13]])test('original whole groups '+co+' '+b,()=>{
 const live=read('assets/village-elections/2026-council-'+b+'/'+co+'.json'),h=read('assets/history-2026.json'),s=require('../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs').prior776(require('../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live));if(co==='10004'&&b==='plains')A.deepEqual(check(read,live,h).new776.map(u=>u.id),live.units.slice(-3).map(u=>u.id));if(co==='10004'&&b==='mountain')A.deepEqual(check(read,live,h).new777.map(u=>u.id),live.units.slice(-5).map(u=>u.id));
 const g=read('assets/village-geography.json'),m=read('assets/village-history/2026-11-26-council-canonical/'+co+'.json');
 A.deepEqual(C.validate(s),[]);const audited=check(read,s,h);A.equal(audited.groups.length,groups);
 const newCount=co==='10004'?(b==='plains'?4:2):0,oldCount=co==='10004'?(b==='plains'?3:2):groups;
 A.equal(audited.additional.length,newCount);A.equal(audited.groups.filter(u=>u.sourceId!=='20261225-hsinchu-six-original-scopes'&&u.sourceId!=='20261230-hsinchu-777-baoshan-whole-group').length,oldCount);A.equal(audited.newest.length,co==='10004'&&b==='mountain'?1:0);A.equal(C.shardGeometrySelection(g,s).exactElectionDayBoundary,false);
 const existing=C.shardReferenceMatches(s,m),combined=C.shardCombinedReferences(s,m);
 A.equal(existing.size,singles);A.equal(combined.size,groups);const claimed=new Set([...existing.values()].map(x=>x.id));
 for(const [id,q] of combined){A.equal(q.wholeGroupOnly,true);const u=s.units.find(x=>x.id===id);A.ok(u);A.equal(q.memberIds.length,u.printedVillageLabels.length);A.equal(q.memberIds.length,co==='10004'&&b==='plains'&&u.stationIds.includes('0263')?3:2);for(const id of q.memberIds){A.ok(!claimed.has(id));claimed.add(id);}}
 if(newCount){const p=read('reports/research-handoffs/20261225-hsinchu-six-original-scopes/proof.json').rows.filter(r=>r.ballot===b);A.deepEqual(audited.additional.map(u=>u.id).sort(),p.map(r=>r.unitId).sort());for(const r of p){const u=audited.additional.find(x=>x.id===r.unitId);A.deepEqual([u.statistics,Object.fromEntries(u.votes),u.sourceRows],[r.stats,r.votes,r.bookRows]);A.ok((r.labels.length===1?existing:combined).has(r.unitId));}
  for(const field of ['sourceRows','printedVillageLabels','votes']){const bad=structuredClone(s),u=bad.units.find(x=>x.sourceId==='20261225-hsinchu-six-original-scopes');if(field==='votes')u.votes[0][1]++;else u[field].pop();A.throws(()=>check(read,bad,h));}
 }
 const wrong=structuredClone(s);wrong.units.find(x=>x.unitType==='combined').votes[0][1]++;A.throws(()=>check(read,wrong,h));
 const dated=structuredClone(s);dated.wholeGroupReference2026.electionDayLegalBoundary=true;A.equal(C.shardCombinedReferences(dated,m).size,0);
});
