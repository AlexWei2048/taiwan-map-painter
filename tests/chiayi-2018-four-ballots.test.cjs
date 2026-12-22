const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const j=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Chiayi 2018 direct village originals and scoped dated references; 13 city changes stay uncolored',()=>{
 const g=j('assets/village-geography.json');for(const [o,b,c,units,votes,matches,checks] of [['council','regional','10020',84,1809,71,94],['council','regional','10010',357,3544,357,264],['council','mountain','10010',357,714,357,42],['township','regional','10010',357,708,357,107]]){
  const s=j('assets/village-elections/2018-'+o+'-'+b+'/'+c+'.json');a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);a.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0),s.verification.formalChecks],[units,votes,checks]);
  const p=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,p.files.flatMap(j));a.deepEqual([p.status,p.date,p.exactElectionDayBoundary,m.size],['historical_reference','2018-11-30',false,matches]);
  const wrong=structuredClone(s);wrong.office='president';a.equal(V.shardGeometrySelection(g,wrong).status,'boundary_pending');
  if(c==='10010'){const u=s.units.find(x=>x.nameOfficial==='太興村');a.equal(m.get(u.id).id,'10010150014');}else a.equal(s.units.filter(u=>!m.has(u.id)).length,13);
 }
 const t=j('reports/research-handoffs/20261222-chiayi-county-2018-three-ballots/xikou-votetw-crosscheck.json');a.deepEqual([t.exactVotes,t.exactStatistics,Object.keys(t.rows).length],[56,56,14]);
 const old='assets/village-history/2018-11-30/10010.json',fixed='assets/village-history/2018-11-30/10010-taixing-precision.json',proof=j('reports/research-handoffs/20261222-chiayi-county-taixing-precision/taixing-precision-proof.json');
 a.equal(sha(old),proof.priorSHA256);a.equal(sha(fixed),proof.renderSHA256);a.equal(proof.rawGeometryValid,true);a.equal(proof.rounded2Valid,false);a.equal(proof.rounded4Valid,true);a.equal(proof.neighborsChecked,17);a.deepEqual(j(fixed).filter(x=>x.id!=='10010150014'),j(old));
 const m=j('assets/village-elections/2018-mayor-regional/10010.json'),p=V.shardGeometrySelection(g,m);a.equal(V.shardReferenceMatches(m,p.files.flatMap(j)).size,357);
});
