const test=require('node:test'),a=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),V=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('Luoshan same-date pinned self-intersection repair keeps 175 neighbors unchanged; 5 actual vote scopes',()=>{
 const old='assets/village-history/2018-11-30/10015.json',repaired='assets/village-history/2018-11-30/10015-luoshan-topology.json',proof=read('reports/research-handoffs/20261222-hualien-luoshan-topology/luoshan-topology-proof.json'),g=read('assets/village-geography.json');
 a.equal(sha(old),proof.priorSHA256);a.equal(sha(repaired),proof.renderSHA256);a.equal(proof.electionDayExact,false);a.equal(proof.overlapNeighbor,'10015100010');a.ok(proof.overlapSliverArea/proof.repairedArea<1e-6);a.ok(Math.abs(proof.originalArea-proof.repairedArea)/proof.repairedArea<1e-6);
 const f=read(repaired);a.deepEqual(f.filter(x=>x.id!=='10015100006'),read(old));a.equal(f.length,176);a.equal(f.find(x=>x.id==='10015100006').nameOfficial,'羅山村');
 for(const k of ['mayor-regional','council-regional','council-plains','council-mountain','township-regional']){
  const s=read('assets/village-elections/2018-'+k+'/10015.json'),p=V.shardGeometrySelection(g,s);a.deepEqual([p.status,p.exactElectionDayBoundary,p.files],['historical_reference',false,[repaired]]);
  const m=V.shardReferenceMatches(s,f),u=s.units.find(x=>x.nameOfficial==='羅山村');a.equal(m.size,176);a.equal(m.get(u.id).id,'10015100006');
  const bad=structuredClone(s);bad.historicalReferenceScope.unitCodes[u.id]='10015100010';a.equal(V.shardGeometrySelection(g,bad).status,'boundary_pending');
 }
});
