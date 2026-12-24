const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
test('2009 county council original printed corrections, actual district scope, and dated references remain separate',()=>{
 let units=0,votes=0,stats=0,maps=0,checks=0,zero=0,corrections=0;
 const ds=manifest.datasets.filter(x=>x.id.startsWith('2009-council-'));a.equal(ds.length,3);
 for(const d of ds)for(const e of d.counties){
  const s=require('../'+e.file),p=V.shardGeometrySelection(g,s),f=p.files.flatMap(file=>require('../'+file)),m=V.shardReferenceMatches(s,f),q=R.reconcile(s);
  a.deepEqual(V.validate(s),[]);a.deepEqual(q.issues,[]);a.equal(s.year,2009);a.equal(s.electionDate,'2009-12-05');
  if(p.status==='historical_reference'){a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);}
  else a.equal(m.size,0);
  for(const u of s.units){
   a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));a.ok(u.archiveReportingKey);
   const x=m.get(u.id),y=s.penghu2009MagongHuxiReference?.mapRows?.find(r=>r[0]===u.id),z=s.miaoli2009ZhunanReference?.mapRows?.find(r=>r[0]===u.id),longtan=s.taoyuan2009LongtanReference?.mapRows?.[u.id],rural=s.taoyuan2009RuralReference?.mapRows?.[u.id],extra=s.taoyuan2009RosterReference?.mapRows?.[u.id]??s.taoyuan2009YangmeiReference?.mapRows?.[u.id]??s.changhua2009YuanlinReference?.mapRows?.[u.id]??s.miaoli2009ToufenReference?.mapRows?.[u.id];if(y){a.ok(x);a.equal(x.id,y[1]);a.equal(x.nameOfficial,y[4]);a.equal(u.nameOfficial,y[3]);a.equal(x.townId,u.townCode);a.equal(u.statistics.valid_votes,y[5]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(z){a.ok(x);a.equal(x.id,z[1]);a.equal(x.nameOfficial,z[2]);a.equal(x.townId,u.townCode);a.equal(u.statistics.valid_votes,z[3]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(longtan){a.ok(x);a.equal(x.id,longtan[0]);a.equal(x.townId,longtan[1]);a.equal(x.townOfficial,longtan[2]);a.equal(x.nameOfficial,longtan[3]);a.equal(u.nameOfficial,longtan[3]);a.equal(x.geoOriginalId,'68000'+x.id.slice(5));a.equal(x.originalReportingKey,'10003:090:'+longtan[4]);a.equal(u.originalReportingCode,longtan[4]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(rural){a.ok(x);a.equal(x.id,rural[0]);a.equal(x.townId,rural[1]);a.equal(x.townOfficial,rural[2]);a.equal(x.nameOfficial,rural[3]);a.equal(u.nameOfficial,rural[3]);a.equal(x.geoOriginalId,'68000'+x.id.slice(5));a.equal(x.originalReportingKey,'10003:'+u.townCode.slice(5)+':'+rural[4]);a.equal(u.originalReportingCode,rural[4]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(extra){a.ok(x);a.equal(x.id,extra[0]);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.townId,u.townCode);a.equal(x.originalReportingKey.split(':').at(-1),u.originalReportingCode);}else if(x){a.equal(x.originalReportingKey,u.referenceMayorReportingKey);a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial);a.notEqual(x.id,'10013280006')}
   if(u.statistics.valid_votes===0){zero++;a.equal(V.result(u,s.candidates).leaders.length,0);}
   if(e.code==='10003'&&['糠榔村','菓林村'].includes(u.nameOfficial)&&['10003110','10003060'].includes(u.townCode))a.ok(!x);
   if(e.code==='10003'&&u.townCode==='10003090'&&u.nameOfficial==='龍祥村')a.ok(!x);
   if(u.statisticsEvidence){corrections++;a.equal(e.code,'10004');a.equal(d.ballot,'regional');a.ok(['新崙里','竹仁里'].includes(u.nameOfficial));a.deepEqual(u.statisticsEvidence.stations,u.nameOfficial==='新崙里'?[30,31,32]:[37,38,39,40,42]);a.deepEqual(Object.values(u.statistics),u.nameOfficial==='新崙里'?[4380,3058,3014,44]:[6294,4145,4078,67]);a.notEqual(u.originalElectronicStats.valid_votes,u.statistics.valid_votes);}
   if(u.sourceTownOfficial){a.equal(e.code,'10007');a.equal(d.ballot,'plains');a.equal(u.sourceTownOfficial,'褔興鄉');a.equal(u.townOfficial,'福興鄉');}
  }
  units+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.length*4;maps+=m.size;checks+=q.checks;
 }
 a.deepEqual([units,votes,stats,maps,checks,zero,corrections],[9307,54327,37228,8996,4231,1544,2]);
});
