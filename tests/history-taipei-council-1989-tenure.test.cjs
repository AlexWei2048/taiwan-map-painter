const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),E=require('../history-early-local-archive.js');
const k=require('../sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json'),t=require('../sources/history-expansion/research/1989-taipei-city-council/evidence.json'),p=require('../sources/history-expansion/kaohsiung-city-1989-independent-roster.json');
test('1989 Taipei actual-term government biographical roster and pre/post same-term catalog replay: six positives and one gender',()=>{
 const old=structuredClone(t);delete old.incumbencyReview;
 const ar=E.records(C.council1989Coverage(k,old,p)),b=C.council1989Coverage(k,t,p),br=E.records(b);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['incumbent','incumbentSource','gender','sourceStatus'].includes(f)));
 assert.equal(ar.length,194);assert.equal(br.length,194);
 assert.equal(ar.filter(r=>r.incumbent===true).length,31);assert.equal(br.filter(r=>r.incumbent===true).length,37);
 assert.equal(br.filter(r=>r.incumbent===false).length,0);
 assert.equal(ar.filter(r=>r.gender!==null).length,145);assert.equal(br.filter(r=>r.gender!==null).length,146);
 assert.equal(ar.filter(r=>r.votesVerified===true).length,53);assert.equal(br.filter(r=>r.votesVerified===true).length,53);assert.equal(br.filter(r=>r.county==='台北市'&&r.votesVerified===true).length,51);assert.equal(br.filter(r=>r.county==='原高雄市'&&r.votesVerified===true).length,2);
 br.forEach((r,i)=>{assert.deepEqual(stable(r),stable(ar[i]));if(r.county!=='台北市'||r.incumbent!==true)assert.deepEqual(r,ar[i]);});
 const changed=br.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(ar[i]));assert.equal(changed.length,6);assert.equal(changed.find(x=>x.name==='周陳阿春').gender,'女');
 assert.equal(b.all.metrics.find(x=>x.label==='台北市投票日现任身份').complete,6);
 assert.equal(b.all.metrics.find(x=>x.label==='台北市候选人性别（实际任职补证）').complete,52);
 assert.equal(b.all.metrics.find(x=>x.label==='台北市初次当选公告票数原印核验').complete,51);
 assert.equal(t.candidates_secondary_except_matched_fields.filter(x=>x.incumbent_at_election===null).length,100);
 assert.equal(t.incumbencyReview.rows.filter(x=>!x.accepted).length,23);
 for(const mutate of [x=>x.incumbencyReview.rows[0].number++,x=>x.incumbencyReview.rows[0].votesAsReported++,x=>x.incumbencyReview.sources[1].sha256='tampered',x=>x.incumbencyReview.sources[2].date='1989-12-03',x=>x.incumbencyReview.rows.find(z=>!z.accepted).accepted=true]){const corrupt=structuredClone(t);mutate(corrupt);assert.throws(()=>C.council1989Coverage(k,corrupt,p));}
});
