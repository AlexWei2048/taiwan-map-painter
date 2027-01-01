const {test}=require('node:test');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json');
const formal=require('../assets/village-elections/2026-council-plains/10004.json');
const raw=require('../assets/village-precincts/2026-council-plains-10004.json');
const core=require('../assets/history-2026.json');
const mapMeta=require('../assets/map-villages-current.json');
const maps=[1,2,3,4,5].flatMap(i=>require('../assets/map-villages-current-'+i+'.json'));
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const C=['council:10004:12:002','council:10004:12:001'];
const CID='council:10004:12';
const labels=x=>x.originalLabels.join('').split(/[、，,]/).filter(Boolean);
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function total(rows){let a=Object.fromEntries([...K,...C].map(k=>[k,0]));for(let r of rows){for(let k of K)a[k]+=r.statistics[k];for(let v of r.votes)a[v[0]]+=v.length===4?v[2]:v[1];}return a;}
function gate(r,data){
 const u=r.unit, members=u.printedVillageLabels;
 assert.equal(u.contestId,CID);assert.equal(u.unitType,'combined');assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'combined_original_reporting_unit_no_member_allocation');
 const related=data.stations.filter(y=>y.contestId===CID&&y.townOfficial===u.townOfficial&&labels(y).some(x=>members.includes(x)));
 assert.deepEqual(related.map(x=>x.station).sort(),r.allStations.map(x=>x.station).sort());
 assert.ok(related.every(x=>labels(x).every(y=>members.includes(y))));
 assert.deepEqual(related.filter(x=>x.statistics.registered_voters>0).map(x=>x.station),u.stationIds);
 assert.deepEqual(related.filter(x=>x.statistics.registered_voters===0).map(x=>x.station).sort(),r.zeroOutside.map(x=>x.station).sort());
 for(const x of related){let a=r.allStations.find(y=>y.station===x.station);assert.deepEqual(x.sourceLocator,a.sourceLocator);assert.deepEqual(x.originalLabels,a.rawLabelLines);assert.deepEqual(x.statistics,a.stats);assert.deepEqual(Object.fromEntries(x.votes.map(y=>[y[0],y[2]])),a.votes);if(x.statistics.registered_voters===0){assert.ok(Object.values(x.statistics).every(n=>n===0));assert.ok(x.votes.every(y=>y[2]===0));}}
 const z=total(related);
 assert.deepEqual(Object.fromEntries(K.map(k=>[k,z[k]])),u.statistics);assert.deepEqual(Object.fromEntries(C.map(k=>[k,z[k]])),Object.fromEntries(u.votes));assert.deepEqual(Object.fromEntries(r.originalTaiwanVotes.votes.map(v=>[v.candidateId,v.votes])),Object.fromEntries(u.votes));assert.deepEqual([...r.originalTaiwanVotes.villages].sort(),[...members].sort());
 const proofScope=new Set(Object.values(r.officialScope).flat().map(y=>y.station));assert.deepEqual([...proofScope].sort(),related.map(x=>x.station).sort());
 assert.equal(z.valid_votes,z[C[0]]+z[C[1]]);assert.equal(z.valid_votes+z.invalid_votes,z.ballots_cast);assert.ok(z.registered_voters>=z.ballots_cast);
}
test('three complete new whole groups, 19 exact CEC stations and four original zero-eligible intermediate stations; preserve all old units',()=>{
 assert.equal(proof.workbookSHA256,'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd');
 assert.deepEqual(proof.summary,{newUnits:3,newCandidateCells:6,newStatisticCells:12,newVotesSum:33,newElectorate:82,wholeReferenceAssociations:3,individualVillageMapsAdded:0,legalBoundaryIncrease:0,zeroEligibleStationsRetained:4,sourceStations:19,positiveEligibleStations:15});
 assert.equal(formal.units.length,177);const old=formal.units.slice(0,174);assert.equal(hash(old),proof.oldUnitsJsonSHA256);assert.equal(hash(formal.scopedReference),proof.oldScopedReferenceJsonSHA256);assert.equal(hash(formal.candidates),proof.oldCandidatesJsonSHA256);assert.equal(hash(formal.provenance),proof.oldProvenanceJsonSHA256);
 for(let r of proof.rows){gate(r,raw);const u=formal.units.find(x=>x.id===r.unit.id);assert.deepEqual(u,r.unit);assert.ok(!old.some(x=>x.stationIds.some(s=>u.stationIds.includes(s))));assert.ok(!old.some(x=>x.townOfficial===u.townOfficial&&(x.printedVillageLabels??x.nameOfficial.split('、')).some(n=>u.printedVillageLabels.includes(n))));assert.ok(!formal.units.some(x=>x.id!==u.id&&x.stationIds.some(s=>u.stationIds.includes(s))));}
 for(const [town,display] of [['竹東鎮','竹东镇'],['芎林鄉','芎林乡']]){const rt=total(raw.stations.filter(x=>x.townOfficial===town&&x.contestId===CID));const ft=total(formal.units.filter(x=>x.townOfficial===town&&x.contestId===CID));assert.deepEqual(rt,ft);assert.deepEqual(rt,proof.parentChecks[town].raw);assert.deepEqual(Object.fromEntries(core.rows.filter(x=>x.level==='town'&&x.town===display&&x.candidateId.startsWith(CID+':')).map(x=>[x.candidateId,x.votes])),proof.parentChecks[town].coreParentVotes)}
 const ct=total(raw.stations),cc=core.contests.find(x=>x.contest_id===CID);assert.deepEqual(ct,proof.parentChecks.county.raw);for(let k of K)assert.equal(ct[k],cc[k]);for(let x of core.candidacies.filter(x=>x.contest_id===CID))assert.equal(ct[x.candidacy_id],x.votes);
});
test('three whole-reference associations use exact distinct geometry members, never separate vote allocation or election-day legal geography',()=>{
 const w=structuredClone(formal.wholeGroupReference2026);assert.equal(w.electionDayLegalBoundary,false);assert.equal(w.sha256,mapMeta.sha256);assert.equal(w.date,mapMeta.date);
 for(let r of proof.rows){assert.deepEqual(w.unitCodes[r.unit.id],r.referenceMembers);delete w.unitCodes[r.unit.id];for(let m of r.mapProof){const same=maps.filter(x=>x.id===m.code);assert.equal(same.length,1);assert.deepEqual(same[0],m.feature);assert.match(same[0].d,/^M/);assert.ok(same[0].d.includes('Z'))}}
 assert.equal(hash(w),proof.oldWholeReferenceJsonSHA256);
});
test('rejects altered whole-group votes, split member, omitted station, false zero, and cross-ballot station',()=>{
 const clone=structuredClone,r=proof.rows[0];let bad=clone(r);bad.unit.votes[0][1]++;assert.throws(()=>gate(bad,raw));bad=clone(r);bad.unit.printedVillageLabels=['東華里'];assert.throws(()=>gate(bad,raw));bad=clone(r);bad.allStations.pop();assert.throws(()=>gate(bad,raw));let p=clone(raw);p.stations.find(x=>x.station==='0172').statistics.registered_voters=1;assert.throws(()=>gate(r,p));p=clone(raw);p.stations.find(x=>x.station==='0169').contestId='council:10004:14';assert.throws(()=>gate(r,p));
});
test('frozen dedicated scope, official directory and original TaiwanVotes archive match exact evidence hashes',()=>{
 const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
 const folder=path.join(__dirname,'../reports/research-handoffs/20270101-hsinchu-776-three-whole-groups');
 const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 const {sources}=proof;let b=fs.readFileSync(path.join(folder,'official-scope.json'));assert.equal(sha(b),sources.scope.sha256);
 let s=JSON.parse(b);b=fs.readFileSync(path.join(folder,'official-directory.json'));assert.equal(sha(b),sources.directory.sha256);let d=JSON.parse(b);
 const tkey='sources/history-expansion/research/2026-hsinchu-county-plains-council-village-returns/taiwanvotes-original-village-units.json.gz';
 b=fs.readFileSync(path.join(folder,'taiwanvotes-original-village-units.json.gz'));assert.equal(sha(b),sources[tkey].sha256);let tv=JSON.parse(zlib.gunzipSync(b));assert.equal(tv.length,182);
 for(let r of proof.rows){const u=r.unit,dept=s.depts.find(x=>x.deptCode===u.cecTownId),dir=d.depts.find(x=>x.deptCode===u.cecTownId);assert.equal(dir.deptName,u.townOfficial);
 const original=tv.filter(x=>x.town===u.townOfficial&&[...x.villages].sort().join() === [...u.printedVillageLabels].sort().join());assert.equal(original.length,1);assert.deepEqual(original[0],r.originalTaiwanVotes);
 for(let [code,display,name] of r.referenceMembers){const li=dir.lis.filter(x=>x.liName===name);assert.equal(li.length,1);assert.equal(u.townCode+li[0].liCode,code);const ss=dept.lis.flatMap(x=>x.tboxs).filter(x=>x.ScopeLiName.includes(name)).map(x=>({station:x.tboxNo,scopeOriginal:x.ScopeLiName,neighborOriginal:x.neighbor}));assert.deepEqual(ss,r.officialScope[name]);}
 }
});

