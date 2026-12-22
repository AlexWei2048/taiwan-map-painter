const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),H=require('../history-coverage.js'),A=require('../history-early-local-archive.js'),E=require('../history-early-workspace.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),chronicle=require('../sources/history-expansion/penghu-1990-review.json'),period=require('../sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json'),features=require('../assets/village-history/2011-01-01/10016-six-town-reference.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1990 Penghu six council district statistics and vote maps use verified local scope without filling unknown parties',async()=>{
 const cov=await H.loadEarlyLocalCoverage('council',1990,n,fetcher),c=A.records(cov,n).filter(r=>r.county==='澎湖县');assert.equal(c.length,29);const m=E.penghu1990CouncilTownData(chronicle,period,features,c,n),o=E.overview(m.rows);
 assert.equal(m.towns.length,6);assert.equal(o.confirmed,19);assert.deepEqual(Object.values(o.statistics).map(x=>[x.value,x.known]),[[62458,6],[44019,6],[42785,6],[1234,6]]);
 assert.deepEqual(m.towns.map(t=>E.earlyVoteLead(m.rows.filter(r=>r.town===t.name),{allowUnknownNonLeader:true}).votes),[2840,2262,1833,1403,1139,881]);
 const rr=m.rows.filter(r=>r.town==='马公市');assert.equal(E.earlyVoteLead(rr),null);assert.ok(rr.some(r=>!r.party));const leader=rr.find(r=>r.votes===2840);leader.party='';assert.equal(E.earlyVoteLead(rr,{allowUnknownNonLeader:true}),null);
});
test('1990 reject wrong district scope, stats or raw award vote',async()=>{
 const c=A.records(await H.loadEarlyLocalCoverage('council',1990,n,fetcher),n).filter(r=>r.county==='澎湖县');
 let p=structuredClone(chronicle);p.council.districts[0].town='湖西鄉';assert.throws(()=>E.penghu1990CouncilTownData(p,period,features,c,n),/核验失败/);
 let q=structuredClone(c);q[0].statistics.valid_votes--;assert.throws(()=>E.penghu1990CouncilTownData(chronicle,period,features,q,n),/核验失败/);
 let v=structuredClone(period);v.districts_and_towns[0].candidates[0].votes++;assert.throws(()=>E.penghu1990CouncilTownData(chronicle,v,features,c,n),/核验失败/);
});
