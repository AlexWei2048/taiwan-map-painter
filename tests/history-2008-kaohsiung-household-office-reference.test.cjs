'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261226-2008-kaohsiung-household-office-reference/proof.json'),PREV=require('../reports/research-handoffs/20261226-2008-metro-stable-roster-reference/proof.json'),fs=require('node:fs'),crypto=require('node:crypto');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const canonical=office=>office.slice(0,7)+'0'+office.slice(8);
test('2008 Fengshan and Sanmin household-office codes uniquely resolve 164 villages across five independent ballots; retain previous 226-village cohort',()=>{
 let maps=0,positive=0,cells=0,sourceRows=0,parents=0,oldMap=0,newMap=0;
 for(const [cc,q] of Object.entries(P.counties)){
  const old=read(q.geometry.oldPath),f=read(q.geometry.newPath),prior=q.geometry.prior.flatMap(([p,h])=>{A.equal(hash(p),h);return read(p)}),by=new Map(prior.map(f=>[f.id,f]));
  A.equal(q.geometry.oldPath,PREV.counties[cc].geometry.newPath);A.equal(hash(q.geometry.oldPath),q.geometry.oldSHA256);A.equal(hash(q.geometry.newPath),q.geometry.newSHA256);A.deepEqual(f.slice(0,old.length),old);A.equal(f.length,old.length+q.geometry.verifiedNewPaths);A.equal(f.length,q.geometry.verifiedCoordinateSets);A.deepEqual(q.geometry.materialOverlapPairs,[]);A.equal(new Set(f.map(x=>x.geoOriginalId)).size,f.length);oldMap+=old.length;newMap+=q.geometry.verifiedNewPaths;
  for(const [b,p] of Object.entries(q.shards)){
   const s=read('assets/village-elections/2008-'+b+'/'+cc+'.json'),plan=V.shardGeometrySelection(g,s),m=V.shardReferenceMatches(s,f),oldMatches=V.shardReferenceMatches(s,old);
   A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);A.equal(m.size,p.after);A.equal(oldMatches.size,p.before);A.equal(plan.exactElectionDayBoundary,false);A.deepEqual(plan.files,[q.geometry.newPath]);A.equal(plan.date,'2011-01-01');A.equal(p.rows.length,q.geometry.verifiedNewPaths);A.equal(s.units.length,p.sourceUnits);A.equal(p.sourceRaw.length,3);sourceRows+=s.units.length;parents+=p.parentChecks;
   for(const [id,x] of oldMatches){A.deepEqual(m.get(id),x);}
   const seenOld=new Set(),seenNew=new Set();
   for(const r of p.rows){const u=s.units.find(u=>u.id===r.id),x=m.get(u.id),pin=q.mapRows[x.id],source=by.get(x.geoOriginalId);A.deepEqual(u.votes,r.votes);A.deepEqual(u.statistics,r.statistics);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(u.originalReportingKey,r.originalReportingKey);A.equal(x.id,r.geoId);A.equal(x.nameOfficial,r.nameOfficial);A.equal(x.townId,r.townCode);A.equal(pin.rosterName,r.nameOfficial);A.equal(pin.rosterSnapshots,12);A.equal(pin.uniqueAcrossTwoOffices,true);
    A.ok(['1','2'].includes(pin.oldOfficeRosterCode[7]));A.ok(['1','2'].includes(pin.newOfficeRosterCode[7]));A.equal(canonical(pin.oldOfficeRosterCode),x.id);A.equal(canonical(pin.newOfficeRosterCode),x.geoOriginalId);A.ok(!seenOld.has(pin.oldOfficeRosterCode));A.ok(!seenNew.has(pin.newOfficeRosterCode));seenOld.add(pin.oldOfficeRosterCode);seenNew.add(pin.newOfficeRosterCode);
    A.equal(source.nameOfficial,x.nameOfficial);A.equal(source.townId,pin.newTownCode);A.equal(source.d,x.d);A.deepEqual(source.box,x.box);A.deepEqual(source.center,x.center);A.deepEqual(source.labelAnchor,x.labelAnchor);A.ok(!oldMatches.has(r.id));if(u.statistics.valid_votes===0)A.equal(V.result(u,s.candidates).leaders.length,0);positive+=u.statistics.valid_votes>0;cells+=u.votes.length;maps++;
   }
   A.deepEqual(s.units.filter(u=>!m.has(u.id)).map(u=>[u.id,u.nameOfficial,u.townCode,u.unitType]),p.held);
   if(cc==='64000'){const port=s.units.filter(x=>x.nameOfficial==='港北里');for(const u of port)A.ok(!m.has(u.id));}
   if(cc==='10012'&&b==='president-regional'){const u=s.units.find(x=>x.id===p.existingDirectAPIMissing.originalReportingKey);A.equal(u.statistics.valid_votes,1371);A.deepEqual(u.votes.map(x=>x[1]),[733,638]);A.ok(!p.rows.some(x=>x.id===u.id));}
   const r=p.rows[0],bad=structuredClone(s);bad.units.find(u=>u.id===r.id).nameOfficial='not original scope';A.ok(!V.shardReferenceMatches(bad,f).has(r.id));A.ok(R.reconcile(bad).issues.length>0);
  }
 }
 A.deepEqual([maps,cells,positive,sourceRows,parents,oldMap,newMap],[820,5207,618,4491,192,720,164]);A.equal(P.rawSources.roster.length+P.rawSources.archiveDates.length,12);A.equal(P.rawSources.officialOfficeDirectory.offices.length,4);A.equal(P.summary.crossCountyGeometry.bboxPairs,99);A.deepEqual(P.summary.crossCountyGeometry.materialOverlapPairs,[]);A.equal(P.summary.newVoteCells,0);A.equal(P.summary.newStatistics,0);A.equal(P.summary.legalBoundaryIncrement,0);
});
test('2008 Fengshan/Sanmin only two historical county assets have new scoped cache, old cohort graph files preserved',()=>{
 const u=fs.readFileSync('history-villages.js','utf8'),l=fs.readFileSync('history-loader.js','utf8'),e=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);A.equal(e[0],e[1]);A.ok(e[0].includes('-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1'));A.ok(l.includes('-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1'));for(const [cc,q] of Object.entries(P.counties)){A.ok(u.includes(q.geometry.newPath));A.ok(u.includes(q.geometry.oldPath));for(const b of Object.keys(q.shards))A.ok(u.includes('assets/village-elections/2008-'+b+'/'+cc+'.json'));A.equal(hash(q.geometry.oldPath),q.geometry.oldSHA256);}
});
