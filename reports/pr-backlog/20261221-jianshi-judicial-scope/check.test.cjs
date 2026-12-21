const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const p=process.env.ISLAND_SOURCE;
const J=f=>JSON.parse(readFileSync(p+'/'+f));
const {comparison}=require('./scope.cjs');
const c='1998-township:新竹县:regional:尖石乡';
const doc=J('assets/history-local-1998.json');
const proof=J('sources/history-1998-jianshi-township-recount-20261204.json');
const exact={level:'town',contestId:c};
test('published initial and town-only judicial recount are distinct',()=>{
 const x=comparison(doc,proof,exact);
 assert.deepEqual(x.rows.map(x=>[x.number,x.initial,x.recount]),[[1,1424,1422],[2,935,931],[3,1422,1423]]);
 assert.deepEqual(x.stats,{ballotsCast:3879,validVotes:3776,invalidVotes:103});
 assert.equal(x.reproclamationConfirmed,false);
 assert.ok(x.rows.every(r=>!Object.hasOwn(r,'elected')));
});
test('no recount output for other geography, old year or altered source record',()=>{
 for(const m of [{level:'county',contestId:c},{level:'village',contestId:c},{level:'town',contestId:'different'}])assert.equal(comparison(doc,proof,m),null);
 let v=structuredClone(doc); v.candidacies.find(x=>x.candidacy_id===c+':1').votes++;
 assert.equal(comparison(v,proof,exact),null);
 let q=structuredClone(proof); q.courtRevision.ballotVotes[0][1]++;
 assert.equal(comparison(doc,q,exact),null);
});
