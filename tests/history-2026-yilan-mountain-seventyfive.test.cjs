'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const E=require('../scripts/council-reporting-yilan-75-exact.cjs'),I=require('../scripts/council-reporting-yilan-807-intake-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(p));
const path='assets/village-elections/2026-council-mountain/10002.json',h=read('assets/history-2026.json');
test('75 Yilan mountain single scopes replay exact source rows, original archive and official ballot membership',()=>{
 const live=read(path),verified=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,live,h),s=verified.base;A.equal(verified.rows.length,3);A.equal(live.units.length,212);const r=E.check(read,s,h);A.equal(r.fresh.length,75);A.equal(r.base.units.length,134);A.equal(r.checks,450);
 A.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[209,418]);A.deepEqual(I.audit(read,s,h).issues,[]);
 for(const k of ['sourceReportingKey','stationIds','sourceRows','printedVillageLabels','votes']){const x=structuredClone(s),u=x.units.find(t=>t.sourceId==='20261225-yilan-mountain-807-exact');if(k==='votes')u.votes[0][1]++;else if(k==='sourceReportingKey')u[k]='unverified';else u[k].pop();A.throws(()=>E.check(read,x,h));}
 const bad=structuredClone(s);bad.units.push(structuredClone(bad.units.at(-1)));A.throws(()=>E.check(read,bad,h));
 A.throws(()=>E.check(read,s,h,Buffer.from('wrong profile')));
});
