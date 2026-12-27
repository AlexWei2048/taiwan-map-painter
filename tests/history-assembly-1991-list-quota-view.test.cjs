'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const A=require('../history-candidate-archive.js'),H=require('../history-early-seat-map.js'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const proof=require('../reports/research-handoffs/20261226-168-original-delivery-acceptance.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
let pending;const actual=()=>pending??=(async()=>{const [rows,coverage]=await Promise.all([A.load1991(fetcher),C.loadExpansionCoverage('national-assembly',1991,norm,fetcher)]);return {rows,coverage,model:H.model(rows,'national-assembly',norm)}})();
test('1991 archive detail consumes actual legal quota and list summary documents without hiding the table',async()=>{
 const {rows,coverage,model}=await actual(),scope=coverage.all.officialScopeEvidence,quota=coverage.all.assemblyLegalQuota,lists=coverage.all.assemblyListSummary;
 const before=structuredClone({rows,model,quota,lists}),out=H.assemblySummary(model,quota,lists,norm);
 a.equal(out.listQuotaKind,'law-derived');a.equal(out.byCounty.size,25);a.equal([...out.byCounty.values()].reduce((n,g)=>n+g.reserved_seats,0),19);
 a.equal(out.lists.length,8);a.equal(out.lists.reduce((n,g)=>n+g.seats,0),100);a.equal(out.lists.reduce((n,g)=>n+g.nominees,0),160);
 const effective=out.lists.filter(g=>g.quotaKind==='law-derived');a.equal(effective.length,4);a.deepEqual(effective.map(g=>g.quotaValue).sort((x,y)=>x-y),[1,1,2,6]);
 for(const q of quota.lists){const g=effective.find(g=>g.ballot===q.ballot&&g.party===norm(q.party));a.equal(g?.quotaValue,q.reserved_seats);a.equal(q.provisional_reserved_seats,null);a.equal(q.independent_quota_notice,false)}
 a.equal(effective.filter(g=>g.ballot==='national').reduce((n,g)=>n+g.quotaValue,0),8);a.equal(effective.filter(g=>g.ballot==='overseas').reduce((n,g)=>n+g.quotaValue,0),2);
 a.ok(out.lists.filter(g=>g.quotaKind==='na').every(g=>g.seats===0&&g.quotaValue===null));
 const metric=coverage.all.metrics.find(m=>m.key==='reserved_seats_list_original'||m.auditField==='reserved_seats_list_original');a.ok(metric);a.deepEqual([metric.complete,metric.total],[0,4]);
 a.equal(rows.length,468);a.equal(model.counties.reduce((n,g)=>n+g.confirmed,0),215);a.equal(model.counties.reduce((n,g)=>n+g.seats,0),219);a.deepEqual(model.special.map(g=>[g.ballot,g.seats,g.confirmed]),[['plains',3,3],['mountain',3,3]]);
 a.equal(scope.districts,56);a.equal(scope.explicitAdministrativeNames,299);a.equal(scope.wholeCountyDistricts,9);a.equal(scope.geometryVerified,0);
 a.equal(proof.runtime.originalProposal.length,55);for(const item of proof.runtime.originalProposal){const x=item.original,r=rows.filter(r=>r.ballot===x.ballot&&r.county===x.county&&r.number===x.referenceBallotNumber&&r.name===x.candidateName&&r.votes===x.votes);a.equal(r.length,1);a.equal(r[0].elected,true)}
 a.deepEqual({rows,model,quota,lists},before);
});
test('1991 display rejects mixed, corrupted or overclaimed list quotas',async()=>{
 const {coverage,model}=await actual(),quota=coverage.all.assemblyLegalQuota,lists=coverage.all.assemblyListSummary;
 for(const mutate of [q=>q.lists[0].reserved_seats++,q=>q.lists[0].provisional_reserved_seats=q.lists[0].reserved_seats,q=>q.lists[0].source_status='unverified',q=>q.lists[0].independent_quota_notice=true,q=>q.lists[0].original_seat_input_sha256='',q=>q.lists[0].seats++,q=>q.lists.pop(),q=>q.summary.listsProvisional=true]){
  const changed=structuredClone(quota);mutate(changed);a.throws(()=>H.assemblySummary(model,changed,lists,norm),/名单/);
 }
});
