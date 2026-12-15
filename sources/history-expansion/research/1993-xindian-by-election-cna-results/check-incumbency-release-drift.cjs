'use strict';
// Read-only acceptance checkpoint. Use independently fetched fixed Git and Pages snapshots.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const [previous,current,live]=process.argv.slice(2);
assert.equal(process.argv.length,5,'Usage: node check-incumbency-release-drift.cjs <previous> <current> <live>');
const file=(dir,name)=>fs.readFileSync(path.join(dir,name));
const replay=dir=>JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'preview-incumbency-contract.cjs'),dir,'--json']));
const [a,b,c]=[previous,current,live].map(replay);
const cid=a.contestId;
const names=Object.keys(a.readInputs);
for(const f of names)assert.deepEqual(file(current,f),file(live,f),f+' Git/Pages bytes');
assert.deepEqual(b,c);
const json=(dir,f)=>JSON.parse(file(dir,f));
const mapRuntime=(dir,f)=>Object.fromEntries(json(dir,f).contests.map(x=>[x.id,x]));
const byContest=(dir,f)=>f==='history-by-elections.json'?mapRuntime(dir,f):json(dir,f);
const mirrorNames=['history-by-elections.json','history-by-election-gazette-returns.json'];
const changes=Object.fromEntries(mirrorNames.map(f=>{
 const old=byContest(previous,f),next=byContest(current,f);
 assert.deepEqual(next[cid],old[cid],f+' protected Xindian object');
 assert.deepEqual(Object.keys(next).sort(),Object.keys(old).sort());
 return [f,Object.keys(old).filter(k=>!require('node:util').isDeepStrictEqual(old[k],next[k])).sort()];
}));
const expectedScope=[
 'by:legislative:2006-03-11:嘉义市:all',
 'by:township:2020-03-21:苗栗县:南庄鄉',
 'by:township:2020-05-16:苗栗县:銅鑼鄉',
];
assert.deepEqual(Object.fromEntries(mirrorNames.map(f=>[f,expectedScope])),changes);
for(const f of names.filter(f=>!mirrorNames.includes(f)))assert.deepEqual(file(previous,f),file(current,f));
const normalized=r=>{const {readInputs,baseline,...operational}=r; return operational;};
assert.deepEqual(normalized(a),normalized(b));
const result={schemaVersion:1,release:'34ceb74dca41409d255fe4306c119ff4fe60f720',
 previous:'472d60f9f0ee0511d0cc67e45836276f3a650d93', contestId:cid,taskId:b.taskId,changedUnrelatedContests:changes,
 productionGitMatchesPages:names, previousInputSHA256:a.readInputs,verifiedInputSHA256:b.readInputs,
 unchangedScopedPatch:b.considered,existingLoaderStillRejectsUncoordinatedDataOnly:b.originalLoaderBlock,
 trial:b.checks};
process.stdout.write(JSON.stringify(result,null,2)+'\n');
