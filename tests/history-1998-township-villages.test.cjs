const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1998 township village results preserve original name variants, held scopes and dated historical maps',()=>{
 const d=read('assets/village-elections/manifest.json').datasets.find(x=>x.id==='1998-township-regional'),reg=read('assets/village-geography.json');let groups=0,votes=0,maps=0,derived=0,variants=0,towns=0;
 assert.equal(d.counties.some(x=>x.code==='09007'),true);
 const matsu=read(d.counties.find(x=>x.code==='09007').file);assert.deepEqual(matsu.coverage.remainingTowns,['北竿乡','莒光乡']);assert.deepEqual([matsu.units.length,matsu.units.filter(u=>u.unitType==='combined').length,Object.keys(matsu.historicalReferenceScope.unitCodes).length,Object.keys(matsu.historicalReferenceScope.combinedCodes).length],[4,3,1,3]);
 for(const e of d.counties){const s=read(e.file);assert.deepEqual(C.validate(s),[]);groups+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);towns+=new Set(s.units.map(u=>u.townCode)).size;variants+=s.candidates.filter(c=>c.originalSourceNameVariant).length;for(const u of s.units){assert.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));derived+=Number(u.invalidVotesBasis!=='printed');}
 const n=Object.keys(s.historicalReferenceScope.unitCodes).length,plan=C.shardGeometrySelection(reg,s);if(n){assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(originalReferenceMatches(C,s,plan.files.flatMap(read)).size,n);maps+=n;}else assert.equal(plan.status,'boundary_pending');
 }
 assert.deepEqual([d.counties.length,groups,votes,maps,towns,derived,variants],[18,5785,15638,2479,316,21,5]);
});
