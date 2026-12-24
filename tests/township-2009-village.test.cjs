const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
test('2009 township ordinary contests and printed Zhubei statistics are independently tied to real geographic scope',()=>{
 let units=0,votes=0,stats=0,maps=0,checks=0,corrections=0;
 const d=manifest.datasets.find(x=>x.id==='2009-township-regional');a.equal(d.counties.length,14);
 for(const e of d.counties){const s=require('../'+e.file),p=V.shardGeometrySelection(g,s),f=p.files.flatMap(file=>require('../'+file)),m=V.shardReferenceMatches(s,f),q=R.reconcile(s);a.deepEqual(V.validate(s),[]);a.deepEqual(q.issues,[]);a.equal(s.electionDate,'2009-12-05');a.equal(s.year,2009);a.equal(p.status,'historical_reference');a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);
  for(const u of s.units){a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));a.ok(u.archiveReportingKey);
   const x=m.get(u.id),z=s.miaoli2009ZhunanReference?.mapRows?.find(r=>r[0]===u.id),extra=s.taoyuan2009RosterReference?.mapRows?.[u.id]??s.taoyuan2009YangmeiReference?.mapRows?.[u.id];if(z){a.ok(x);a.equal(x.id,z[1]);a.equal(x.nameOfficial,z[2]);a.equal(x.townId,u.townCode);a.equal(u.statistics.valid_votes,z[3]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(extra){a.ok(x);a.equal(x.id,extra[0]);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.townId,u.townCode);a.equal(x.originalReportingKey.split(':').at(-1),u.originalReportingCode);}else if(x){a.equal(x.originalReportingKey,u.referenceMayorReportingKey);a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial);a.notEqual(x.id,'10013280006')}
   if(u.statisticsEvidence){corrections++;a.equal(e.code,'10004');a.equal(u.nameOfficial,'竹北里');a.deepEqual(u.statisticsEvidence.stations,[33,34,35,36,41]);a.deepEqual(Object.values(u.statistics),[6060,3971,3799,172]);a.equal(u.originalElectronicStats.ballots_cast,4103);}
  }
  units+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.length*4;maps+=m.size;checks+=q.checks;
 }
 a.deepEqual([units,votes,stats,maps,checks,corrections],[3677,8262,14708,3336,1314,1]);
});
