'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-local-archive.js'),H=require('../history-coverage.js'),M=require('../history-early-seat-map.js'),C=require('../history-candidate-archive.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('1989 city council separates elections and preserves original source tiers',async()=>{
 const r=A.records(await H.loadEarlyLocalCoverage('council',1989,undefined,fetcher)),m=M.model(r,'council');
 assert.equal(r.length,194);assert.equal(m.counties.length,2);assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),94);assert(r.every(x=>x.listedParty||!x.party));assert(C.years('council').includes(1989));
});
test('1990 council map includes only existing candidate tables, not term rosters',async()=>{
 const r=A.records(await H.loadEarlyLocalCoverage('council',1990,undefined,fetcher)),m=M.model(r,'council');
 assert.equal(r.length,406);assert.equal(m.counties.length,5);
 const tp=r.filter(x=>x.county==='台北县');assert.equal(tp.length,152);assert(tp.every(x=>Number.isFinite(x.share)));assert.equal(new Set(tp.map(x=>x.district)).size,12);for(const d of new Set(tp.map(x=>x.district)))assert(Math.abs(tp.filter(x=>x.district===d).reduce((s,x)=>s+x.share,0)-100)<1e-8);
 assert(!r.some(x=>x.county.includes('／')));assert(!r.some(x=>x.county==='南投县'||x.county==='云林县'));
 const k=r.filter(x=>x.county==='高雄县'&&x.district==='第3选区'&&[7,8].includes(x.number));assert.equal(k.length,2);assert(k.every(x=>x.elected===null));assert(C.years('council').includes(1990));
});
test('1990 township map includes 81 individual township contests, never county winner totals',async()=>{
 const r=A.records(await H.loadEarlyLocalCoverage('township',1990,undefined,fetcher)),m=M.model(r,'township');
 assert.equal(r.length,189);assert.equal(m.counties.length,81);
 const kh=r.filter(x=>x.county==='高雄县');
 assert.equal(kh.length,57);assert.equal(kh.filter(x=>x.elected).length,27);
 assert.equal(kh.reduce((s,x)=>s+x.votes,0),497922);
 assert.equal(new Set(kh.map(x=>x.district)).size,27);
 assert.equal(kh.filter(x=>x.nameUnclear).length,2);
 const toCN=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 assert(kh.every(x=>!x.party||['中国国民党','民主进步党'].includes(toCN(x.party))));
 assert.equal(kh.filter(x=>x.party).length,15);
 const tp=r.filter(x=>x.county==='台北县');assert.equal(tp.length,78);assert(tp.every(x=>x.statistics&&x.statistics.valid_votes>0&&x.share===100*x.votes/x.statistics.valid_votes));assert.equal(new Set(tp.map(x=>x.district)).size,29);for(const d of new Set(tp.map(x=>x.district)))assert(Math.abs(tp.filter(x=>x.district===d).reduce((s,x)=>s+x.share,0)-100)<1e-8);assert(r.filter(x=>x.county!=='台北县'&&!x.derivedSingleCandidate&&!x.unknownNumberEvidence).every(x=>x.share===null));assert.equal(M.geographicLookup(m).size,81);
 const east=r.filter(x=>x.derivedSingleCandidate);assert.equal(east.length,3);assert.deepEqual(east.map(x=>x.votes),[4266,1253,1276]);assert(east.every(x=>x.number===null&&!x.party&&x.incumbent===null&&x.share===100&&x.elected===true));assert(!r.some(x=>x.county==='台东县'&&x.district==='鹿野乡'));
 assert(m.counties.every(g=>g.seats===1));assert.equal(r.filter(x=>x.county!=='高雄县'&&x.nameUnclear).length,4);assert(C.years('township').includes(1990));
 assert.equal(M.townKey('台北县','板桥市'),M.townKey('台北县','板桥区'));
});

test('combined council cycle preserves all actual archive rows, original year, source status and distinct counties',async()=>{
 const [first,second]=await Promise.all([1989,1990].map(async year=>A.records(await H.loadEarlyLocalCoverage('council',year,undefined,fetcher))));
 const merged=A.combineCouncilCycle(first,second),W=require('../history-early-workspace.js');
 assert.equal(merged.length,first.length+second.length);assert.deepEqual(merged.map(r=>r.year),[...first,...second].map(r=>r.year));assert(merged.every(r=>r.routeYear===1990));
 assert.deepEqual(merged.map(({routeYear,...r})=>r),[...first,...second].map(({routeYear,...r})=>r));
 assert.equal(W.overview(merged).listed,W.overview(first).listed+W.overview(second).listed);
 assert.throws(()=>A.combineCouncilCycle(first,[{...first[0],year:1990}]),/范围重叠/);
 assert.equal(H.matrixEntry({},'金门县',1990,'council').status,'na');assert.equal(H.matrixEntry({},'连江县',1990,'council').status,'na');
 const csv=require('../history-export-core.js').archiveCsv(merged);assert(csv.includes('"1989","县市议员"'));assert(csv.includes('"1990","县市议员"'));
});

test('1990 Lienchiang four complete candidate lists retain unknown ballot numbers and partial turnout',async()=>{const x=await H.loadEarlyLocalCoverage('township',1990,undefined,fetcher),e=x.counties.find(c=>c.county==='连江县'),r=A.records(x).filter(c=>c.county==='连江县');assert.equal(e.contests,4);assert.equal(r.length,5);assert.equal(r.reduce((n,c)=>n+c.votes,0),2471);assert.equal(r.filter(c=>c.elected).length,4);assert(r.every(c=>c.number===null&&!c.party&&c.gender==='男'&&typeof c.incumbent==='boolean'));assert.deepEqual(r.map(c=>c.incumbent),[false,false,false,true,true]);assert.equal(M.model(r,'township').counties.length,4);assert.equal(r.find(c=>c.district==='东引乡').statistics.ballots_cast,391);assert.equal(e.rosterVerified,false);assert(e.earlyAuditGaps.some(g=>g.field==='ballot_number'));});
