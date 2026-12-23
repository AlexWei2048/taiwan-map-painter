const pre2002=require('../reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json').scopes;
const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('1996 assembly regional village source retains 56 contest rosters, exact 369 town totals and pinned historical reference maps',()=>{
 const m=read('assets/village-elections/manifest.json'),d=m.datasets.find(x=>x.id==='1996-national-assembly-regional'),reg=read('assets/village-geography.json');let groups=0,votes=0,maps=0,derived=0,zeros=0,ids=new Set(),towns=0;
 for(const e of d.counties){const s=read(e.file);assert.deepEqual(C.validate(s),[]);groups+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);towns+=new Set(s.units.map(u=>u.townCode)).size;for(const u of s.units){ids.add(u.contestId);assert.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));derived+=Number(u.invalidVotesBasis!=='printed');zeros+=u.derivedVoteZeros.length;if(u.sourceTownAlias)assert.ok(!s.historicalReferenceScope.unitCodes[u.id]);}
 const expected=Object.keys(s.countyCode==='63000'?pre2002['1996-national-assembly-regional'].unitCodes:s.historicalReferenceScope.unitCodes).length,plan=C.shardGeometrySelection(reg,s);if(expected){assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);const matches=originalReferenceMatches(C,s,plan.files.flatMap(read));assert.equal(matches.size,expected);maps+=matches.size;}else if(e.code==='09007'){assert.equal(plan.status,'historical_reference');assert.equal(C.shardCombinedReferences(s,plan.files.flatMap(read)).size,7);}else assert.equal(plan.status,'boundary_pending');
 }
 assert.deepEqual([d.counties.length,groups,votes,maps,towns,ids.size,derived,zeros],[25,7501,60521,3114,369,56,74,18]);
});

