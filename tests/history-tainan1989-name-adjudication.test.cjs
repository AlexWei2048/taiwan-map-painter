'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const raw=require('../sources/history-expansion/mayor-1989-secondary-staging.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1989 Tainan mayor name adjudication retains original evidence and votes',async()=>{
 const o=await C.loadEarlyLocalCoverage('mayor',1989,norm,fetcher),t=o.counties.find(x=>x.county==='原台南县');
 const old=raw.contests.find(x=>x.county==='臺南縣').candidates.find(x=>x.name==='李宗潘'),c=t.earlyMayor1989[0].candidates.find(x=>x.name==='李宗藩');
 a.equal(c.votes,234237);a.equal(c.prior_name,old.name);a.equal(old.party,null);
 a.equal(c.party,'民主進步黨');
 a.deepEqual(c.nominationEvidence,{source:'sources/history-expansion/mayor-1989-miaoli-tainan-nominations.json',page:120,code:'民提',definitionPage:123});
 a.equal(t.status,'partial_verified');
 a.deepEqual([c.number,c.gender,c.incumbent,c.elected],[2,'男',false,false]);a.ok(!t.earlyAuditGaps.some(x=>x.id==='1989-mayor:李宗潘'));a.ok(raw.conflicts.some(x=>x.candidate==='李宗潘'&&x.decision===null));
});
