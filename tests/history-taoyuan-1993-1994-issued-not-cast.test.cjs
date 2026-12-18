const test=require('node:test'),assert=require('node:assert/strict');
const report=require('../reports/research-handoffs/20261218-161-162-taoyuan-ballot-controls.json');
test('Taoyuan Guishan and Yangmei add only two separately sourced ballot-accounting observations',()=>{
 for(const x of report.candidates) {
  for(const target of x.targets) {
   const a=require('../'+target.path),obj=target.pointer.split('/').slice(1,-1).reduce((o,k)=>o[k],a);
   assert.equal(obj.issued_not_cast,x.value);
   assert.deepEqual(Object.fromEntries(Object.keys(x.coreControls).map(k=>[k,obj[k]])),x.coreControls);
   assert.equal(obj.ballots_cast,obj.valid_votes+obj.invalid_votes);
   assert.equal(obj.ballot_accounting_source_url,report.evidence.find(e=>e.id===x.evidenceId).url);
  }
 }
 assert.equal(report.candidates.length,2);
});
