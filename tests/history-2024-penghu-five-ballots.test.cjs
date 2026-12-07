const test=require('node:test'),assert=require('node:assert/strict');
const {appendPenghu2024FiveBallots:apply}=require('../history-coverage.js');
const proof=require('../sources/history-expansion/research/2024-penghu-five-ballots/evidence.json');
const evidence={entries:['president','legislative'].map(office=>({year:2024,office,county:'澎湖县',rosterVerified:true,sourceVerified:false,boundaryVerified:false}))};
const turnout=require('../assets/history-legislative-turnout-2024.json');
for(const office of ['president','legislative']){
 const snapshot=require('../assets/history-'+office+'-2024.json');
 test('Penghu 2024 '+office+' original geography',()=>{
  const out=apply(snapshot,office,evidence,turnout,proof);
  const e=out.entries.find(e=>e.office===office);
  assert.equal(e.geographyVerified,true);assert.equal(e.sourceVerified,false);assert.equal(e.boundaryVerified,false);
  assert.equal(out.entries.find(e=>e.office!==office).geographyVerified,undefined);
  const tampered=structuredClone(snapshot);tampered.rows.find(r=>r.county==='澎湖县'&&r.level==='town').votes++;
  assert.strictEqual(apply(tampered,office,evidence,turnout,proof),evidence);
  const invalid=structuredClone(proof);invalid.ballots[office==='president'?'president':'party'].rows.pop();
  assert.strictEqual(apply(snapshot,office,evidence,turnout,invalid),evidence);
 });
}
