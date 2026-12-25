const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),V=require('../history-village-core.js');
const registry=require('../assets/village-geography.json'),s=require('../assets/village-elections/1998-council-regional/09007.json');
const proofPath='reports/research-handoffs/20261225-lienchiang1998-council-original-scope.json',proof=require('../'+proofPath);
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+p))).digest('hex');
const copy=x=>JSON.parse(JSON.stringify(x));
test('1998 Lienchiang council: fixed eight same-day scopes, no votes split or changed',()=>{
 assert.deepEqual(V.validate(s),[]);
 assert.equal(s.units.length,8);assert.equal(s.units.filter(u=>u.unitType==='village').length,1);assert.equal(s.units.filter(u=>u.unitType==='combined').length,7);
 assert.equal(hash(proofPath),s.historicalReferenceScope.scopeEvidenceSHA256);
 assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),42);assert.equal(s.units.reduce((n,u)=>n+Object.keys(u.statistics).length,0),32);
 const totals={};for(const r of proof.rows){const u=s.units.find(u=>u.id===r.id);assert.ok(u);assert.deepEqual(u.votes,r.votes);assert.deepEqual(u.statistics,r.statistics);assert.equal(u.originalScopeLabel,r.oldNccuLabel);assert.equal(u.nameOfficial,r.printedMembers.join('、'));assert.deepEqual(u.referenceMemberIds,r.referenceMembers);assert.equal(u.stationScopeEvidence.station,r.station);assert.equal(u.sourceCode,null);
 const t=totals[u.townCode]??={stats:[0,0,0,0],votes:[]};Object.values(u.statistics).forEach((v,i)=>t.stats[i]+=v);u.votes.forEach((p,i)=>t.votes[i]=(t.votes[i]||0)+p[1]);}
 assert.deepEqual(totals,{'09007010':{stats:[3242,2429,2390,39],votes:[182,242,92,113,278,316,357,29,300,481]},'09007020':{stats:[1394,1110,1088,22],votes:[381,323,384]},'09007030':{stats:[1106,848,822,26],votes:[394,428]},'09007040':{stats:[537,394,388,6],votes:[233,155]}});
});
test('1998 Lienchiang council 1 single + 7 entire historical-reference maps, 22 unique village members',()=>{
 const p=V.shardGeometrySelection(registry,s);assert.equal(p.status,'historical_reference');assert.equal(p.exactElectionDayBoundary,false);assert.equal(p.date,'2011-01-01');assert.equal(p.wholeGroupOnlyReference,true);assert.deepEqual(p.files,[proof.reference.file]);assert.equal(hash(p.files[0]),p.sha256);
 const f=read(p.files[0]),m=V.shardReferenceMatches(s,f),g=V.shardCombinedReferences(s,f);assert.equal(m.size,1);assert.equal(g.size,7);const ids=[...m.values(),...g.values()].flatMap(x=>x.memberIds||[x.id]);assert.equal(ids.length,22);assert.equal(new Set(ids).size,22);
 const union=g.get(proof.rows[2].id);assert.ok(union.wholeGroupOnly);assert.deepEqual(union.memberIds,proof.rows[2].referenceMembers);assert.ok(f.every(x=>!union.memberIds.includes(x.id)));assert.ok([...g.keys()].every(k=>!m.has(k)));
 for(const r of proof.rows.slice(1))assert.deepEqual(g.get(r.id).memberIds,r.referenceMembers);
 const badInputs=[q=>q.units[1].unitType='village',q=>q.units[1].votes[0][1]++,q=>q.units[1].statistics.valid_votes++,q=>q.units[1].referenceMemberIds.reverse(),q=>q.units[1].stationScopeEvidence.station=1,q=>q.historicalReferenceScope.scopeEvidenceSHA256='bad',q=>q.electionDate='1998-01-25'];
 for(const change of badInputs){const q=copy(s);change(q);assert.equal(V.shardGeometrySelection(registry,q).status,'boundary_pending');assert.equal(V.shardReferenceMatches(q,f).size,0);assert.equal(V.shardCombinedReferences(q,f).size,0);}
 for(const change of [g=>g[0].d+='Z',g=>g[16].memberIds.reverse(),g=>g[1].id=g[0].id,g=>g.pop()]){const x=copy(f);change(x);assert.equal(V.shardReferenceMatches(s,x).size,0);assert.equal(V.shardCombinedReferences(s,x).size,0);}
});

test('1998 township preserves north/Juguang holds and maps four original whole returns independently',()=>{
 const x=read('assets/village-elections/1998-township-regional/09007.json');
 assert.deepEqual(V.validate(x),[]);assert.equal(x.units.length,4);assert.deepEqual(x.coverage.remainingTowns,['北竿乡','莒光乡']);
 const p=V.shardGeometrySelection(registry,x);assert.equal(p.status,'historical_reference');assert.equal(p.exactElectionDayBoundary,false);assert.equal(p.date,'2011-01-01');assert.equal(p.files[0],proof.reference.file);
 const f=read(p.files[0]),m=V.shardReferenceMatches(x,f),g=V.shardCombinedReferences(x,f);assert.equal(m.size,1);assert.equal(g.size,3);const ids=[...m.values(),...g.values()].flatMap(y=>y.memberIds||[y.id]);assert.equal(ids.length,11);assert.equal(new Set(ids).size,11);
 const byStation=new Map(proof.rows.map(r=>[r.station,r]));for(const u of x.units){const r=byStation.get(Number(u.stationIds[0]));assert.deepEqual(u.referenceMemberNames,r.printedMembers);assert.deepEqual(u.referenceMemberIds,r.referenceMembers);if(u.unitType==='combined'){assert.deepEqual(g.get(u.id).memberIds,r.referenceMembers);assert.ok(!m.has(u.id));}}
 assert.ok(g.get('matsu:1998:township:0003').wholeGroupOnly);
 assert.equal(x.units.reduce((n,u)=>n+u.votes.length,0),7);assert.equal(x.units.reduce((n,u)=>n+Object.keys(u.statistics).length,0),16);
 for(const change of [q=>q.units[1].unitType='village',q=>q.units[1].votes[0][1]++,q=>q.units[1].stationEvidence[0].mappingSheetRow=1,q=>q.units[1].referenceMemberNames[1]='福沃村',q=>q.historicalReferenceScope.combinedCodes[q.units[1].id].reverse()]){const q=copy(x);change(q);assert.equal(V.shardGeometrySelection(registry,q).status,'boundary_pending');assert.equal(V.shardReferenceMatches(q,f).size,0);assert.equal(V.shardCombinedReferences(q,f).size,0);}
});
