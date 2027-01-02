'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),audit=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check;
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
for(const [c,b,ns,no,nn,archive] of [['10007','plains',408,26,31,5],['10007','mountain',425,25,35,10],['10002','mountain',199,10,13,4]])test(c+' '+b+' strict new whole reporting groups preserve every old map and reject wrong new proof',()=>{
 const live=require('./helpers/changhua-2026-original16-proof.cjs').verifyAndPriorChanghua16(read('assets/village-elections/2026-council-'+b+'/'+c+'.json')),x=C.changhua2026OfficialCodesPrior(live)??live,g=read('assets/village-geography.json'),m=read('assets/village-history/2026-11-26-council-canonical/'+c+'.json'),h=read('assets/history-2026.json');
 A.deepEqual(C.validate(x),[]);const delta=audit(read,x,h),prior=delta.base,rows=delta.rows;A.equal(delta.archiveRows,archive);A.equal(rows.length,nn-no);
 const old=C.shardCombinedReferences(prior,m),current=C.shardCombinedReferences(x,m);A.equal(old.size,no);A.equal(current.size,nn);
 const single=C.shardReferenceMatches(x,m);A.equal(single.size,ns);A.deepEqual(single,C.shardReferenceMatches(prior,m));for(const [id,v] of old)A.deepEqual(current.get(id),v);
 const ids=new Set([...single.values()].map(x=>x.id));for(const f of old.values())for(const id of f.memberIds)ids.add(id);
 for(const u of rows){const f=current.get(u.id);A.equal(f.wholeGroupOnly,true);A.deepEqual(f.memberIds,x.wholeGroupReference2026.unitCodes[u.id].map(z=>z[0]));for(const id of f.memberIds){A(!ids.has(id));ids.add(id)}}
 A.equal(C.shardGeometrySelection(g,x).exactElectionDayBoundary,false);
 const bad=structuredClone(x);bad.units.find(u=>u.id===rows[0].id).votes[0][1]++;A.deepEqual(C.shardCombinedReferences(bad,m),old);A.throws(()=>audit(read,bad,h));
 const bf=structuredClone(m),f=bf.find(z=>z.id===x.wholeGroupReference2026.unitCodes[rows[0].id][0][0]);f.d=f.d.replace('L','M');A.deepEqual(C.shardCombinedReferences(x,bf),old);
 const br=structuredClone(x);br.wholeGroupReference2026.unitCodes[rows[0].id][0][0]='00000000000';A.deepEqual(C.shardCombinedReferences(br,m),old);A.throws(()=>audit(read,br,h));
});
