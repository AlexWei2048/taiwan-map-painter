'use strict';
const a=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),L=require('../history-local.js');
const data=require('../assets/history-local-1994.json'),proof=require('../sources/history-expansion/research/1994-dongshi-single-candidate-identity/evidence.json');
test('1994 Dongshi one named partial winner has derived votes only, original printed variant remains evidence',()=>{
 const p=data.partialTownshipReturns.filter(x=>x.county==='臺中縣').flatMap(x=>x.winners||[]).filter(x=>x.town==='東勢鎮');
 a.equal(p.length,1);const w=p[0];a.deepEqual([w.name,w.gender,w.incumbent_at_election,w.votes,w.ballot_number,w.party_recommendation],['楊明諭','男',true,28968,null,null]);
 a.equal(w.votes_method,'derivedSingleCandidate');a.equal(w.votes_source_sha256,proof.originals[1].sha256);a.equal(proof.identity.printedVariant,'楊明論');
 a.equal(proof.formal.existingProfile.candidate_count,1);a.equal(proof.formal.existingProfile.valid_votes,28968);a.equal(proof.formal.existingProfile.ballots_cast,28968+2373);
});
test('Dongshi partial asset uses independent current version but cumulative council/mayor trend input remains old',()=>{
 const code=fs.readFileSync('history-local.js','utf8');
 a.ok(code.includes("yunlin1994-township-v1-dongshi-single-candidate-v1-penghu1994-registration-gender-v1-nantou1994-shueili-gender-v1':(year"));
 a.ok(JSON.parse(L.trendSummarySourceVersion()).includes('assets/history-local-1994.json?v=20261126-municipal-roster-v73'));
 a.ok(!L.trendSummarySourceVersion().includes('dongshi-single-candidate-v1'));
 a.ok(!L.trendSummarySourceVersion().includes('penghu1994-registration-gender-v1'));
});
