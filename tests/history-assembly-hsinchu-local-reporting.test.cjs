'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('Hsinchu assembly local reporting adds only source-backed values and preserves conflicts',async()=>{for(const [year,v,s] of [[1991,27,19],[1996,12,8]]){const out=await C.loadExpansionCoverage('national-assembly',year,norm,fetcher),c=out.counties.find(e=>e.county==='新竹市'),r=c.assemblyHsinchuLocalReporting;assert.equal(r.votes.length,v);assert.equal(r.statistics.length,s);assert.equal(r.held.length,year===1991?1:0);assert.equal(c.metrics.find(m=>m.label==='新竹市地方候选票（市志转录待原表）').complete,v);assert.notEqual(c.status,'complete');if(year===1991){assert.equal(r.votes.find(x=>x.town==='北區'&&x.number===1).acceptedValue,6839);assert.equal(r.votes.find(x=>x.town==='香山區'&&x.number===1).acceptedValue,3269);assert(!r.statistics.some(x=>x.town==='香山區'&&x.field==='valid_votes'));}else {const a=r.votes.find(x=>x.ballot==='mountain'&&x.number===1);assert.equal(a.name,'林益陸');assert.equal(a.originalName,'林益隆');assert.equal(a.acceptedValue,77);assert.equal(r.resolvedVariants.length,1);assert.equal(r.resolvedVariants[0].name,'林益隆');assert.equal(c.metrics.find(m=>m.label==='新竹市地方候选票（市志转录待原表）').total,12);assert.ok(!r.statistics.some(x=>['valid_votes','ballots_cast','invalid_votes'].includes(x.field)));assert.ok(!c.coverageNotes.some(x=>x.includes('77票暂不归属')));}}});
test('regional Hsinchu scans were independently reread without promoting the unsigned 1991 town returns',async()=>{
 const city=async y=>(await C.loadExpansionCoverage('national-assembly',y,norm,fetcher)).counties.find(x=>x.county==='新竹市');
 const c=await city(1991), r=c.assemblyHsinchuLocalReporting;
 assert.match(c.coverageNotes.join(' '),/已重阅市志第843至845页/);
 assert.match(c.coverageNotes.join(' '),/非当届签章实录/);
 assert.deepEqual(r.regionalScanReplay.pages,[843,844,845]);
 assert.equal(r.regionalScanReplay.electionDayReturnRead,false);
 assert.equal(r.votes.length,27);
 assert.equal(r.statistics.length,19);
 assert.equal(r.held[0].value,20643);
 assert.doesNotMatch((await city(1996)).coverageNotes.join(' '),/已重阅市志第843至845页/);
});
