const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),cov=require('../history-coverage.js'),leg=require('../history-legislative.js'),tt=require('../history-legislative-turnout.js'),norm=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
const proofPath='sources/history-expansion/research/kinmen-lienchiang-1992-1998-original-crosscheck/1998-lienchiang-regional-direct-replay-20261227.json',origPath='sources/history-expansion/research/kinmen-lienchiang-1992-1998-original-crosscheck/evidence.json',evPath='reports/coverage-evidence-v2.json',copy=o=>JSON.parse(JSON.stringify(o)),raw=p=>JSON.parse(fs.readFileSync(path.join(root,p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>raw(p)});
async function setup(){return{snapshot:await leg.load(1998,fetcher),turnout:await tt.load(1998,fetcher),evidence:raw(evPath)}}
test('1998 Lienchiang regional original table exactly verifies only its regional source',async()=>{
 const {snapshot,turnout,evidence}=await setup(),before=copy(snapshot);
 const options=await cov.prepareOptions(snapshot,'legislative',{evidence,turnout,fetcher}),out=cov.analyze(snapshot,'legislative',norm,options),c=out.counties.find(c=>c.county==='连江县');
 const checks=c.verificationChecks.filter(x=>x.report===proofPath);assert.equal(c.sourceState,'verified');assert.equal(c.verificationStatus,'partial');
 assert.deepEqual(checks.map(x=>x.kind),['regional_profile','regional_town_vote_cells','ballot_town_profiles']);assert(checks.every(x=>x.passed&&x.electorate==='regional'));
 assert.deepEqual(checks[0].actual,[4734,2755,2443,312]);
 assert.deepEqual(checks[1].actual,[['东引乡',1,303],['北竿乡',1,399],['南竿乡',1,1488],['莒光乡',1,253]]);
 assert.deepEqual(checks[2].actual,[['东引乡',515,333,303,30],['北竿乡',929,503,399,104],['南竿乡',2638,1638,1488,150],['莒光乡',652,281,253,28]]);
 assert.deepEqual(snapshot,before);
 const p=snapshot.rows.find(r=>r.electorate==='plains'&&r.county==='连江县'&&r.level==='county'&&r.votes>0);assert.equal(p.name,'章仁香');assert.equal(p.votes,1);
});
test('invalid or absent original, exact turnout and candidate mismatch never promote source',async()=>{
 const base=await setup();
 for(const variant of ['bad-source-sha','bad-station-vote','wrong-candidate','original-missing','original-altered','turnout-mismatch','snapshot-town-mismatch','proof-unavailable']){
 const snapshot=copy(base.snapshot),turnout=copy(base.turnout);
 if(variant==='turnout-mismatch')turnout.ballots.regional.town['连江县']['南竿乡'][0]++;
 if(variant==='snapshot-town-mismatch')snapshot.rows.find(r=>r.level==='town'&&r.electorate==='regional'&&r.county==='连江县').votes++;
 const f=async p=>{p=p.split('?')[0];if(p===proofPath){let x=raw(p);if(variant==='bad-source-sha')x.source.sha256='0'.repeat(64);if(variant==='bad-station-vote')x.stations[0].regionalCandidateVotes[0]++;if(variant==='wrong-candidate')x.candidate.id+='x';return{ok:variant!=='proof-unavailable',json:async()=>x}}if(p===origPath){let x=raw(p);if(variant==='original-altered')x.lienchiang1998.rows[0].regionalCandidateVotes[0]++;return{ok:variant!=='original-missing',json:async()=>x}}return fetcher(p)};
 const o=await cov.prepareOptions(snapshot,'legislative',{evidence:base.evidence,turnout,fetcher:f});assert.notEqual(o.evidence.entries.find(x=>x.year===1998&&x.office==='legislative'&&x.county==='连江县').sourceVerified,true,variant);assert.equal(o.evidence.verifiedChecks.filter(x=>x.report===proofPath).length,0,variant);
 }
});
test('both entry html files and coverage loader carry new cache marker',()=>{
 for(const p of ['index.html','map-v60.html'])assert.match(fs.readFileSync(path.join(root,p),'utf8'),/data-history-loader-version-chain="[^"]*lienchiang1998-regional-source-replay-v1/);
 assert.match(fs.readFileSync(path.join(root,'history-loader.js'),'utf8'),/versions\['history-coverage\.js'\]\s*\+='[^']*lienchiang1998-regional-source-replay-v1/);
});
