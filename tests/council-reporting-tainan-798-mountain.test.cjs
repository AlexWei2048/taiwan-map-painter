const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const spec=require('../scripts/council-reporting-tainan-798-mountain-audit.cjs');
const core=require('../history-village-core.js'),v=require('../scripts/village-reconciliation.cjs');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),s=read(spec.dataFile),p=read('assets/history-2026.json');
test('Tainan mountain publishes 473 formal returns; 125 original and five overlap witnesses never count twice',()=>{
 a.deepEqual(core.validate(s),[]);a.deepEqual([s.units.length,s.units.filter(x=>x.unitType==='combined').length,s.units.reduce((n,x)=>n+x.votes.length,0),s.mapRenderable],[473,46,946,false]);
 a.deepEqual(v.reconcile(s),{checks:276,issues:[]});a.ok(s.units.every(x=>!x.stationIds.includes('0423')));
 const archive=read(spec.oldFile).units.filter(x=>x.stationEvidence.some(v=>v.station==='0423'));a.equal(archive.length,1);a.equal(archive[0].statisticsAfter.valid_votes,3);
});
test('Missing physical row, double counting, unsupported boundary or 0423 reassignment fail the scoped intake',()=>{
 for(const change of [d=>d.units[0].stationIds[0]='0423',d=>d.units[0].votes[0][1]++,d=>d.units[0].sourceRows[0]++,d=>d.units[0].boundaryStatus='exact',d=>d.units.pop()]){
  const d=structuredClone(s);change(d);a.throws(()=>spec.audit(read,d,p));
 }
});

test('427 Tainan Mountain single references and 46 whole groups; 0423 remains isolated',()=>{
 const g=read('assets/village-geography.json'),plan=core.shardGeometrySelection(g,s),features=plan.files.flatMap(read).filter(x=>x.county==='台南市');
 a.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
 const r=core.shardReferenceMatches(s,features);a.equal(r.size,427);a.equal(core.shardCombinedReferences(s,features).size,46);
 a.ok(s.units.every(x=>x.unitType==='village'===r.has(x.id)));
 const bad=structuredClone(s);bad.scopedReference.kind='kh803-mountain-nlsc-single-village';
 a.equal(core.shardGeometrySelection(g,bad).status,'boundary_pending');a.equal(core.shardReferenceMatches(bad,features).size,0);
});


test('Eight newly proven D13 original scopes retain the exact prior 465 and use no split vote',()=>{const q=read('reports/research-handoffs/20261225-tainan-mountain-eight-exact/proof.json');const geo=read(q.geometry.path),r=core.shardReferenceMatches(s,geo),g=core.shardCombinedReferences(s,geo);a.equal(q.rows.length,8);const added=s.units.filter(u=>u.sourceId==='20261225-tainan-mountain-eight-exact');a.equal(added.length,8);a.equal(s.units.filter(u=>u.sourceId!=='20261225-tainan-mountain-eight-exact').length,465);for(const p of q.rows){const u=added.find(x=>x.id===p.id);a.ok(u);a.deepEqual(u.statistics,p.statistics);a.deepEqual(u.votes,p.votes);a.deepEqual(u.unitType==='combined'?g.get(u.id).memberIds:[r.get(u.id).id],p.mapCodes.map(x=>x[0]));}for(const change of [x=>x.units.at(-1).votes[0][1]++,x=>x.units.at(-1).stationIds[0]='0423',x=>x.wholeGroupReference2026.unitCodes[q.rows.find(p=>p.members.length>1).id][0][0]='67000070005']){const u=structuredClone(s);change(u);a.throws(()=>spec.audit(read,u,p));a.equal(core.shardCombinedReferences(u,geo).size,0);}});

test('Current archive-only and Madou remaining totals are distinct from historical witness controls',()=>{const r=spec.audit(read,s,p);a.deepEqual([r.archiveOnlyGroups,r.unallocatedToLegalVillages,r.currentArchiveOnlyGroups,r.currentUnallocatedToLegalVillages,r.currentUnallocatedScope],[125,37,115,12,'麻豆區未接入正式地理范围的原印有效票']);const q=structuredClone(s);q.acceptance.tainanEightExtension.currentArchiveOnlyGroups=123;a.throws(()=>spec.audit(read,q,p));const ui=fs.readFileSync(path.join(__dirname,'..','history-villages.js'),'utf8');a.ok(ui.includes('extension?.currentArchiveOnlyGroups')&&ui.includes('extension?.currentMadouUnallocatedValidVotes')&&ui.includes('Object.keys(shard.scopedReference?.unitCodes||{}).length'));});
