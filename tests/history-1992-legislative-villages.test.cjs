const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1992 legislative regional village source retains exact 339 town totals and pinned historical reference maps',()=>{
 const m=read('assets/village-elections/manifest.json'),d=m.datasets.find(x=>x.id==='1992-legislative-regional'),reg=read('assets/village-geography.json');let groups=0,votes=0,maps=0,derived=0,zeros=0,ids=new Set(),towns=0;
 const existing=d.counties.filter(e=>e.code!=='09007');assert.equal(d.counties.length,24);assert.equal(d.counties.filter(e=>e.code==='09007').length,1);
 for(const e of existing){const s=read(e.file);assert.deepEqual(C.validate(s),[]);groups+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);towns+=new Set(s.units.map(u=>u.townCode)).size;for(const u of s.units){ids.add(u.contestId);assert.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));derived+=Number(u.invalidVotesBasis!=='printed');zeros+=u.derivedVoteZeros.length;if(u.sourceTownAlias)assert.ok(!s.historicalReferenceScope.unitCodes[u.id]);}
 const expected=Object.keys(s.historicalReferenceScope.unitCodes).length,plan=C.shardGeometrySelection(reg,s);if(expected){assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);const matches=originalReferenceMatches(C,s,plan.files.flatMap(read));assert.equal(matches.size,expected);maps+=matches.size;}else assert.equal(plan.status,'boundary_pending');
 }
 assert.deepEqual([existing.length,groups,votes,maps,towns,ids.size,derived,zeros],[23,6855,108183,2534,339,25,113,0]);
});