test('actual canonical runtime and old strict audit preserve 168 singles and six groups; add exactly three unsplit groups',()=>{
 const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),A=require('../scripts/council-reporting-hsinchu-811-amendment-intake.cjs'),H=require('../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs'),F=require('../assets/village-history/2026-11-26-council-canonical/10004.json'),G=require('../assets/village-geography.json');
 const fs=require('node:fs'),path=require('node:path'),read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p)));
 const old=H.prior776(formal),actual=H.check(read,formal,core);assert.deepEqual(actual.base,old);assert.equal(actual.checks,18);
 const prev=C.shardCombinedReferences(old,F),next=C.shardCombinedReferences(formal,F),singles=C.shardReferenceMatches(formal,F);
 assert.deepEqual([old.units.length,formal.units.length,singles.size,prev.size,next.size],[174,177,168,6,9]);assert.deepEqual([...singles],[...C.shardReferenceMatches(old,F)]);assert.deepEqual([...next].slice(0,6),[...prev]);assert.equal(C.shardGeometrySelection(G,formal).exactElectionDayBoundary,false);
 const checkedOld=A.audit(read,old,core),checked=A.audit(read,formal,core);assert.deepEqual(checked,{checks:checkedOld.checks+18,issues:checkedOld.issues});assert.equal(checkedOld.checks,3564);assert.equal(checked.checks,3582);assert.deepEqual(R.reconcile(formal),{checks:R.reconcile(old).checks+18,issues:R.reconcile(old).issues});
 const claims=new Set([...singles.values()].map(x=>x.id).concat([...prev.values()].flatMap(x=>x.memberIds)));
 for(const r of proof.rows){const id=r.unit.id,q=next.get(id);assert.deepEqual(q.memberIds,r.referenceMembers.map(x=>x[0]));assert.equal(q.wholeGroupOnly,true);assert.equal(q.exactElectionDayBoundary,false);assert.ok(!singles.has(id));assert.equal(q.d,q.memberIds.map(code=>F.find(f=>f.id===code).d).join(' '));for(const code of q.memberIds){assert.ok(!claims.has(code));claims.add(code);}}
 assert.deepEqual([...C.displayLocations(formal,C.shardGeometrySelection(G,formal),F,singles,next,G)],[...C.displayLocations(old,C.shardGeometrySelection(G,old),F,C.shardReferenceMatches(old,F),prev,G)]);
 const id=proof.rows[0].unit.id;
 for(const change of [x=>x.units.at(-1).votes[0][1]++,x=>x.units.at(-1).stationIds.push('9999'),x=>x.units.at(-1).printedVillageLabels.pop(),x=>x.units.at(-1).sourceCode='10004070004',x=>x.wholeGroupReference2026.unitCodes[id][0][0]='10004010001',x=>x.acceptance.threeWholeGroupRows=2,x=>x.coverage.threeWholeGroupRows=2,x=>delete x.acceptance.threeWholeGroupEvidence]){const bad=structuredClone(formal);change(bad);assert.deepEqual([...C.shardCombinedReferences(bad,F)],[...prev]);assert.throws(()=>H.check(read,bad,core));}
 const badGeo=structuredClone(F);badGeo.find(f=>f.id===proof.rows[0].referenceMembers[0][0]).d+='M0,0Z';assert.deepEqual([...C.shardCombinedReferences(formal,badGeo)],[...prev]);
});
