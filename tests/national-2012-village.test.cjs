const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2012 original 5-ballot counts, same-day scope and reconciled historical reference geometry',()=>{
 const expected={'2012-president-regional':[23421,30,0,2730,0],'2012-legislative-regional':[26736,28,2,3389,0],'2012-legislative-party':[85877,30,0,5850,0],'2012-legislative-plains':[78070,30,0,5460,2758],'2012-legislative-mountain':[46842,30,0,3900,2658]};
 for(const d of M.datasets.filter(x=>x.year===2012)){
  a.equal(d.counties.length,22);let n=0,v=0,m=0,co=0,u0=0,checks=0,zeros=0;
  for(const e of d.counties){const s=require('../'+e.file),p=V.shardGeometrySelection(g,s),f=p.files.flatMap(file=>require('../'+file)),ref=V.shardReferenceMatches(s,f),q=R.reconcile(s);
   a.deepEqual(V.validate(s),[]);a.deepEqual(q.issues,[]);a.equal(p.date,'2011-01-01');a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);
   a.equal(V.shardGeometrySelection(g,{...s,electionDate:'2012-01-15'}).status,'boundary_pending');a.equal(V.shardCombinedReferences(s,f).size,s.coverageScope==='matsu2004_2012_verified_whole_group_reference'?7:s.countyCode==='10013'?12:0);
   for(const u of s.units){a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');const x=ref.get(u.id);if(x){a.equal(x.sourceReportingKey,u.referenceReportingKey);const r=require('../reports/research-handoffs/20261225-2012-same-source-retrace/proof.json').cases[s.office+'-'+s.ballot+'-'+s.countyCode]?.rows.find(r=>r.unit.id===u.id);if(r){a.equal(x.id,r.geoId);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));a.deepEqual(u.votes,r.unit.votes);a.deepEqual(u.statistics,r.unit.statistics);}else if(s.oldGlyph2012Reference?.unitCodes?.[u.id]){a.equal(x.id,s.oldGlyph2012Reference.unitCodes[u.id]);a.equal(x.townId,u.townCode);}else if(s.southernCentralGlyph2012Reference?.unitCodes?.[u.id]){a.ok(['10007','10008','10013','10020'].includes(s.countyCode));a.equal(x.id,s.southernCentralGlyph2012Reference.unitCodes[u.id]);a.equal(x.townId,u.townCode);}else if(s.yunlinGlyph2012Reference?.unitCodes?.[u.id]){a.equal(s.countyCode,'10009');a.equal(x.id,s.yunlinGlyph2012Reference.unitCodes[u.id]);a.equal(x.townId,u.townCode);}else if(s.namasia2012Reference?.unitCodes?.[u.id]){a.equal(x.id,s.namasia2012Reference.unitCodes[u.id]);a.equal(x.townId,'64000380');a.equal(u.townCode,x.townId);}else a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial);a.notEqual(x.id,'10013280006');a.equal(u.unitType,'village')}
    else if(u.unitType!=='village')a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));
    if(s.office==='legislative'&&s.ballot==='regional')a.ok(u.votes.every(([id])=>s.candidates.find(c=>c.id===id).districtCode===u.districtCode));
   }
   n+=s.units.length;v+=s.units.reduce((n,u)=>n+u.votes.length,0);m+=ref.size;co+=s.units.filter(u=>u.unitType==='combined').length;u0+=s.units.filter(u=>u.unitType==='unresolved').length;checks+=q.checks;zeros+=s.units.filter(u=>u.statistics.valid_votes===0).length;
  }
  a.deepEqual([v,co,u0,checks,zeros],expected[d.id]);a.equal(n,7807);a.equal(m,7754);
 }
});
test('2012 post-recount votes and Taoyuan nomination do not revert to older NCCU print errors',()=>{
 const s=require('../assets/village-elections/2012-legislative-party/66000.json'),u=s.units.find(x=>x.referenceReportingKey==='03:000:00:023:0489');
 a.ok(u);const n=new Map(s.candidates.map(x=>[x.id,x.number]));a.ok(u.votes.every(([id])=>n.has(id)));
 const ds=require('../assets/history-legislative-2012.json');const x=Object.fromEntries(ds.rows.filter(r=>r.electorate==='party'&&r.level==='national').map(r=>[r.party,r.votes]));
 a.deepEqual([x['中国国民党'],x['民主进步党'],x['台湾团结联盟']],[5863279,4556424,1178797]);
 const t=require('../assets/village-elections/2012-legislative-regional/10003.json'),c=t.candidates.find(x=>x.name==='黄嘉华');
 a.ok(c);a.equal(c.party,'人民最大党');a.equal(t.units.flatMap(u=>u.votes).filter(([id])=>id===c.id).reduce((n,[,v])=>n+v,0),717);
});
