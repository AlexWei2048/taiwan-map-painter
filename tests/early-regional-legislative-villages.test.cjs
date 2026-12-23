const pre2002=require('../reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json').scopes;
const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
test('1995, 1998 and 2001 regional legislative official village rows, valid historical reference maps and explicit gaps',()=>{
 for(const [year,n,v,m,county] of [[1995,7510,122242,2990,25],[1998,7702,120561,3376,25],[2001,7458,127236,3516,25]]){
  const d=M.datasets.find(x=>x.id===year+'-legislative-regional');a.ok(d);a.equal(d.counties.length,county);a.equal(d.unitCount,n);a.equal(d.candidateVoteCells,v);
  let count=0,held=0;for(const e of d.counties){const s=require('../'+e.file);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);const p=C.shardGeometrySelection(G,s),codes=(s.countyCode==='63000'?pre2002[[s.year,s.office,s.ballot].join('-')]?.unitCodes:null)||s.historicalReferenceScope.unitCodes;
   const g=p.files.flatMap(x=>require('../'+x)),r=originalReferenceMatches(C,s,g);a.equal(r.size,Object.keys(codes).length,e.file);count+=r.size;held+=s.coverage.excludedOriginalUnits;
   const b=C.shardCombinedReferences(s,g);a.equal(p.status,r.size||b.size?'historical_reference':'boundary_pending');if(r.size||b.size){a.equal(p.exactElectionDayBoundary,false);a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2004-12-11'}).status,'boundary_pending');a.ok(s.units.filter(x=>x.unitType!=='village').every(x=>!r.has(x.id)));}
   if(s.units.length){const bad=structuredClone(s);bad.units[0].votes[0][1]++;a.ok(reconcile(bad).issues.length>0);}
  }a.equal(count,m);a.equal(held,year===2001?257:0);
 }
});

