'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict');
const id="by:township:2007-03-17:台中县:霧峰鄉",old="https://www.dbas.taichung.gov.tw/media/205055/27413395071.pdf#page=82",next="https://web.cec.gov.tw/api/file/e0a100f2-eee2-49df-8863-64d4b6c718e9.pdf#page=1";
const files=["sources/history-by-election-gazette-returns.json","assets/history-by-elections.json"];
for(let i=0;i<files.length;i++){const p=files[i],a=JSON.parse(cp.execFileSync('git',['show','611307d54ecf108dd913fb5f5fe8e535f657eb06:'+p],{encoding:'utf8',maxBuffer:16*1024*1024})),b=JSON.parse(fs.readFileSync(p,'utf8'));const x=i?a.contests[123]:a[id],y=i?b.contests[123]:b[id];assert.equal(i?y.id:y.catalog.id,id);assert.equal(x.turnout_source,old);assert.equal(y.turnout_source,next);assert.deepEqual(y.turnout,{electorate:47746,ballots:20332,valid:20115,invalid:217});assert.equal(y.candidates.reduce((s,c)=>s+c.votes,0),20115);y.turnout_source=old;assert.deepEqual(a,b)}
console.log('PASS one logical source field across two exact mirrors, all other fields unchanged');
