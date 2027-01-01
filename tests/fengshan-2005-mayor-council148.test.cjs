'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8')),sha=s=>crypto.createHash('sha256').update(s).digest('hex'),r=read('assets/village-geography.json');
for(const k of ['mayor','council']){
const live=read('assets/village-elections/2005-'+k+'-regional/10012.json'),s=require('./helpers/kaohsiung-exec71-proof.cjs').verifyAndPriorKhExec71(live,r),{fengshan2005ExecutiveCouncil74Reference:pin,...old}=s,p=read(pin.proofFile),oldf=read(p.geometry.geometryFiles[0]),f=p.geometry.geometryFiles.flatMap(read);
const oldM=C.shardReferenceMatches(old,oldf),newM=C.shardReferenceMatches(s,f);
const loc=(a,b,m)=>C.displayLocations(a,C.shardGeometrySelection(r,a),b,m,C.shardCombinedReferences(a,b),r);
test(k+' original independent ballot exact, 74 historical references only, prior maps/votes/held unchanged',()=>{
assert.equal(sha(fs.readFileSync(path.join(__dirname,'..',pin.proofFile))),pin.proofSHA256);assert.equal(sha(JSON.stringify(old)+'\n'),pin.oldShardSHA256);
assert.deepEqual(C.shardGeometrySelection(r,s).files,p.geometry.geometryFiles);assert.equal(oldM.size,266);assert.equal(newM.size,340);assert.deepEqual(loc(s,f,newM),loc(old,oldf,oldM));assert.equal(loc(s,f,newM).size,21);assert.equal(C.shardCombinedReferences(s,f).size,0);
for(const [id,m] of oldM)assert.deepEqual(newM.get(id),m);assert.equal(Object.keys(pin.unitCodes).length,74);for(const [id,mapId] of Object.entries(pin.unitCodes)){assert.equal(newM.get(id).id,mapId);assert.equal(newM.get(id).exactElectionDayBoundary,false)}
for(const h of p.held)assert.equal(newM.has(h.id),false);assert.equal(p.selectedVoteCells,k==='mayor'?148:1776);assert.equal(p.selectedStatsCells,296);assert.equal(p.formalDataUnchanged,true);assert.equal(p.all77OriginalVotesAndStatsExact,true);assert.equal(p.removedUnitFieldKeys.length,74)
});
test(k+' guard fails closed on votes, marker, geometry, scope mutation',()=>{const id=Object.keys(pin.unitCodes)[0],mapId=pin.unitCodes[id],alter=structuredClone(s);alter.units.find(x=>x.id===id).votes[0][1]++;assert.equal(C.shardReferenceMatches(alter,f).size,266);const a=structuredClone(s);a.fengshan2005ExecutiveCouncil74Reference.unitCodes[id]='bad';assert.equal(C.shardReferenceMatches(a,f).size,266);const ff=structuredClone(f);ff.find(x=>x.id===mapId).d+='M0,0Z';assert.equal(C.shardReferenceMatches(s,ff).size,266);assert.equal(C.shardReferenceMatches({...s,electionDate:'2005-12-04'},f).has(id),false);});
}

test('both executive/council exact proof gates coexist with township71 and reject altered executive marker',()=>{const V=C,R=require('../scripts/village-reconciliation.cjs'),{verifyAndPriorFengshanExecutiveCouncil}=require('./helpers/fengshan-executive-council2005-proof.cjs');for(const office of ['mayor','council']){const s=read('assets/village-elections/2005-'+office+'-regional/10012.json'),old=verifyAndPriorFengshanExecutiveCouncil(s,r);assert.deepEqual(R.reconcile(s),R.reconcile(old));assert.deepEqual(R.reconcile(s).issues,[]);const t=structuredClone(s);t.fengshan2005ExecutiveCouncil74Reference.proofSHA256='0';assert.ok(R.reconcile(t).issues.length);}});
