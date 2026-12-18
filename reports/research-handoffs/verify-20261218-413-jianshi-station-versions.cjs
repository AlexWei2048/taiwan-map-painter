'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),a=require('node:assert/strict');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p));
const c=JSON.parse(read('reports/research-handoffs/20261218-413-jianshi-judicial-station-candidate.json')), b=read(c.source.existingFormalEvidence);
a.equal(crypto.createHash('sha1').update('blob '+b.length+'\\0'.replace('\\0','\0')).update(b).digest('hex'),c.source.existingFormalBlob);
const f=JSON.parse(b), zero=[0,0,0,0], add=(x,y)=>x.map((v,i)=>v+y[i]), sum=x=>x.reduce((t,n)=>t+n,0);
a.deepEqual(c.rows.map(x=>[x.station,...x.opening]),f.originalCountingStations.rows);
a.equal(c.rows.length,12);a.equal(new Set(c.rows.map(x=>x.station)).size,12);
for(const s of c.rows){
 a.deepEqual(add(s.opening,s.trialDelta),s.trial);a.deepEqual(add(s.trial,s.appealDelta),s.appeal);
 for(const k of ['opening','trial','appeal']){a.equal(sum(s[k]),s.ballotsCast);a.ok(s[k].every(n=>Number.isInteger(n)&&n>=0));}
 a.equal(s.villageId,null);
}
for(const k of Object.keys(c.totals))a.deepEqual(c.rows.map(x=>x[k]).reduce(add,zero),c.totals[k]);
a.deepEqual(c.totals.appeal,[...f.courtRevision.ballotVotes.map(x=>x[1]),f.courtRevision.statistics.invalidVotes]);
a.equal(sum(c.totals.appeal),f.courtRevision.statistics.ballotsCast);a.equal(c.formalWrites,0);a.equal(c.closureApproved,false);
console.log('Verified 12 precincts across opening, trial and appeal; no production writes.');
