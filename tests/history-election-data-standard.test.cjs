'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const {expandedOffices,loadExpansionCoverage,scanExpansionCoverage,config}=require('../scripts/audit_data_completeness_expansion.cjs');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..'),fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('unified requirements preserve historical institutions and no fabricated list votes',()=>{
 assert.deepEqual(expandedOffices,['governor','provincial-council','national-assembly']);
 assert.equal(config.cutoffInclusive,'1987-07-15');
 assert.equal(config.rules.governor.regional.womenReservedSeats,'not_applicable');
 assert.equal(config.rules['national-assembly'].national.personalVotes,false);
 assert.deepEqual(config.rules['national-assembly'].national.statisticsFields,[]);
 assert.deepEqual(config.rules['provincial-council'].plains.levels,['all','county','district','town']);
 assert.equal(config.incumbencyExceptions[0].incumbent_at_election,true);
});
test('all six expansion cycles share the browser loader and generate actionable audit tasks',async()=>{
 for(const office of expandedOffices)for(const year of config.expandedRegularYears[office]){
  const r=await loadExpansionCoverage(office,year,norm,fetcher);
  assert.equal(r.office,office);assert.equal(r.year,year);assert.ok(r.all&&r.counties.length);
  const scan=scanExpansionCoverage(r);
  if(office==='governor'&&year===1994){
   assert.equal(r.all.verifiedFieldCount,3222);
   assert.equal(r.counties.length,21);
   for(const e of [r.all,...r.counties]){
    assert.deepEqual(e.evidenceDimensions,{roster:true,source:true,geography:true,boundary:false});
    assert.equal(e.verificationStatus,'partial');
    assert.deepEqual(e.verificationSummary,{passed:e.verifiedFieldCount,total:e.verifiedFieldCount,conflicts:0,unread:0});
   }
   assert.deepEqual(scan.issues.map(x=>x.fields),['historical_boundary']);
  }else assert.ok(scan.issues.some(x=>x.fields==='source_verification'));
  assert.ok(scan.issues.every(x=>x.year===year&&x.office===office&&x.status!=='missing'));
  if(office==='governor'||office==='national-assembly'&&year===2005)assert.ok(!scan.issues.some(x=>x.fields.startsWith('reserved_seats')));
  else if(office==='provincial-council'&&[1989,1994].includes(year)){
   // The original-notice verifier establishes all 21 regional and three minority scopes.
   assert.equal(r.all.earlyStatutoryQuotaEvidence.length,21);
   assert.equal(r.all.earlyStatutoryQuotaMinorityEvidence.length,3);
   assert.ok(r.all.earlyStatutoryQuotaEvidence.every(x=>x.originalLegalVerification));
   for(const key of ['reserved_seats_regional','reserved_seats_original_notice','reserved_seats_plains','reserved_seats_mountain']){
    const m=r.all.metrics.find(m=>m.key===key);
    assert.ok(m&&m.total>0);assert.equal(m.complete,m.total);
   }
   assert.ok(!scan.issues.some(x=>x.fields.startsWith('reserved_seats')));
  }
  else assert.ok(scan.issues.some(x=>x.fields.startsWith('reserved_seats')));
  if(office==='provincial-council'||office==='national-assembly'&&year!==2005)assert.ok(scan.issues.some(x=>x.fields==='minority_town_returns'&&x.status==='unverified'));
  if(office==='national-assembly'&&year===2005){
   assert.equal(r.all.metrics.find(m=>m.key==='nomination_rank').total,686);
   assert.equal(r.all.metrics.find(m=>m.key==='nominee_gender').complete,686);
   assert.equal(r.all.metrics.find(m=>m.key==='nomination_rank').complete,686);
   assert.equal(r.all.metrics.find(m=>m.key==='reserved_seats_list').complete,12);
   assert.ok(!scan.issues.some(x=>['nomination_rank','nominee_gender','reserved_seats_list'].includes(x.fields)));
  }
 }
});
test('unavailable source cannot be converted into a missing-data finding',async()=>{
 await assert.rejects(loadExpansionCoverage('governor',1994,norm,async()=>({ok:false})),/读取失败/);
});
