const assert=require('node:assert/strict');
const {test}=require('node:test');
const Local=require('../history-local.js');
const raw=require('../assets/history-local-1994-council.json');
const evidence=require('../sources/history-expansion/research/1994-lienchiang-council-d4-gender/evidence.json');
const select=a=>a.districts.find(x=>x.county==='連江縣'&&x.number===4&&x.electorate==='regional');
test('1994 Dongyin contemporary stated gender identity and official vote crosscheck: exactly one addition',()=>{
 const base=structuredClone(raw),before=select(base);
 assert.deepEqual(before.candidates,evidence.archive.candidates);
 assert.equal(evidence.sources.newspaper.sha256,'ee3fccdb484f7a6ad19b40112c11c2c8b42ea4344f086d6886afdd642cbc60f5');
 assert.equal(evidence.sources.newspaper.pdfPage,9);
 assert.equal(evidence.sources.newspaper.directStatement,'首位女性候選人陳鳳儀');
 assert.deepEqual(evidence.sources.officialResults.candidates,[['陳杭輝',192,true],['陳鳳儀',104,false]]);
 const after=Local.applyLienchiang1994CouncilGenderEvidence(base),d=select(after);
 const expected=structuredClone(before);expected.candidates[0][4]='女';expected.gender_sources={...expected.gender_sources,1:evidence.adoption.proof};
 assert.deepEqual(d,expected);
 assert.deepEqual(base,raw);
 assert.equal(base.districts.flatMap(x=>x.candidates).filter(c=>c[4]).length+1,after.districts.flatMap(x=>x.candidates).filter(c=>c[4]).length);
 for(const [i,x] of base.districts.entries()) if(x!==before)assert.deepEqual(after.districts[i],x);
 assert.equal(d.candidates.reduce((sum,c)=>sum+c[2],0),d.valid_votes);
 assert.equal(d.candidates.filter(c=>c[5]).length,d.seats);
});
test('Dongyin gender cannot attach to altered names, votes, scope, source or known gender',()=>{
 for(const mutate of [d=>d.candidates[0][1]='陳鳳宜',d=>d.candidates[0][2]++,d=>d.candidates[1][2]--,d=>d.candidates[0][4]='男',d=>d.scope='北竿鄉',d=>d.gender_sources={1:{value:'女'}}]){
  const a=structuredClone(raw);mutate(select(a));
  assert.throws(()=>Local.applyLienchiang1994CouncilGenderEvidence(a),/东引议员性别证据对账失败/);
 }
});
