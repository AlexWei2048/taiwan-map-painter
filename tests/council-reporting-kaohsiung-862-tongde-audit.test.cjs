'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../scripts/council-reporting-kaohsiung-803-mountain-audit.cjs'),read=p=>JSON.parse(fs.readFileSync(p));
const s=read(A.dataFile),parent=read('assets/history-2026.json');
test('862 separate audit reverses exactly one, then old 161 and all parent checks remain',()=>{
 const n=A.check862(read,s,parent),prior=A.prior862(s),o=A.audit(read,prior,parent),next=A.audit(read,s,parent);
 assert.deepEqual(n.base,prior);assert.equal(prior.units.length,787);
 assert.equal(o.newGroups,787);assert.equal(o.archiveOnlyGroups,27);assert.equal(o.mountain161ExtensionGroups,161);assert.equal(o.allParentRowsReconciled,true);
 assert.equal(next.newGroups,788);assert.equal(next.archiveOnlyGroups,26);assert.equal(next.mountain161ExtensionGroups,161);assert.equal(next.mountain862ExtensionGroups,1);assert.equal(next.allParentRowsReconciled,true);assert.equal(next.checks,o.checks+n.checks);assert.ok(n.checks>=40);
});
test('862 exact amendment audit rejects shifted Ansheng, nonzero1205, incorrect fields and false legal geometry',()=>{
 for(const edit of [
  x=>x.units.at(-1).stationIds.push('1211'),
  x=>x.units.at(-1).statistics.registered_voters=5,
  x=>x.units.at(-1).votes[0][1]=2,
  x=>x.mountain862Reference.electionDayLegalBoundary=true,
  x=>x.units.at(-1).sourceCode='64000050052',
  x=>x.units.at(-1).stationEvidence[1].scopeStatus='active_same_ballot_full_coverage',
  x=>x.acceptance.mountain862Extension.units=2,
  x=>delete x.mountain862Reference,
  x=>delete x.units[0].statistics.valid_votes
 ]){const x=structuredClone(s);edit(x);assert.throws(()=>A.audit(read,x,parent));}
});
