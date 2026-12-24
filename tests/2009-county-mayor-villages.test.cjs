const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
test('2009 actual county election remains distinct from 2010 metro; exact report keys and affected areas stay isolated',()=>{
 let units=0,votes=0,stats=0,maps=0,checks=0;
 const d=manifest.datasets.find(x=>x.id==='2009-mayor-regional');a.equal(d.counties.length,17);
 for(const e of d.counties){
  const s=require('../'+e.file),p=V.shardGeometrySelection(g,s),f=p.files.flatMap(file=>require('../'+file)),m=V.shardReferenceMatches(s,f),q=R.reconcile(s);
  a.deepEqual(V.validate(s),[]);a.equal(s.electionDate,'2009-12-05');a.equal(s.year,2009);a.deepEqual(q.issues,[]);
  if(e.code==='10020'){a.equal(p.status,'boundary_pending');a.equal(m.size,0);}else{a.equal(p.status,'historical_reference');a.equal(p.date,'2011-01-01');a.equal(p.exactElectionDayBoundary,false);}
  a.equal(V.shardGeometrySelection(g,{...s,electionDate:'2010-11-27'}).status,'boundary_pending');
  for(const u of s.units){
   a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(u.archiveReportingKey);
   const x=m.get(u.id),y=s.penghu2009MagongHuxiReference?.mapRows?.find(r=>r[0]===u.id),z=s.miaoli2009ZhunanReference?.mapRows?.find(r=>r[0]===u.id),rural=s.taoyuan2009RuralReference?.mapRows?.[u.id],extra=s.taoyuan2009RosterReference?.mapRows?.[u.id]??s.taoyuan2009YangmeiReference?.mapRows?.[u.id]??s.changhua2009YuanlinReference?.mapRows?.[u.id]??s.miaoli2009ToufenReference?.mapRows?.[u.id];if(y){a.ok(x);a.equal(x.id,y[1]);a.equal(x.nameOfficial,y[4]);a.equal(u.nameOfficial,y[3]);a.equal(x.townId,u.townCode);a.equal(u.statistics.valid_votes,y[5]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(z){a.ok(x);a.equal(x.id,z[1]);a.equal(x.nameOfficial,z[2]);a.equal(x.townId,u.townCode);a.equal(u.statistics.valid_votes,z[3]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(rural){a.ok(x);a.equal(x.id,rural[0]);a.equal(x.townId,rural[1]);a.equal(x.townOfficial,rural[2]);a.equal(x.nameOfficial,rural[3]);a.equal(u.nameOfficial,rural[3]);a.equal(x.geoOriginalId,'68000'+x.id.slice(5));a.equal(x.originalReportingKey,'10003:'+u.townCode.slice(5)+':'+rural[4]);a.equal(u.originalReportingCode,rural[4]);a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}else if(extra){a.ok(x);a.equal(x.id,extra[0]);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.townId,u.townCode);a.equal(x.originalReportingKey.split(':').at(-1),u.originalReportingCode);}else if(x){a.equal(x.originalReportingKey,u.originalReportingKey);a.equal(x.id,s.historicalReferenceScope.unitCodes[u.id]);a.equal(x.nameOfficial,u.nameOfficial);a.notEqual(x.id,'10013280006')}
   if(e.code==='10016'&&!y&&u.townOfficial==='馬公市'||e.code==='10005'&&!z&&!extra&&['竹南鎮','頭份鎮'].includes(u.townOfficial)||e.code==='10003'&&!extra&&!rural&&['中壢市','楊梅鎮','八德市','觀音鄉','蘆竹鄉'].includes(u.townOfficial))a.ok(!x);
  }
  units+=s.units.length;votes+=s.units.reduce((n,u)=>n+u.votes.length,0);stats+=s.units.length*4;maps+=m.size;checks+=q.checks;
 }
 a.deepEqual([units,votes,stats,maps,checks],[4061,11917,16244,3839,1670]);
});
