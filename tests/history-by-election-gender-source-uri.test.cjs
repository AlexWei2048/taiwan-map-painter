'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Core=require('../history-by-election-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const bad="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/2002%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7%E9%81%B8%E8%89%89/elcand.csv",good="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/2002%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89/elcand.csv";
const targets=[['by:township:2007-11-10:高雄县:鳥松鄉','陳金川',3,'sources/history-expansion/research/2007-niaosong-by-election-fields/evidence.json'],['by:township:2008-01-26:云林县:斗六市','陳慶興',null,'sources/history-expansion/research/2008-douliu-by-election-identity-and-tenure/evidence.json']];
test('two previously accepted by-election gender source links use the same exact official CSV spelling and remain mirrored without changing candidate values',()=>{
 const a=read('assets/history-by-elections.json'),g=read('sources/history-by-election-gazette-returns.json');
 assert.deepEqual(Core.validate(a),[]);assert.equal(decodeURIComponent(good).includes('鄉鎮市長選舉'),true);assert.equal(decodeURIComponent(bad).includes('鄉鎮市長選艉'),true);
 for(const [id,name,number,report] of targets){const c=a.contests.find(x=>x.id===id),canon=g[id].catalog,r=c.partial_candidate_returns.rows.find(x=>x.name===name),s=canon.partial_candidate_returns.rows.find(x=>x.name===name);assert.equal(c.status,'catalog-only');assert.deepEqual(r,s);assert.equal(r.number,number);assert.equal(r.gender,'男');assert.equal(r.genderEvidenceReport,report);assert.equal(r.genderSource,good);assert.equal(r.genderSourceStatus,'cross-checked-other-records');assert.notEqual(r.genderSource,bad);}
 assert.equal(read(targets[0][3]).sources.cec2002Archive.url,bad);assert.equal(read(targets[1][3]).sources.cec2002.url,good);assert.equal(read(targets[0][3]).sources.cec2002Archive.sha256,'f717951a3e1f0c78782faaf87b3ddf14e30686eb600b2c00ff67221133a10e1e');assert.equal(read(targets[1][3]).sources.cec2002.sha256,'f717951a3e1f0c78782faaf87b3ddf14e30686eb600b2c00ff67221133a10e1e');
});
