const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),E=require('../history-early-local-archive.js');
const k=require('../sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json'),t=require('../sources/history-expansion/research/1989-taipei-city-council/evidence.json'),p=require('../sources/history-expansion/kaohsiung-city-1989-independent-roster.json');
const thirdEvidence=structuredClone(t);delete t.incumbencyReview.followupOfficeHistories2;
const fullEvidence=structuredClone(t);delete t.incumbencyReview.followupOfficeHistories;
test('1989 Taipei actual-term government biographical roster and pre/post same-term catalog replay: six positives and one gender',()=>{
 const old=structuredClone(t);delete old.incumbencyReview;
 const ar=E.records(C.council1989Coverage(k,old,p)),b=C.council1989Coverage(k,t,p),br=E.records(b);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['incumbent','incumbentSource','gender','sourceStatus'].includes(f)));
 assert.equal(ar.length,194);assert.equal(br.length,194);
 assert.equal(ar.filter(r=>r.incumbent===true).length,31);assert.equal(br.filter(r=>r.incumbent===true).length,37);
 assert.equal(br.filter(r=>r.incumbent===false).length,0);
 assert.equal(ar.filter(r=>r.gender!==null).length,145);assert.equal(br.filter(r=>r.gender!==null).length,146);
 assert.equal(ar.filter(r=>r.votesVerified===true).length,53);assert.equal(br.filter(r=>r.votesVerified===true).length,53);assert.equal(br.filter(r=>r.county==='台北市'&&r.votesVerified===true).length,51);assert.equal(br.filter(r=>r.county==='高雄市'&&r.votesVerified===true).length,2);
 br.forEach((r,i)=>{assert.deepEqual(stable(r),stable(ar[i]));if(r.county!=='台北市'||r.incumbent!==true)assert.deepEqual(r,ar[i]);});
 const changed=br.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(ar[i]));assert.equal(changed.length,6);assert.equal(changed.find(x=>x.name==='周陳阿春').gender,'女');
 assert.equal(b.all.metrics.find(x=>x.label==='台北市投票日现任身份').complete,6);
 assert.equal(b.all.metrics.find(x=>x.label==='台北市候选人性别（实际任职补证）').complete,52);
 assert.equal(b.all.metrics.find(x=>x.label==='台北市初次当选公告票数原印核验').complete,51);
 assert.equal(t.candidates_secondary_except_matched_fields.filter(x=>x.incumbent_at_election===null).length,100);
 assert.equal(t.incumbencyReview.rows.filter(x=>!x.accepted).length,23);
 for(const mutate of [x=>x.incumbencyReview.rows[0].number++,x=>x.incumbencyReview.rows[0].votesAsReported++,x=>x.incumbencyReview.sources[1].sha256='tampered',x=>x.incumbencyReview.sources[2].date='1989-12-03',x=>x.incumbencyReview.rows.find(z=>!z.accepted).accepted=true]){const corrupt=structuredClone(t);mutate(corrupt);assert.throws(()=>C.council1989Coverage(k,corrupt,p));}
});

test('1989 Taipei five further continuous fifth-term biographies are separate verified incumbencies',()=>{
 const old=structuredClone(fullEvidence);delete old.incumbencyReview.followupOfficeHistories;
 const a=C.council1989Coverage(k,old,p),b=C.council1989Coverage(k,fullEvidence,p),ar=E.records(a),br=E.records(b);
 const ids=[[1,2,"吳碧珠",19394],[1,18,"陳政忠",19899],[2,1,"洪濬哲",25321],[3,7,"潘維剛",27587],[5,11,"顏錦福",24398]];
 assert.equal(ar.length,194);assert.equal(br.length,194);
 assert.equal(ar.filter(x=>x.incumbent===true).length,37);assert.equal(br.filter(x=>x.incumbent===true).length,42);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['incumbent','incumbentSource','sourceStatus'].includes(f)));
 br.forEach((r,i)=>assert.deepEqual(stable(r),stable(ar[i])));
 const changed=br.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(ar[i]));
 assert.equal(changed.length,5);
 for(const [d,n,name,votes] of ids){const r=b.counties.find(x=>x.county==='台北市').city1989Evidence.verifiedTaipeiIncumbents.find(y=>y.district===d&&y.number===n&&y.name===name);assert.equal(r.votesAsReported,votes);assert.equal(r.incumbent,true);}
 assert.equal(b.all.metrics.find(x=>x.label==='台北市投票日现任身份').complete,11);
 for(const mutate of [x=>x.rows[0].name='他人',x=>x.rows[0].partyAsReported='民主進步黨',x=>x.rows[0].votesAsReported++,x=>x.rows[0].termLast=5,x=>x.sources[0].url='fake',x=>x.rows.pop()]){const z=structuredClone(fullEvidence);mutate(z.incumbencyReview.followupOfficeHistories);assert.throws(()=>C.council1989Coverage(k,z,p));}
});

test('1989 Taipei three further official exact continuous-term records preserve previous eleven and raw ballots',()=>{
 const old=structuredClone(thirdEvidence);delete old.incumbencyReview.followupOfficeHistories2;
 const a=C.council1989Coverage(k,old,p),b=C.council1989Coverage(k,thirdEvidence,p),ar=E.records(a),br=E.records(b);
 assert.equal(ar.length,194);assert.equal(br.length,194);assert.equal(ar.filter(x=>x.incumbent===true).length,42);assert.equal(br.filter(x=>x.incumbent===true).length,45);
 assert.equal(br.filter(x=>x.incumbent===false).length,0);assert.equal(br.filter(x=>x.gender!==null).length,146);assert.equal(br.filter(x=>x.votesVerified===true).length,53);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['incumbent','incumbentSource','sourceStatus'].includes(f)));
 br.forEach((r,i)=>assert.deepEqual(stable(r),stable(ar[i])));
 const changed=br.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(ar[i]));assert.equal(changed.length,3);
 assert.deepEqual(changed.map(x=>x.name).sort(),['康水木','林榮剛','陳勝宏'].sort());
 assert.equal(b.all.metrics.find(x=>x.label==='台北市投票日现任身份').complete,14);
 for(const mutate of [x=>x.rows[1].name='林業剛',x=>x.rows[0].votesAsReported++,x=>x.rows[0].terms.pop(),x=>x.sources[2].sha256='bad',x=>x.sources[3].date='1989-02-19',x=>x.rows.pop()]){const z=structuredClone(thirdEvidence);mutate(z.incumbencyReview.followupOfficeHistories2);assert.throws(()=>C.council1989Coverage(k,z,p));}
});