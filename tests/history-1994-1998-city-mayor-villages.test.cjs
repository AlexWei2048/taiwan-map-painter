const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1994/1998 direct original city mayor returns, wrong-election exclusion and exact historical reference',()=>{
 const reg=read('assets/village-geography.json');
 for(const [y,c,n,v,m] of [[1994,'63000',435,1740,370],[1994,'64000',466,2330,230],[1998,'63000',435,1305,370],[1998,'64000',464,1856,289]]){
  const s=read('assets/village-elections/'+y+'-mayor-regional/'+c+'.json');assert.equal(s.units.length,n);assert.equal(s.units.reduce((a,u)=>a+u.votes.length,0),v);assert.deepEqual(C.validate(s),[]);
  const plan=C.shardGeometrySelection(reg,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(s,plan.files.flatMap(read)).size,m);
  if(y===1994&&c==='64000'){assert.equal(s.verification.nccu.villageMirrorWrongElection,true);assert.equal(s.verification.nccu.cityPartySummaryOnly,true);assert.ok(s.provenance.some(x=>x.id==='cec-official-signed-roster'));assert.ok(!s.provenance.some(x=>x.id?.includes('高雄-votes')))}
  if(y===1998&&c==='63000')assert.deepEqual(s.candidates.find(x=>x.number==='3').originalSourceNameVariant.slice(0,2),['王建火宣','王建煊']);
 }
});

