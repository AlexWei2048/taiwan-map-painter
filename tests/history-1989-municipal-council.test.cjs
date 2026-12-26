'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const k=r('research/1989-kaohsiung-city-council/candidate-returns'),t=r('research/1989-taipei-city-council/evidence'),p=r('kaohsiung-city-1989-independent-roster');
test('1989 municipal archive does not count provisional evidence as full results',()=>{
 const o=C.council1989Coverage(k,t,p);a.equal(o.counties.length,2);a.equal(o.all.contests,0);a.equal(o.all.candidates,0);a.ok(o.counties.every(x=>!x.rosterVerified));a.equal(o.counties.find(x=>x.county==='原高雄市').status,'partial_verified');a.equal(o.counties.find(x=>x.county==='台北市').status,'conflict');
 a.equal(o.counties.find(x=>x.county==='原高雄市').city1989Evidence.record.candidates.length,94);
 a.equal(o.counties.find(x=>x.county==='台北市').city1989Evidence.record.districts.flatMap(d=>d.official_history_winner_records).length,51);
 a.equal(C.matrixEntry(o,'原高雄县',1989,'council').status,'na');a.equal(C.matrixEntry(o,'台北市',1989,'council').status,'conflict');
 a.equal(C.matrixEntry({counties:[]},'台北市',1990,'council').status,'na');a.equal(C.matrixEntry({counties:[]},'原高雄县',1990,'council').status,'unknown');
});
test('1989 conflicting and provisional values cannot silently become verified',()=>{
 for(const f of [x=>x.candidates[0].votes_as_printed++,x=>x.discrepancies_pending_primary[1].adjudicated_value=11836,x=>x.candidates[0].formal_party_nomination='中國國民黨']){const z=structuredClone(k);f(z);a.throws(()=>C.council1989Coverage(z,t,p),/1989市议员档案核验失败/);}
 for(const f of [x=>x.city_open_data.actual_ballots_cast=1215198,x=>x.districts[0].statutory_women_reserved_seats_from_city_history=2,x=>x.subdistrict_beitou.valid_votes++]){const z=structuredClone(t);f(z);a.throws(()=>C.council1989Coverage(k,z,p),/1989市议员档案核验失败/);}
 const z=structuredClone(p);z.members[0]='錯誤姓名';a.throws(()=>C.council1989Coverage(k,t,z),/1989市议员档案核验失败/);
});

const fs=require('node:fs/promises'),path=require('node:path'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1989 municipal source adjudication preserves raw variants, removes only accepted issues',async()=>{const o=await C.loadEarlyLocalCoverage('council',1989,norm,fetcher),t=o.counties.find(x=>x.county==='台北市'),k=o.counties.find(x=>x.county==='原高雄市');a.notEqual(t.status,'conflict');a.deepEqual([t.taipei1989TurnoutEvidence.adoptedRegistered,t.taipei1989TurnoutEvidence.adoptedBallotsCast],[1753983,1215160]);a.equal(t.taipei1989TurnoutEvidence.invalidVotes,null);a.equal(k.resolvedNameVariants.length,2);a.equal(k.earlyAuditGaps.filter(x=>x.status==='conflict').length,0);a.equal(k.resolvedVoteVariants.length,2);a.equal(k.status,'partial_verified');});
