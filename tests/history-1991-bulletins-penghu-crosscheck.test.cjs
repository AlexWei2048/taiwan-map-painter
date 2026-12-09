'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),L=require('../history-local.js'),E=require('../scripts/audit_data_completeness_expansion.cjs'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
const row=(r,c)=>r.counties.find(x=>x.county===c);
test('1991 ten jurisdictions and cross-county bulletin records remain distinct from actual election results',async()=>{const r=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);a.equal(r.all.bulletinRegistrationRecords,77);a.equal(r.all.bulletinRegionalRecords,68);a.equal(r.all.bulletinMinorityRecords,9);a.equal(r.counties.reduce((n,x)=>n+(x.bulletinRegistrationRecords||0),0),68);a.equal(row(r,'澎湖县').bulletinRegistrationRecords,5);a.equal(row(r,'花莲县').status,'conflict');a.match(row(r,'花莲县').sourceConflictNote,/许家琛/);a.match(row(r,'台东县').sourceConflictNote,/杨荆生/);a.ok(r.all.centralEarlySections.some(x=>x.rows.length===9));a.ok(E.scanExpansionCoverage(r).issues.some(x=>x.county==='花莲县'&&x.fields==='source_conflict'));});
test('1994 Penghu governor and provincial council retain the resolved source variants',async()=>{
 const governor=await C.loadExpansionCoverage('governor',1994,norm,fetcher),g=row(governor,'澎湖县');
 a.equal(g.status,'core');
 a.equal(g.metrics.find(x=>x.label.includes('分乡票数核验')).complete,30);
 a.ok(g.coverageNotes.some(x=>x.includes('同期刊物65票原值')));
 a.ok(!E.scanExpansionCoverage(governor).issues.some(x=>x.county==='澎湖县'&&x.fields==='source_conflict'));
 const provincial=await C.loadExpansionCoverage('provincial-council',1994,norm,fetcher),p=row(provincial,'澎湖县');
 a.equal(p.status,'core');
 a.equal(p.metrics.find(x=>x.label.includes('分乡票数核验')).complete,12);
 a.equal(p.metrics.find(x=>x.label.includes('分乡选举人数核验')).complete,6);
 a.ok(p.coverageNotes.some(x=>x.includes('同期刊物64,218')));
 const issues=E.scanExpansionCoverage(provincial).issues;
 a.ok(!issues.some(x=>x.county==='澎湖县'&&x.fields==='source_conflict'));
 a.ok(issues.some(x=>x.county==='全部地区'&&x.fields==='source_conflict'));
});
test('1993 mayor and 1994 township independent publication evidence retains six incumbency leads and no new candidates',async()=>{for(const office of ['mayor','township']){const s=await L.loadCycle(1994,office,fetcher),o=await C.prepareOptions(s,office,{fetcher,local:L,evidence:{entries:[],verifiedChecks:[]}}),r=C.analyze(s,office,norm,o),p=row(r,'澎湖县');a.ok(o.penghuLaterReview);a.ok(p.centralEarlySections.length);if(office==='mayor')a.equal(p.metrics.find(x=>x.label.includes('分乡票数核验')).complete,12);else a.equal(p.metrics.find(x=>x.label.includes('明确连任身份')).complete,4);}});
test('Penghu provincial adjudication fails closed when a source statistic is changed',async()=>{
 const bad=async p=>{
  const r=await fetcher(p);
  if(!p.endsWith('1994-1996-provincial-direct-and-by-election/direct-verification.json'))return r;
  const value=await r.json();
  value.penghuLocalAdjudication.towns[0].statistics.registered_voters++;
  return {ok:true,json:async()=>value};
 };
 await a.rejects(()=>C.loadExpansionCoverage('provincial-council',1994,norm,bad),/1994省议员政大直接档案核验失败|1994省议员政大直接核验范围不符/);
});
