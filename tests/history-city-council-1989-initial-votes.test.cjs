const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),E=require('../history-early-local-archive.js');
const t=require('../sources/history-expansion/research/1989-taipei-city-council/evidence.json'),k=require('../sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json'),p=require('../sources/history-expansion/kaohsiung-city-1989-independent-roster.json');
test('1989 Taipei official initial winner votes verified without full roster inference',()=>{
 const old=structuredClone(t);delete old.initialWinnerNotice;
 const a=C.council1989Coverage(k,old,p),b=C.council1989Coverage(k,t,p),ar=E.records(a),br=E.records(b);
 const stable=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['votesVerified','initialElectedNotice','initialElectedEvidence','sourceStatus'].includes(k)));
 assert.equal(ar.length,194);assert.equal(br.length,194);assert.equal(br.filter(r=>r.county==='台北市'&&r.votesVerified).length,51);assert.equal(br.filter(r=>r.county==='高雄市'&&r.votesVerified).length,2);
 br.forEach((r,i)=>assert.deepEqual(stable(r),stable(ar[i])));
 assert.equal(b.all.metrics.find(x=>x.label==='台北市逐人票表原件核验（已存二手100行）').complete,0);
 assert.equal(b.all.metrics.find(x=>x.label==='台北市初次当选公告票数原印核验').complete,51);
 const held=structuredClone(t);delete held.initialWinnerNotice.variantIdentityReview;for(const row of held.initialWinnerNotice.rows)if(['楊烱明','陳烱松'].includes(row.name))row.accepted=false;assert.equal(C.council1989Coverage(k,held,p).counties.find(e=>e.city1989Evidence.kind==='taipei').city1989Evidence.verifiedTaipeiInitialVotes.length,49);
 const noIdentity=structuredClone(t);delete noIdentity.initialWinnerNotice.variantIdentityReview;assert.throws(()=>C.council1989Coverage(k,noIdentity,p));
 const tampered=structuredClone(t);tampered.initialWinnerNotice.rows[0].votes++;
 assert.throws(()=>C.council1989Coverage(k,tampered,p));
});
