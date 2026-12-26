const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),E=require('../history-early-local-archive.js');
const k=require('../sources/history-expansion/research/1989-kaohsiung-city-council/candidate-returns.json'),t=require('../sources/history-expansion/research/1989-taipei-city-council/evidence.json'),p=require('../sources/history-expansion/kaohsiung-city-1989-independent-roster.json');
test('original 1989 Kaohsiung winner notice resolves exactly two vote conflicts; all other rows unchanged',()=>{
 const old=structuredClone(k);delete old.initialWinnerVoteReview;
 const a=C.council1989Coverage(old,t,p),b=C.council1989Coverage(k,t,p),ar=E.records(a),br=E.records(b);
 assert.equal(ar.length,194);assert.equal(br.length,194);
 const x=ar.map((r,i)=>[r,br[i]]).filter(([l,r])=>l.votes!==r.votes);
 assert.deepEqual(x.map(([l,r])=>[r.district,r.number,r.name,l.votes,r.votes,r.elected,r.votesVerified,r.initialElectedNotice]),[['第2选区',7,'賈先德',11636,11836,true,true,'七十八中選一字第二七八二九號'],['第5选区',4,'陳田錨',19623,19622,true,true,'七十八中選一字第二七八二九號']]);
 const omit=r=>Object.fromEntries(Object.entries(r).filter(([f])=>!['votes','sourceStatus','votesVerified','initialElectedNotice','initialElectedEvidence'].includes(f)));
 for(let i=0;i<ar.length;i++){if(ar[i].votes===br[i].votes)assert.deepEqual(br[i],ar[i]);else assert.deepEqual(omit(ar[i]),omit(br[i]));}
 const ka=b.counties.find(z=>z.county==='原高雄市'),prior=a.counties.find(z=>z.county==='原高雄市');
 assert.equal(prior.earlyAuditGaps.length,2);assert.equal(ka.earlyAuditGaps.length,0);assert.equal(ka.resolvedVoteVariants.length,2);assert.equal(ka.status,'partial_verified');
 assert.equal(ka.rosterVerified,false);assert.deepEqual(ka.city1989Evidence.record.city_official_totals,prior.city1989Evidence.record.city_official_totals);assert.equal(ka.city1989Evidence.record.city_official_totals.valid_votes,null);
 assert.equal(ka.city1989Evidence.record.city_official_totals.invalid_votes,null);
 assert.deepEqual([1,2,3,4,5,6].map(n=>br.filter(r=>r.county==='高雄市'&&r.district==='第'+n+'选区').reduce((s,r)=>s+r.votes,0)),[90637,110427,139635,56933,102690,150661]);
 assert.equal(br.filter(r=>r.county==='高雄市'&&r.elected===true).length,43);
 assert.equal(k.candidates.find(c=>c.district_no===2&&c.candidate_no===7).votes_as_printed,11636);assert.equal(k.candidates.find(c=>c.district_no===5&&c.candidate_no===4).votes_as_printed,19623);
 assert.equal(k.initialWinnerVoteReview.rows.length,43);
 assert.equal(k.initialWinnerVoteReview.rows.filter(x=>x.announcementVotes===x.localVotes).length,41);
});
test('reject wrong source page, notice, correction, scope, other winner or inferred city statistics',()=>{
 for(const mutate of [
 x=>x.initialWinnerVoteReview.noticeDate='1989-12-10',x=>x.initialWinnerVoteReview.source.pageRenderSha256[0]='0'.repeat(64),x=>x.initialWinnerVoteReview.rows[0].announcementVotes++,
 x=>x.initialWinnerVoteReview.adoptions[0].originalPrintedName='錯誤姓名',x=>x.initialWinnerVoteReview.adoptions[1].adoptedVotes++,x=>x.initialWinnerVoteReview.adoptions[0].pdfPage=8,
 x=>x.initialWinnerVoteReview.candidateTotals.afterCity++,x=>x.initialWinnerVoteReview.candidateTotals.cityStatisticsAdopted=true,x=>x.city_official_totals.valid_votes=650983,
 x=>x.discrepancies_pending_primary[1].adjudicated_value=11836
 ]){const corrupt=structuredClone(k);mutate(corrupt);assert.throws(()=>C.council1989Coverage(corrupt,t,p),/1989市议员档案核验失败/);}
});
