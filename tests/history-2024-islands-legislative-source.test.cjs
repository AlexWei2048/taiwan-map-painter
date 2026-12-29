const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.env.ISLAND_2024_LOCAL||path.resolve(__dirname,'..');
const local=!!process.env.ISLAND_2024_LOCAL;
const C=require(path.join(root,local?'history-coverage-fixed.js':'history-coverage.js'));
const read=x=>JSON.parse(fs.readFileSync(path.join(root,x),'utf8'));
const snap=read(local?'history-legislative-2024.json':'assets/history-legislative-2024.json'),turnout=read(local?'history-legislative-turnout-2024.json':'assets/history-legislative-turnout-2024.json'),evidence=read(local?'coverage-evidence-v2.json':'reports/coverage-evidence-v2.json'),proof=read(local?'proof.json':'sources/history-expansion/research/2024-islands-legislative-four-ballots-source/evidence.json');
const metadata=require(path.join(root,local?'history-legislative-candidates.js':'assets/history-legislative-candidates.js'))['2024'].candidates;
for(const c of snap.candidacies)if(metadata[c.candidacy_id]) [c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
const counties=['澎湖县','金门县','连江县'],report='sources/history-expansion/research/2024-islands-legislative-four-ballots-source/evidence.json';
const apply=(s=snap,e=evidence,t=turnout,p=proof,o='legislative')=>C.appendIslands2024LegislativeSource(s,o,e,t,p),isNew=e=>e.entries.filter(x=>x.voteVerificationReport===report).map(x=>x.county).sort();
test('2024 islands real production inputs, exactly three independent source upgrades and no other changes',()=>{
 const out=apply();A.deepEqual(isNew(out),[...counties].sort());
 const changed=out.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(evidence.entries[i])); A.equal(changed.length,3);
 for(const v of changed){const old=evidence.entries.find(x=>x.county===v.county&&x.office==='legislative'&&x.year===2024);A.equal(v.geographyVerified,old.geographyVerified);A.equal(v.boundaryVerified,old.boundaryVerified);}
 const a=C.analyze(snap,'legislative',undefined,{turnout,evidence:out});
 for(const k of counties){const c=a.counties.find(r=>r.county===k);A.equal(c.sourceState,'verified');A.equal(c.status,'core');A.equal(c.verificationSummary.conflicts,0);A.equal(c.verificationSummary.unread,0);A.equal(c.verificationSummary.passed,3);}
});
test('reject wrong proof, wrong office/year, altered vote/statistics/candidate and retain other counties',()=>{
 for(const edit of [p=>p.officialArchive.rangeSha256='0'.repeat(64),p=>p.counties['金门县'].ballots.party.stations[0][3][0]++,p=>p.counties['澎湖县'].candidates[0][7]=false,p=>p.nccu.candidateSha256='0'.repeat(64),p=>p.counties['连江县'].ballots.mountain.summaries[0][2][0]++]){let p=structuredClone(proof);edit(p);A.deepEqual(isNew(apply(snap,evidence,turnout,p)),[])}
 A.deepEqual(isNew(apply(snap,evidence,turnout,proof,'mayor')),[]);
 A.deepEqual(isNew(apply({...snap,year:2022})),[]);
 let s=structuredClone(snap);s.rows.find(r=>r.county==='金门县'&&r.electorate==='plains'&&r.level==='town').votes++;A.deepEqual(isNew(apply(s)),['澎湖县','连江县'].sort());
 s=structuredClone(snap);s.candidacies.find(r=>r.candidacy_id.includes('澎湖县')).incumbent_at_election=false;A.deepEqual(isNew(apply(s)),['金门县','连江县'].sort());
 let t=structuredClone(turnout);t.ballots.mountain.county['连江县'][0]++;A.deepEqual(isNew(apply(snap,evidence,t)),['澎湖县','金门县'].sort());
});
