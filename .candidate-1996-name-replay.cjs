'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), cp=require('node:child_process'), path=require('node:path');
const p='sources/history-expansion/national-assembly-1996-list-roster-staging.json';
const base='611307d54ecf108dd913fb5f5fe8e535f657eb06';
const old=JSON.parse(cp.execFileSync('git',['show',base+':'+p],{encoding:'utf8'}));
const current=JSON.parse(fs.readFileSync(p,'utf8'));
const changes=[[4,16,"楊鑑珪","楊鑑珉"],[3,2,"高成英","高成炎"],[2,13,"黃鴻釣","黃鴻鈞"]];
for(const [g,n,a,b] of changes){const x=current.groups[g].candidates[n],y=old.groups[g].candidates[n];assert.equal(y.name,a);assert.equal(x.name,b);assert.equal(x.genderEvidence.originalName,b);assert.equal(x.elected,false);assert.equal(x.votes,null);x.name=a;}
assert.deepEqual(current,old);
const A=require('./history-assembly-1996.js');
const fetcher=(prior)=>async q=>({ok:true,json:async()=>prior&&q===p?JSON.parse(cp.execFileSync('git',['show',base+':'+p],{encoding:'utf8'})):JSON.parse(fs.readFileSync(q,'utf8'))});
(async()=>{const before=A.workspaceSnapshot(await A.load(fetcher(true)));A.clearPending();const after=A.workspaceSnapshot(await A.load(fetcher(false)));for(const [g,n,a,b] of changes){assert.equal(after.listGroups[g].candidates[n].name,b);after.listGroups[g].candidates[n].name=a;}assert.deepEqual(after,before);console.log('PASS exact three candidate names; all other raw and actual runtime fields unchanged');})().catch(e=>{console.error(e);process.exit(1)});
