'use strict'; const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');const local=process.env.HSINCHU_COUNTY_2020_LOCAL;const root=local||path.resolve(__dirname,'..');const C=require(path.join(root,local?'history-coverage-patched.js':'history-coverage.js')),s=require(path.join(root,local?'history-legislative-2020.json':'assets/history-legislative-2020.json')),e=require(path.join(root,local?'coverage-evidence-v2.json':'reports/coverage-evidence-v2.json')),t=require(path.join(root,local?'history-legislative-turnout-2020.json':'assets/history-legislative-turnout-2020.json')),p=require(path.join(root,local?'proof.json':'sources/history-expansion/research/2020-hsinchu-county-legislative-four-ballots-source/evidence.json')),m=require(path.join(root,local?'history-legislative-candidates.js':'assets/history-legislative-candidates.js'))['2020'].candidates;
s.candidacies=s.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);
const counties=Object.keys(p.counties),apply=(ss=s,tt=t,pp=p,office='legislative')=>C.appendHsinchuCounty2020LegislativeSource(ss,office,e,tt,pp),verified=ev=>ev.entries.filter(x=>x.year===2020&&x.office==='legislative'&&counties.includes(x.county)&&x.sourceVerified).map(x=>x.county).sort(),clone=x=>structuredClone(x), analysis=ev=>C.analyze(s,'legislative',undefined,{turnout:t,evidence:ev}).counties;
test('one actual scope verified without raw data or geography changes',()=>{const before=JSON.stringify(s),old=analysis(e),out=apply();assert.deepEqual(verified(e),[]);assert.deepEqual(verified(out),counties.slice().sort());for(const row of analysis(out)){const b=old.find(x=>x.county===row.county);if(counties.includes(row.county)){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});assert.deepEqual(row.geographyGaps,b.geographyGaps)}else assert.deepEqual(row,b)}assert.equal(JSON.stringify(s),before)});
test('tampered proof and wrong election cannot promote',()=>{for(const change of [q=>q.officialArchive.rangeSha256='changed',q=>q.counties['新竹县'].regionalDistricts['01'].stations[0][3][0]++,q=>q.counties['新竹县'].regionalDistricts['01'].nccuCandidateRows[0][0]='tamper']){const q=clone(p);change(q);assert.deepEqual(verified(apply(s,t,q)),[])}assert.deepEqual(verified(apply({...s,year:2024})),[]);assert.deepEqual(verified(apply(s,t,p,'council')),[])});
test('runtime vote, turnout and candidate mismatch fail only affected county',()=>{const county='新竹县',remaining=counties.filter(x=>x!==county).sort();const v=clone(s);v.rows.find(r=>r.county===county&&r.level==='town'&&r.electorate==='party').votes++;assert.deepEqual(verified(apply(v)),remaining);const tt=clone(t);tt.ballots.mountain.county[county][1]++;assert.deepEqual(verified(apply(s,tt)),remaining);const c=clone(s);c.candidacies.find(r=>r.candidacy_id===p.counties[county].candidates[0][0]).gender='女';assert.deepEqual(verified(apply(c)),remaining)});
test('prepareOptions actual load and rejection',async()=>{const opts=await C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:async url=>({ok:url.includes('2020-hsinchu-county-legislative-four-ballots-source'),json:async()=>p})});assert.deepEqual(verified(opts.evidence),counties.slice().sort());});
test('both districts preserve same ballot numbers independently and reject mismatched scope',()=>{
 const county='新竹县',v=clone(s),r=v.rows.find(r=>r.county===county&&r.electorate==='regional'&&r.level==='town'&&r.district.endsWith('01选区'));r.district=county+'第02选区';assert.deepEqual(verified(apply(v)),[]);
 const tt=clone(t);tt.ballots.regional.district[county]['1'][2]++;assert.deepEqual(verified(apply(s,tt)),[]);
 const tc=clone(t);tc.ballots.regional.county[county][0]++;assert.deepEqual(verified(apply(s,tc)),[]);
 const cc=clone(s);cc.contests.find(r=>r.county_name===county&&r.electorate==='regional').valid_votes++;assert.deepEqual(verified(apply(cc)),[]);
 const more=clone(s);more.rows.push({...more.rows.find(r=>r.county===county&&r.electorate==='regional'&&r.level==='town')});assert.deepEqual(verified(apply(more)),[]);
 const q=clone(p);q.counties[county].regionalDistricts['01'].towns['010']='竹东镇';assert.deepEqual(verified(apply(s,t,q)),[]);
});
test('actual archived originals, two legal district scopes with exactly one split township, and raw count',()=>{
 const fs=require('node:fs'),crypto=require('node:crypto'),d=local?root:path.join(root,'sources/history-expansion/research/2020-hsinchu-county-legislative-four-ballots-source'),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(d,f))).digest('hex');
 assert.equal(hash('nccu.html'),p.nccu.candidateSha256);assert.equal(hash('nccu-profile.html'),p.nccu.profileSha256);assert.equal(hash('signed.pdf'),p.announcement.signedSha256);
 const x=p.counties['新竹县'],b=[...Object.values(x.ballots),...Object.values(x.regionalDistricts)];for(const q of Object.values(x.ballots))assert.equal(hash(q.taiwanVotes.file),q.taiwanVotes.sha256);assert.equal(hash(x.regionalTaiwanVotes.file),x.regionalTaiwanVotes.sha256);
 assert.deepEqual(Object.values(x.regionalDistricts).map(q=>q.candidates.length),[6,7]);assert.equal(new Set(Object.values(x.regionalDistricts).flatMap(q=>Object.values(q.towns))).size,13);
 assert.equal(b.reduce((n,q)=>n+q.stations.length,0),1780);assert.equal(b.reduce((n,q)=>n+q.stations.length*q.projectOrder.length,0),20695);assert.equal(b.reduce((n,q)=>n+q.summaries.length*q.projectOrder.length,0),664);assert.equal(b.reduce((n,q)=>n+q.summaries.length*4,0)+4,236);
});
test('Zhubei original split stays separate, exact combined whole township only',()=>{
 const county='新竹县',x=p.counties[county],town='竹北市';
 assert.deepEqual(x.splitTownDistrictStats[town],{'01':[31434,23758,23031,727],'02':[104852,82107,80898,1209]});
 assert.deepEqual(x.regionalTownStats[town],[136286,105865,103929,1936]);assert.deepEqual(t.ballots.regional.town[county][town],x.regionalTownStats[town]);
 for(const id of ['01','02']){
  const q=clone(p);q.counties[county].splitTownDistrictStats[town][id][0]++;assert.deepEqual(verified(apply(s,t,q)),[]);
  const v=clone(s);v.rows.find(r=>r.county===county&&r.electorate==='regional'&&r.town===town&&r.district.endsWith(id+'选区')).votes++;assert.deepEqual(verified(apply(v)),[]);
 }
 const tt=clone(t);tt.ballots.regional.town[county][town][0]++;assert.deepEqual(verified(apply(s,tt)),[]);
 const vv=clone(s),r=vv.rows.find(r=>r.county===county&&r.electorate==='regional'&&r.town===town&&r.district.endsWith('01选区'));r.district=county+'第02选区';assert.deepEqual(verified(apply(vv)),[]);
 const q=clone(p);q.counties[county].regionalDistricts['01'].summaries.find(r=>r[0]===town)[2]=[136286,105865,103929,1936];assert.deepEqual(verified(apply(s,t,q)),[]);
 assert.equal(Object.keys(x.regionalTownStats).length*4+2*4+4+Object.values(x.ballots).reduce((n,b)=>n+b.summaries.length*4,0),232);
});
