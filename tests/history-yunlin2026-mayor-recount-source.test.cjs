const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const H=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'});
const pth='sources/history-expansion/research/2026-yunlin-mayor-recount-original/proof.json',proof=read(pth),snapshot=read('assets/history-2026.json'),evidence=read('reports/coverage-evidence-v2.json'),overlay=read('assets/history-2026-readjudicated-results.json'),opening=read('sources/history-expansion/research/2026-county-mayor-cec-results-replay/evidence.json');
const scope=e=>e.entries.find(r=>r.year===2026&&r.office==='mayor'&&r.county==='云林县'),copy=structuredClone,by=()=>({s:copy(snapshot),e:copy(evidence),p:copy(proof),r:copy(overlay),o:copy(opening)}),apply=v=>H.appendYunlin2026MayorRecount(v.s,'mayor',v.e,v.p,v.r,v.o);
test('Yunlin initial four candidates and four direct county stats, 12/18 recertification and legal geographic hold',()=>{
 const a=by(),original=copy(a.s),originalOverlay=copy(a.r),out=apply(a),found=scope(out);assert.notEqual(out,a.e);assert.equal(found.sourceVerified,true);assert.equal(found.rosterVerified,true);assert.notEqual(found.geographyVerified,true);assert.notEqual(found.boundaryVerified,true);assert.equal(found.voteVerificationReport,pth);
 assert.deepEqual(out.entries.filter(r=>r!==found),a.e.entries.filter(r=>r!==scope(a.e)));assert.deepEqual(a.s,original);assert.deepEqual(a.r,originalOverlay);assert.equal(out.verifiedChecks.filter(r=>r.report===pth).length,2);
 const actual=H.analyze(a.s,'mayor',N,{evidence:out}).counties.find(r=>r.county==='云林县');assert.deepEqual(actual.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(actual.verificationSummary.passed,2);assert.equal(actual.verificationSummary.conflicts,0);
 assert.deepEqual(a.r.contests['mayor:10009'].rows.map(r=>r.readjudicatedVotes),[3110,178188,178338,2814]);assert.equal(a.r.contests['mayor:10009'].jurisdictionTurnout,null);assert.equal(a.r.contests['mayor:10009'].lowerLevelReturns,null);
});
test('Yunlin gate fails closed on 14 distinct scope/identity/receipt/version/source deviations',()=>{
 const changes=[
  v=>v.p.sources.gazette.finalVotes++,v=>v.p.recountBallotsCast=371358,v=>v.p.recountInvalidVotes=8885,v=>v.p.recountLowerLevelReturns=[],
  v=>v.r.contests['mayor:10009'].rows[2].readjudicatedVotes++,v=>v.r.contests['mayor:10009'].lowerLevelReturns=[],v=>v.r.contests['mayor:10009'].jurisdictionTurnout={},v=>delete v.r.contests['mayor:10009'],v=>v.r.decisionDate='2026-12-12',
  v=>v.o.scopes.find(r=>r.contestId==='mayor:10009').candidates[0].votes++,v=>v.s.candidacies.find(r=>r.candidacy_id==='mayor:10009:003').votes++,v=>v.s.candidacies.find(r=>r.candidacy_id==='mayor:10009:003').incumbent_at_election=true,v=>v.s.contests.find(r=>r.contest_id==='mayor:10009').registered_voters++,v=>scope(v.e).rosterVerified=false
 ];for(const mutate of changes){const a=by();mutate(a);assert.equal(apply(a),a.e);}
});
