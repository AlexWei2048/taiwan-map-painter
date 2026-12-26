const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2008 original five ballots and pre-merger scope tied to independently checked later historical references',()=>{
 const expected={'2008-president-regional':[7798,15596,7498,34,0,2358,0],'2008-legislative-regional':[7807,29008,7558,33,0,3549,3],'2008-legislative-party':[7810,93720,7554,33,6,6288,0],'2008-legislative-plains':[7810,39050,7448,33,6,3537,3595],'2008-legislative-mountain':[7810,54670,7448,33,6,4323,3472]};
 for(const d of M.datasets.filter(x=>x.year===2008)){
  a.equal(d.counties.length,25);let n=0,v=0,m=0,co=0,u0=0,checks=0,zeros=0,held=0;
  for(const e of d.counties){const s=require('../'+e.file),p=V.shardGeometrySelection(g,s),f=p.files.flatMap(file=>require('../'+file)),ref=originalReferenceMatches(V,s,f),q=R.reconcile(s);
   a.deepEqual(V.validate(s),[]);a.deepEqual(q.issues,[]);a.equal(s.electionDate,s.office==='president'?'2008-03-22':'2008-01-12');
   if(e.code==='10020'&&['plains','mountain'].includes(s.ballot)){a.equal(p.status,'boundary_pending');held++;}else if(e.code==='10020'){a.equal(p.status,'historical_reference');a.equal(p.date,'2006-03-11');a.equal(p.exactElectionDayBoundary,false);a.equal(p.version,'chiayi-pre201002-2008-stable-roster');a.equal(ref.size,106);}else{a.equal(p.date,'2011-01-01');a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false)}
   a.equal(V.shardGeometrySelection(g,{...s,electionDate:'2008-01-15'}).status,'boundary_pending');const groups=V.shardCombinedReferences(s,f);
   if(e.code==='10013'){
    const proof=require('../reports/research-handoffs/20261225-pingtung2008-whole-groups/proof.json'),rows=proof.cases[s.office+'-'+s.ballot],ids=proof.roster.membersByElectionKind[s.office];
    a.equal(groups.size,s.office==='legislative'?12:11);a.equal(rows.length,ids.length);a.equal(ref.size,proof.sourceGeometry.views[s.office].oldSingles);
    for(const [i,row] of rows.entries()){const x=groups.get(row.id);a.ok(x?.wholeGroupOnly);a.deepEqual(x.memberIds,ids[i].map(q=>q[0]));a.ok(!ref.has(row.id));a.ok(f.every(z=>!x.memberIds.includes(z.id)));const u=s.units.find(z=>z.id===row.id);a.deepEqual(u.votes,row.votes);a.deepEqual(u.statistics,row.statistics);if(u.statistics.valid_votes===0)a.equal(V.result(u,s.candidates).leaders.length,0);}
   }else a.equal(groups.size,['matsu2004_2012_verified_whole_group_reference','matsu2008_2014_verified_whole_group_reference'].includes(s.coverageScope)?7:0);
   for(const u of s.units){a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');const x=ref.get(u.id);if(x){if(e.code==='10015'&&['10015110002','10015110005'].includes(x.id)){const r=require('../reports/research-handoffs/20261225-hualien2008-shared-retrace/proof.json').cases[s.office+'-'+s.ballot].rows.find(r=>r.unit.id===u.id);a.equal(x.id,r.geoId);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));a.deepEqual(u.votes,r.unit.votes);a.deepEqual(u.statistics,r.unit.statistics);}else if(e.code==='10008'&&['10008120011','10008120012'].includes(x.id)){const row=require('../reports/research-handoffs/20261225-nantou2008-shared-retrace/proof.json').cases[s.office+'-'+s.ballot].rows.find(r=>r.unit.id===u.id);a.equal(x.id,row.geoId);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));a.deepEqual(u.votes,row.unit.votes);a.deepEqual(u.statistics,row.unit.statistics);}else if(s.fuxing2008Reference?.unitCodes?.[u.id]){a.equal(x.id,s.fuxing2008Reference.unitCodes[u.id]);a.equal(u.townCode,'source:03:007:005');a.equal(u.sourceTownOfficial,'褔興鄉');a.equal(u.originalCECRISTownCode,'10007000');a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(e.code==='10020'){a.equal(x.id,s.chiayi2008HistoricalReferenceSupplement.unitCodes[u.id]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.townId,s.fuxing2008Reference?.unitCodes?.[u.id]?'10007060':u.townCode);a.notEqual(x.id,'10013280006');a.equal(u.unitType,'village')}
    else if(u.unitType!=='village')a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));
    if(s.office==='legislative'&&s.ballot==='regional')a.ok(u.votes.every(([id])=>s.candidates.find(c=>c.id===id).districtCode===u.districtCode));
   }
   n+=s.units.length;v+=s.units.reduce((n,u)=>n+u.votes.length,0);m+=ref.size;co+=s.units.filter(u=>u.unitType==='combined').length;u0+=s.units.filter(u=>u.unitType==='unresolved').length;checks+=q.checks;zeros+=s.units.filter(u=>u.statistics.valid_votes===0).length;
  }
  a.deepEqual([n,v,m,co,u0,checks,zeros],expected[d.id]);a.equal(held,['plains','mountain'].includes(d.ballot)?1:0);
 }
});
test('2008 original form resolves Hunei missing electronic glyph and does not split Taoyuan same-name printed reporting scopes',()=>{
 const s=require('../assets/village-elections/2008-president-regional/10012.json'),u=s.units.find(x=>x.originalReportingKey==='03:012:00:016:0182');
 a.equal(u.nameOfficial,'公舘村');a.equal(u.nameOriginalElectronic,'');a.equal(u.nameOriginalPrinted,'公�村');a.deepEqual(Object.values(u.statistics),[1828,1386,1371,15]);a.deepEqual(u.votes.map(x=>x[1]),[733,638]);
 for(const b of ['party','plains','mountain']){const s=require('../assets/village-elections/2008-legislative-'+b+'/10003.json');const q=s.units.filter(u=>u.unitType==='unresolved');a.equal(q.length,6);a.ok(q.every(u=>!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id)));}
 const c=require('../assets/history-president-2008.json');a.equal(c.candidacies.find(x=>x.contest_id==='president:2008:新竹县'&&x.ballot_number==='1').votes,73178);
});
