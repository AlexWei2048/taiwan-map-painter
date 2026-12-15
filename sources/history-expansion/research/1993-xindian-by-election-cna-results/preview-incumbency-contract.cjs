'use strict';
// Research-only in-memory replay: never changes core JS or either official JSON.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const base=process.argv[2];
if(!base||process.argv.length>4)throw new Error('Usage: node preview-incumbency-contract.cjs <snapshot-directory> [--json]');
const read=(d,f)=>fs.readFileSync(path.join(d,f),'utf8');
const jread=(d,f)=>JSON.parse(read(d,f));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const pkg=jread(__dirname,'partial-incumbency-review.json');
const cid=pkg.contestId;
const thesis='subjects are not the officeholder on the poll date';
const refPath='sources/history-expansion/research/1993-xindian-by-election-cna-results/partial-incumbency-review.json';
const officialSource=pkg.sources.officeTenure.url;
const meta={incumbentSource:officialSource,incumbentSourceStatus:'official-tenure-register',incumbentEvidenceReport:refPath};
const targets=Object.fromEntries(pkg.targets.map(r=>[r.name,r.reportedVotesAnchor]));
assert.deepEqual(targets,{'顏固傳':6413,'高正義':1348,'孫德紀':877});
const [former,acting,successor]=pkg.sources.officeTenure.rawRows;
assert.deepEqual([former[0],acting[0],successor[0]],['鄭貞德','盧慶忠','鄭三元']);
assert.ok(pkg.sources.officeTenure.actingInterval[0]<=pkg.electionDate&&pkg.electionDate<=pkg.sources.officeTenure.actingInterval[1]);
assert.ok(Object.keys(targets).every(x=>![former[0],acting[0],successor[0]].includes(x)));
const file='history-by-elections.json', sfile='history-by-election-gazette-returns.json',qfile='by-election-backfill-queue.json',corefile='history-by-election-core.js';
const m=jread(base,file), src=jread(base,sfile),q=jread(base,qfile), code=read(base,corefile);
const row=c=>c.partial_candidate_returns.rows;
const idx=m.contests.findIndex(x=>x.id===cid);
assert.equal(m.contests.filter(x=>x.id===cid).length,1);
const contest=m.contests[idx], mirror=src[cid].catalog;
const queue=q.records.find(x=>x.taskId===pkg.taskId);
assert.equal(queue.contestId,cid);
assert.equal(queue.field,'tickets');
assert.equal(contest.status,'catalog-only');
assert.ok(!contest.partial_candidate_returns.rosterComplete);
assert.equal(contest.candidates,null);
assert.equal(contest.turnout,null);
assert.equal(contest.partial_turnout.valid,null);
assert.equal(contest.partial_turnout.invalid,null);
assert.deepEqual(row(contest),row(mirror));
const original=structuredClone(m), updated=structuredClone(m), updatesrc=structuredClone(src);
const patch=[];
for(const [i,c] of row(updated.contests[idx]).entries()){
 if(!Object.hasOwn(targets,c.name)){assert.equal(c.incumbent,false);continue;}
 assert.equal(c.votes,targets[c.name]);assert.equal(c.incumbent,null);
 for(const f of Object.keys(meta))assert.ok(!Object.hasOwn(c,f));
 // Keep the previous source and every vote field. Attach specific tenure citation, never use name alone.
 Object.assign(c,{incumbent:false,...meta});
 Object.assign(row(updatesrc[cid].catalog)[i],{incumbent:false,...meta});
 const note={name:c.name,reportedVotesAnchor:c.votes,expected:null,value:false,meta};
 patch.push({...note,targets:[
   {file:'assets/'+file,pointer:'/contests/'+idx+'/partial_candidate_returns/rows/'+i+'/incumbent'},
   {file:'sources/'+sfile,pointer:'/'+cid+'/catalog/partial_candidate_returns/rows/'+i+'/incumbent'}]});
}
assert.equal(patch.length,3);
const revert=o=>{for(const c of row(o))if(Object.hasOwn(targets,c.name)){c.incumbent=null;for(const f of Object.keys(meta))delete c[f]}};
const restored=structuredClone(updated);revert(restored.contests[idx]);assert.deepEqual(restored,original);
const restoredSrc=structuredClone(updatesrc);revert(restoredSrc[cid].catalog);assert.deepEqual(restoredSrc,src);
const first=row(original.contests[idx]).slice(0,2);
assert.deepEqual(row(updated.contests[idx]).slice(0,2),first);
function load(s){
 const box={module:{exports:{}}};
 vm.runInNewContext(s,box,{timeout:2000});
 return box.module.exports;
}
const errors=(api,d)=>Array.from(api.validate(d));
const baseline=load(code);
assert.deepEqual(errors(baseline,original),[]);
const originalBlocked=errors(baseline,updated);
assert.ok(originalBlocked.length&&originalBlocked.every(x=>x.startsWith(cid+':')));
const boundary='function verifiedXindianDispatch(c){';
const xs=code.indexOf(boundary),xe=code.indexOf('const isXindianDispatch=',xs);
assert.ok(xs>0&&xe>xs);
const block=code.slice(xs,xe);
const permitLegacy='q.incumbent===null';
assert.equal(block.split(permitLegacy).length,2);
const hook='xindianScopedIncumbency(c,p,q,i)';
const permit=(c,p,q,i)=>{
 // This predicate runs only inside verifiedXindianDispatch; all original notice/vote/status tests remain.
 const f=['incumbentSource','incumbentSourceStatus','incumbentEvidenceReport'];
 const legacy=r=>r.incumbent===null&&f.every(k=>!Object.hasOwn(r,k));
 const exact=r=>Object.hasOwn(TARGETS,r.name)&&r.votes===TARGETS[r.name]&&r.incumbent===false
               &&f.every(k=>r[k]===META[k]);
 if(c.id!==ID||i<2||p.rows.length!==5)return false;
 const tail=p.rows.slice(2);
 return tail.every(legacy)&&legacy(q)||tail.every(exact)&&exact(q);
};
const defs='const ID='+JSON.stringify(cid)+',TARGETS='+JSON.stringify(targets)+',META='+JSON.stringify(meta)+';\n';
const trialCode=code.slice(0,xs)+defs+'const xindianScopedIncumbency='+permit.toString()+';\n'+block.replace(permitLegacy,hook)+code.slice(xe);
const trial=load(trialCode);
assert.deepEqual(errors(trial,original),[]);
assert.deepEqual(errors(trial,updated),[]);
const mutations=[
 ['partial adoption',x=>{row(x)[2].incumbent=null}],
 ['wrong person',x=>{row(x)[2].name='盧慶忠'}],
 ['unsupported incumbent',x=>{row(x)[2].incumbent=true}],
 ['missing evidence pointer',x=>{delete row(x)[2].incumbentEvidenceReport}],
 ['unverified tenure URL',x=>{row(x)[2].incumbentSource='https://example.org/tenure'}],
 ['vote drift',x=>{row(x)[4].votes+=1}],
 ['invalid promoted from arithmetic',x=>{x.partial_turnout.invalid=947}],
 ['roster promotion',x=>{x.partial_candidate_returns.rosterComplete=true}],
];
for(const [reason,fn] of mutations){
 const d=structuredClone(updated);fn(d.contests[idx]);
 assert.ok(errors(trial,d).some(x=>x.startsWith(cid+':')),reason);
}
const receipt={schemaVersion:1,mode:'in-memory research only',baseline:'472d60f9f0ee0511d0cc67e45836276f3a650d93',contestId:cid,taskId:pkg.taskId,reason:thesis,readInputs:Object.fromEntries([file,sfile,qfile,corefile].map(f=>[f,hash(read(base,f))])),
 considered:patch,originalLoaderBlock:originalBlocked,checks:{catalogBefore:m.contests.length,originalPasses:true,patchedCandidatePasses:true,rejections:mutations.map(x=>x[0]),unchangedResults:true,sourceMirrorShape:'/contestId/catalog',taskStillUnresolved:true}};
if(process.argv[3]==='--json') console.log(JSON.stringify(receipt,null,2));
else{
 assert.deepEqual(receipt,jread(__dirname,'incumbency-contract-receipt.json'));
 console.log('PASS: original census, both mirrors, validator scope, 3 signed-off logical changes, 8 rejections; no writes.');
}
