const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),{verifiedMayor1993BracketSource:V}=require('../scripts/village-reconciliation.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),read=f=>fs.readFileSync(path.join(__dirname,'..',f));
test('1993 Penghu bracket proof still verifies exact original bytes after two approved supplemental map metadata additions',()=>{
 for(const [cycle,expected]of [['1992-legislative-regional','73bcddcee816f83165b85b42f8f380fadc0331a621b4a48b7bdb762f7a3eb191'],['1994-governor-regional','539a3d18cfcd0ff669f419e9e06ef4e24d461ca60b93dc54ed32b9b29277c7e6']]){
  const b=read('assets/village-elections/'+cycle+'/10016.json'),old=V(b,'10016',cycle,expected),actual=JSON.parse(b);delete actual.penghuShiliReferenceSupplement;A.deepEqual(old,actual);
  const reconstructed=Buffer.concat([b.subarray(0,b.lastIndexOf(Buffer.from(',"penghuShiliReferenceSupplement":'))),Buffer.from('}\n')]);A.equal(hash(reconstructed),expected);A.deepEqual(V(reconstructed,'10016',cycle,expected),old);
  const changed=JSON.parse(b);changed.units[0].votes[0][1]++;A.throws(()=>V(Buffer.from(JSON.stringify(changed)+'\n'),'10016',cycle,expected),/digest/);
  A.throws(()=>V(b,'10020',cycle,expected),/digest/);
  const changedMeta=JSON.parse(b);changedMeta.penghuShiliReferenceSupplement.mapId='10016010030';A.throws(()=>V(Buffer.from(JSON.stringify(changedMeta)+'\n'),'10016',cycle,expected),/digest/);
 }
});
