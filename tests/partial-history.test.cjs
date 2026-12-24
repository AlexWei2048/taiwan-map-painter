const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json');
const old=require('../assets/reverse-split-references.json');
const read=f=>require('../'+f);
test('Partial overlays preserve every prior An-Nan group, exact source grain and historical uncertainty',()=>{
 let n=0,links=0,groups=0,prior=0;
 const seen=new Set();
 for(const code of ['10020','10019','10017','10018','10003','10021','09020']){
  const pack=read('assets/village-history/partial-'+code+'.json');
  for(const [file,sha] of Object.entries(pack.sources)){
   if(file.startsWith('https://')){A.equal(sha,'905f82136350864978c17edde3eb495aa96eefc748d236e8be93e3ac4f794d64');continue}
   A.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',file))).digest('hex'),sha,file);
  }
  for(const [k,[date,count,rows]] of Object.entries(pack.cases)){
   const s=read('assets/village-elections/'+k.slice(0,-6)+'/'+code+'.json'),before=JSON.stringify(s);
   A.equal(C.shardGeometrySelection(reg,s).status,'boundary_pending',k);
   A.equal(C.supplementalPlan(s).exactElectionDayBoundary,false);
   const {single,combined}=C.supplementalMatches(s,pack);
   A.equal(single.size+combined.size,rows.length);A.equal(s.electionDate,date);A.equal(s.units.length,count);
   A.ok(R.reconcile(s).checks>0);A.deepEqual(C.validate(s),[]);
   for(const f of [...single.values(),...combined.values()])A.ok(f.reconstructed&&f.boundaryApproximate);
   for(const [id] of old.cases[k]?.links||[]){A.ok(single.has(id));prior++}
   if(code==='10021')A.equal(single.size,s.units.filter(u=>u.townOfficial==='安南區').length);
   if(s.year===2008){
    A.equal(single.size,0);A.equal(combined.size,2);
    A.deepEqual([...combined.values()].map(f=>f.memberIds.length).sort(),[52,54]);
    A.ok([...combined.values()].every(f=>f.reportingLevel==='town'));
   }
   A.equal(JSON.stringify(s),before);A.ok(!seen.has(k));seen.add(k);links+=rows.length;n++;groups+=combined.size;
  }
 }
 A.deepEqual([n,links,prior,groups],[50,3779,20,4]);
});
test('Wrong date, village, duplicate member, or positive Chiayi placeholder fails closed',()=>{
 const p=read('assets/village-history/partial-10020.json');
 const k='2008-legislative-plains-10020';
 for(const change of [(s)=>s.electionDate='2008-01-13',s=>s.units[0].votes[0][1]=1,
  (s,q)=>q.cases[k][2][0][0]=q.cases[k][2][1][0],(s,q)=>q.geos['10020010-aggregate'][1]='错误']){
  const s=structuredClone(read('assets/village-elections/2008-legislative-plains/10020.json')),q=structuredClone(p);change(s,q);
  A.throws(()=>C.supplementalMatches(s,q));
 }
});
