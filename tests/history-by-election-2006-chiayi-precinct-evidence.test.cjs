'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2006 Chiayi precinct evidence preserves original grain and both runtime mirrors',()=>{
 const id="by:legislative:2006-03-11:嘉义市:all",dir="sources/history-expansion/research/2006-chiayi-shoufeng-precincts/";
 const asset=read('assets/history-by-elections.json'),source=read('sources/history-by-election-gazette-returns.json');
 const c=asset.contests.filter(x=>x.id===id);assert.equal(c.length,1);const contest=c[0],mirror=source[id],proposal=read(dir+'chiayi-precinct-attach-proposal.json'),intake=read(dir+'precinct-intake.json').chiayi;
 assert.deepEqual(contest.precinctReturnEvidence,proposal.proposal.value);assert.deepEqual(mirror.precinctReturnEvidence,contest.precinctReturnEvidence);
 for(const k of ['candidates','turnout','town_results'])assert.deepEqual(contest[k],mirror[k]);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',dir,'chiayi-original.pdf'))).digest('hex'),proposal.proposal.value.sourceSha256);
 assert.deepEqual(intake.candidateOrderByBallotNumber,contest.candidates.map(x=>x.name));assert.deepEqual(contest.candidates.map(x=>x.number),[1,2]);
 const rows=intake.precincts.map(r=>Object.fromEntries(intake.precinctColumns.map((k,i)=>[k,r[i]])));assert.equal(rows.length,189);
 const keys=['votes1','votes2','valid','invalid','ballots','issuedNotCast','issued','unused','electorate'];
 for(const [i,r] of rows.entries()){assert.equal(r.station,i+1);for(const k of keys)assert(Number.isInteger(r[k])&&r[k]>=0);assert.equal(r.votes1+r.votes2,r.valid);assert.equal(r.valid+r.invalid,r.ballots);assert.equal(r.ballots+r.issuedNotCast,r.issued);assert.equal(r.issued+r.unused,r.electorate);}
 assert.deepEqual(rows.filter(r=>r.villageSource==='磚').map(r=>r.station),[126,127,128]);
 const parents=[['全市合計',contest,rows],...contest.town_results.map(t=>[t.name,t,rows.filter(r=>r.districtSource===t.name)])];
 assert.deepEqual(parents.map(([n,t,r])=>r.length),[189,90,99]);
 for(const [name,t,rr] of parents){const sum=k=>rr.reduce((a,r)=>a+r[k],0);for(const k of ['electorate','ballots','valid','invalid'])assert.equal(sum(k),t.turnout[k],name+k);for(const v of t.candidates)assert.equal(sum('votes'+v.number),v.votes);}
 assert.equal(proposal.geometryOrVillageMappingProposed,false);assert.equal(proposal.shoufengIncluded,false);
 const q=read('reports/village-by-election-queue.json').tasks.find(t=>t.id==='village:'+id);
 assert.equal(q.state,'partial');assert.deepEqual(q.fields,['actual_scope','boundary','mapping']);
 assert.equal(q.verifiedVillageReturns?.units,108);
 assert.equal(q.verifiedVillageReturns?.grain,'official_workbook_historical_village_rollup');
 assert.equal(q.verifiedVillageReturns?.mapRenderable,false);
 assert.deepEqual(q.verifiedVillageReturns?.fields,['original_returns','statistics']);
 assert.equal(q.verifiedElectionRoster?.administrativeUnits,108);
 assert.deepEqual(q.verifiedElectionRoster?.fields,['election_date_roster']);
 assert.notEqual(q.verifiedVillageReturns?.file,contest.precinctReturnEvidence.evidenceReport);
 assert(!read('assets/village-elections/manifest.json').datasets.some(x=>JSON.stringify(x).includes(id)));
});
