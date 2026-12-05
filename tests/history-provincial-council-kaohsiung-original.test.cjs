'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js'),d=require('../assets/history-provincial-council-1994.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const a=require('../reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json');
const analyze=archive=>C.analyze(d,'provincial-council',norm,{kaohsiungOriginal:archive});
const metric=(r,label)=>r.metrics.find(m=>m.label===label);
test('1994 original Kaohsiung County two minority ballots have 216 verified township vote cells without expanding their legal boundaries',()=>{
 const r=analyze(a),k=C.matrixEntry(r,'原高雄县',1994,'provincial-council');
 assert.deepEqual([k.status,k.contests,k.candidates,k.townRows],['core',1,12,324]);
 assert.equal(metric(k,'原高雄县少数民族乡镇候选人票').complete,216);
 assert.equal(metric(r.all,'原高雄县少数民族乡镇投票统计（按票种）').complete,54);
 assert.deepEqual([r.all.contests,r.all.candidates,r.all.towns,r.all.townRows],[24,176,336,3168]);
 assert.equal(r.all.status,'partial');assert.equal(C.matrixEntry(r,'原高雄市',1994,'provincial-council').status,'na');
 assert(!C.matrixEntry(r,'宜兰县',1994,'provincial-council').verificationReports.some(p=>p.includes('kaohsiung')));
 assert.equal(a.minority[1].towns.find(t=>t.town==='桃源鄉').statistics.received_not_cast,1);
 assert.equal(a.minority[0].towns.find(t=>t.town==='田寮鄉').statistics.registered_voters,0);
});
test('cannot count local minority rows against the wrong legal contest, wrong candidate or duplicate locality',()=>{
 for(const change of [a=>a.minority[0].districtCode='plains-north',a=>a.minority[1].candidates[4].name='待核',a=>a.minority[0].towns[1].town=a.minority[0].towns[0].town,a=>a.minority[1].towns[25].statistics.ballots_cast++]) {
  const b=structuredClone(a);change(b);assert.throws(()=>analyze(b));
 }
});
