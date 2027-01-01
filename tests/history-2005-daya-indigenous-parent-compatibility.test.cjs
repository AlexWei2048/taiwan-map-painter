'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto');
const R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),C=require('../history-village-core.js');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=(b,a='sha256')=>crypto.createHash(a).update(b).digest('hex');
const proof=read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json');
test('Daya overlays restore precisely all three original regional source pins, with the older township 92 independently preserved',()=>{
 const p=proof.files['plains|10006'];const pins=Object.values(p.towns)[0].matchedSourceFiles;A.equal(pins.length,3);
 for(const pin of pins){
  const live=read(pin.path),raw=R.restoreTaichung2005DayaIndigenousSource(live,pin);A.ok(raw);
  const bytes=Buffer.from(JSON.stringify(raw)+'\n');A.equal(sha(bytes),pin.sha256);A.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin.blob);A.deepEqual(raw.units,live.units);A.deepEqual(raw.candidates,live.candidates);
  A.equal(Object.hasOwn(raw,'daya2004to2005Stable12Reference'),false);if(live.office==='township'){A.ok(live.taichung2005Township92Reference);A.equal(Object.hasOwn(raw,'taichung2005Township92Reference'),false);}
  for(const mut of [x=>x.daya2004to2005Stable12Reference.proofSHA256='bad',x=>x.daya2004to2005Stable12Reference.oldShardSHA256='bad',x=>x.daya2004to2005Stable12Reference.geometryAggregateSHA256='bad',x=>x.daya2004to2005Stable12Reference.exactElectionDayBoundary=true,x=>x.units[0].votes[0][1]++,x=>x.electionDate='2005-12-04',x=>x.daya2004to2005Stable12Reference.unitCodes[Object.keys(x.daya2004to2005Stable12Reference.unitCodes)[0]]='wrong']){const q=structuredClone(live);mut(q);A.equal(R.restoreTaichung2005DayaIndigenousSource(q,pin),null);}
  for(const field of ['path','sha256','blob'])A.equal(R.restoreTaichung2005DayaIndigenousSource(live,{...pin,[field]:'wrong'}),null);
 }
});
test('Taichung County unchanged 408+408 indigenous rows retain existing reconciliation and exact historical maps, and match core catalog',()=>{
 const registry=read('assets/village-geography.json'),prior=read('reports/village-evaluation.json'),recorded=[];
 for(const [b,cells,maps,checks,issues]of [['plains',816,305,44,82],['mountain',1224,308,74,73]]){
  const id='2005-council-'+b+':10006',path='assets/village-elections/2005-council-'+b+'/10006.json',s=read(path),expected=prior.regular.find(x=>x.id===id);
  A.equal(s.units.length,408);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0),cells);A.deepEqual(C.validate(s),[]);
  const r=R.reconcile({...s,file:path});A.equal(r.checks,checks);A.equal(r.issues.length,issues);A.deepEqual(r.issues,expected.parentIssues);A.ok(r.issues.every(x=>x.state==='unknown'));
  const p=C.shardGeometrySelection(registry,s);A.equal(p.exactElectionDayBoundary,false);const features=p.files.flatMap(read);A.equal(C.shardReferenceMatches(s,features).size,maps);
  const errors=[],v=V.evaluate({...s,file:path},{issues:[]},[],errors);A.deepEqual(errors,[]);A.deepEqual([v.date,v.countyCode,v.state,v.checks,v.units,v.cells],['2005-12-03','10006','partial',checks,408,cells]);
  recorded.push({id,year:2005,office:'council',ballot:b,...v});
 }
 const m=V.catalog(read('reports/data-completeness.matrix.json'),{contests:[]},recorded);
 for(const r of recorded){const x=m.regular.find(y=>y.id===r.id);A.ok(x);A.deepEqual([x.year,x.cycle,x.date,x.countyCode,x.ballot,x.state],[2005,2006,'2005-12-03','10006',r.ballot,'partial']);}
});
