const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2002/2006 direct city mayor village rows retain all reconciled ballots and only pinned historical references',()=>{
 const reg=read('assets/village-geography.json');
 for(const [y,c,n,v,m] of [[2002,'63000',449,898,224],[2002,'64000',463,2315,289],[2006,'63000',413,2478,182]]){
  const s=read('assets/village-elections/'+y+'-mayor-regional/'+c+'.json');assert.equal(s.units.length,n);assert.equal(s.units.reduce((a,u)=>a+u.votes.length,0),v);assert.deepEqual(C.validate(s),[]);
  const plan=C.shardGeometrySelection(reg,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(s,plan.files.flatMap(read)).size,m);
  const bad={...s,historicalReferenceScope:{...s.historicalReferenceScope,unitCodes:{}}};assert.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');
 }
});
