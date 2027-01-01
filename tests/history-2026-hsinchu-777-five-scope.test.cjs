const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const d='reports/research-handoffs/20270101-hsinchu-777-five-scope';
const root=path.resolve(__dirname,'..');
const read=n=>fs.readFileSync(path.join(root,n)),j=n=>JSON.parse(read(n)),h=b=>crypto.createHash('sha256').update(b).digest('hex');
const x=j('assets/village-elections/2026-council-mountain/10004.json'),p=j(d+'/proof.json');
const oldsha='d40a059508b38ef4414441d92b5bb13bba8f91cea3c98cce4b36bd6e6f6d9aec';
test('all 181 prior values, reference associations and provenance retained exactly',()=>{
 a.equal(x.units.length,186);
 const old=JSON.parse(JSON.stringify(x));old.units=old.units.slice(0,181);delete old.acceptance.fiveRemainingScopeEvidence;delete old.coverage.fiveRemainingScopeRows;for(const r of p.rows){delete old.scopedReference.unitCodes[r.unit.id];delete old.wholeGroupReference2026.unitCodes[r.unit.id]}
 a.equal(h(Buffer.from(JSON.stringify(old,null,2)+'\n')),oldsha);
 a.deepEqual(x.units.slice(0,181),old.units);
 a.deepEqual(x.candidates,old.candidates);a.deepEqual(x.provenance,old.provenance);
 for(const k of ['scopedReference','wholeGroupReference2026']){a.equal(x[k].electionDayLegalBoundary,false);for(const [id,v] of Object.entries(old[k].unitCodes))a.deepEqual(x[k].unitCodes[id],v)}
 a.equal(Object.keys(x.scopedReference.unitCodes).length-Object.keys(old.scopedReference.unitCodes).length,3);
 a.equal(Object.keys(x.wholeGroupReference2026.unitCodes).length-Object.keys(old.wholeGroupReference2026.unitCodes).length,2);
});
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
function aggregate(rows){const m={};for(const r of rows)for(const [k,v] of [...Object.entries(r.statistics??r.stats),...(Array.isArray(r.votes)?r.votes:Object.entries(r.votes))])m[k]=(m[k]??0)+v;return m}
test('exact original station totals and candidate cells; preserve seven zero intermediates; no overlap or redistribution',()=>{
 const aold=new Set(x.units.slice(0,181).flatMap(z=>z.stationIds)); const ids=new Set();
 const expected=[[25,14,14,0],[6,3,3,0],[17,9,9,0],[89,33,32,1],[24,14,13,1]];
 let zeros=0;
 p.rows.forEach((r,i)=>{const u=x.units[181+i];a.deepEqual(u,r.unit);a.deepEqual(K.map(k=>u.statistics[k]),expected[i]);a.deepEqual(aggregate([u]),aggregate(r.allStations));a.deepEqual(Object.fromEntries(u.votes),Object.fromEntries(r.originalTaiwanVotes.votes.map(z=>[z.candidateId,z.votes])));a.equal(u.unitType,i<3?'village':'combined');a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');for(const q of r.allStations){a(!aold.has(q.station));a(!ids.has(q.station));ids.add(q.station);if(q.stats.registered_voters){a(u.stationIds.includes(q.station))}else{zeros++;a(!u.stationIds.includes(q.station));a(Object.values(q.stats).every(z=>z===0));a(Object.values(q.votes).every(z=>z===0))}}});a.equal(zeros,7);
});
test('both complete parent contests replay exact without altering old data',()=>{
 for(const [k,r] of Object.entries(p.parentChecks))if(k.startsWith('council:')){a.deepEqual(aggregate(x.units.filter(u=>u.contestId===k)),r.raw);a.deepEqual(r.formal,r.raw)}else{a.deepEqual(r.newFormal,r.raw);a.deepEqual(aggregate(x.units.filter(u=>u.townOfficial===k)),r.raw)}
});
test('source receipts hash exact and historical reference paths nonlegal',()=>{
 for(const k of ['ordinary','mountain','directory','tv13','tv14'])a.equal(h(read(d+'/'+k+(k.startsWith('tv')?'.json.gz':'.json'))),p.sources[k].sha256);
 a.equal(p.rows.length,5);for(const r of p.rows)for(const m of r.mapProof){a.equal(m.feature.id,m.code);a(m.feature.d.startsWith('M'));a(m.feature.d.includes('Z'));a.equal(m.feature.box.length,4);a.equal(p.sources[m.part].sha256,m.sha256);const actual=read(m.part);a.equal(h(actual),m.sha256);const ff=JSON.parse(actual).filter(z=>z.id===m.code);a.deepEqual(ff,[m.feature])}
 a.match(p.signedNoticeInterpretation['西安里、南山里'],/PLAINS only/);
});

test('canonical five new scope runtime: 176+5 originals remain exact, 179 singles and seven groups, all new proof tampering rejected',()=>{
 const C=require('../history-village-core.js'),H=require('../scripts/council-reporting-hsinchu-777-five-scope.cjs'),AUD=require('../scripts/council-reporting-hsinchu-811-amendment-intake.cjs'),R=require('../scripts/village-reconciliation.cjs'),F=j('assets/village-history/2026-11-26-council-canonical/10004.json'),G=j('assets/village-geography.json'),core=j('assets/history-2026.json');
 const old=H.prior777(x),check=H.check(j,x,core);a.deepEqual(check.base,old);a.equal(check.checks,41);a.equal(check.promotedArchive,3);const bs=C.shardReferenceMatches(old,F),ns=C.shardReferenceMatches(x,F),bg=C.shardCombinedReferences(old,F),ng=C.shardCombinedReferences(x,F);
 a.deepEqual([old.units.length,x.units.length,bs.size,ns.size,bg.size,ng.size],[181,186,176,179,5,7]);a.deepEqual([...ns].slice(0,176),[...bs]);a.deepEqual([...ng].slice(0,5),[...bg]);a.equal(C.shardGeometrySelection(G,x).exactElectionDayBoundary,false);a.deepEqual(C.validate(x),[]);
 const before=AUD.audit(j,old,core),after=AUD.audit(j,x,core);a.deepEqual(after,{checks:before.checks+41,issues:before.issues});a.equal(before.checks,4822);a.equal(after.checks,4863);a.deepEqual(R.reconcile(x),{checks:R.reconcile(old).checks+41,issues:R.reconcile(old).issues});
 const archive='assets/village-precincts/2026-council-reporting-10004-mountain-expanded.json';a.deepEqual(AUD.activeArchive(j,old,archive),{linked:162,archiveOnly:10});a.deepEqual(AUD.activeArchive(j,x,archive),{linked:165,archiveOnly:7});
 const claimed=new Set([...bs.values()].map(q=>q.id).concat([...bg.values()].flatMap(q=>q.memberIds)));
 for(const r of p.rows){const u=r.unit,combined=u.unitType==='combined',g=combined?ng.get(u.id):ns.get(u.id);a.ok(g);const codes=r.referenceMembers.map(v=>v[0]);if(combined){a.deepEqual(g.memberIds,codes);a.equal(g.wholeGroupOnly,true);a.equal(g.exactElectionDayBoundary,false)}else a.equal(g.id,codes[0]);for(const code of codes){a.ok(!claimed.has(code));claimed.add(code);}}
 a.deepEqual([...C.displayLocations(x,C.shardGeometrySelection(G,x),F,ns,ng,G)],[...C.displayLocations(old,C.shardGeometrySelection(G,old),F,bs,bg,G)]);
 const id=p.rows[0].unit.id;for(const change of [s=>s.units.at(-1).votes[0][1]++,s=>s.units.at(-1).stationIds.push('9999'),s=>s.units.at(-1).printedVillageLabels.pop(),s=>s.units.at(-1).sourceCode='10004090003',s=>s.scopedReference.unitCodes[id][0]='10004010001',s=>s.coverage.fiveRemainingScopeRows=4,s=>delete s.acceptance.fiveRemainingScopeEvidence]){const bad=structuredClone(x);change(bad);a.deepEqual([...C.shardReferenceMatches(bad,F)],[...bs]);a.deepEqual([...C.shardCombinedReferences(bad,F)],[...bg]);a.throws(()=>H.check(j,bad,core));}
 const badGeo=structuredClone(F);badGeo.find(f=>f.id===p.rows[0].referenceMembers[0][0]).d+='M0,0Z';const badOldSingles=C.shardReferenceMatches(old,badGeo),badOldGroups=C.shardCombinedReferences(old,badGeo);a.deepEqual([badOldSingles.size,badOldGroups.size],[176,4]);a.deepEqual([...C.shardReferenceMatches(x,badGeo)],[...badOldSingles]);a.deepEqual([...C.shardCombinedReferences(x,badGeo)],[...badOldGroups]);
});
