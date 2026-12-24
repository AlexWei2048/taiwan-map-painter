const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),p=require('../assets/village-history/partial-10021.json'),e=require('../reports/research-handoffs/20261224-annan-split-correction/proof.json');
test('An-Nan official village origins override disjoint wrong reverse union; all prior rows retained',()=>{
 A.deepEqual(e.authority.map(x=>[x.name,x.parent]),[['國安里','海佃里'],['安富里','溪東里'],['大安里','理想里']]);A.equal(e.exactElectionDayBoundary,false);
 const sha=crypto.createHash('sha256').update(fs.readFileSync('reports/research-handoffs/20261224-annan-split-correction/proof.json')).digest('hex');A.equal(p.sources['reports/research-handoffs/20261224-annan-split-correction/proof.json'],sha);
 let cases=0,n=0,verified=0;
 for(const [k,[date,count,rows]] of Object.entries(p.cases)){
  const s=require('../assets/village-elections/'+k.slice(0,-6)+'/10021.json'),before=JSON.stringify(s),m=C.supplementalMatches(s,p);A.equal(m.single.size,rows.length);A.equal(m.combined.size,0);A.equal(C.supplementalPlan(s).exactElectionDayBoundary,false);
  for(const v of e.changedLinks.filter(v=>v.case===k)){const u=s.units.find(u=>u.id===v.unitId),row=rows.find(r=>r[0]===v.unitId),g=p.geos[row[2]];A.equal(row[2],v.after);
   A.deepEqual(g[2],u.nameOfficial==='海佃里'?['10021060:IOT-1002106041','10021060:IOT-1002106049']:['10021060:IOT-1002106046','10021060:IOT-1002106050']);
   A.equal((g[3].match(/M/g)||[]).length,1);A.equal(m.single.get(u.id).d,g[3]);verified++;
  }
  A.equal(JSON.stringify(s),before);cases++;n+=rows.length;
 } A.deepEqual([cases,n,verified],[14,682,18]);
});
