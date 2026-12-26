'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),P=require('../reports/research-handoffs/20261226-sanhe-tv63/pins.json');
const read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('63 exact 2024 candidate-vote source confirmations preserve combined units and independent source status',()=>{
 A.equal(hash('reports/research-handoffs/20261226-sanhe-tv63/tv.tar.gz'),'0b399e026f6b623850381bd640972de50de6ac5d80a0fff1ab42f29ec0d4beac');
 let n=0,m=0,combined=0;A.equal(Object.keys(P).length,63);
 for(const[k,p]of Object.entries(P)){
  const[b,c]=k.split('-');A.notEqual(c,'10016');
  const s=read('assets/village-elections/2024-legislative-'+b+'/'+c+'.json');
  A.deepEqual(C.validate(s),[]);A.equal(s.units.length,p.units);
  A.equal(s.units.filter(u=>u.unitType==='combined').length,p.combined);
  A.deepEqual(s.verification.taiwanvotes,{status:'record',url:p.url,sha256:p.sha256,matchingCells:p.matchingCells});
  A.equal(s.verification.nccu.status,'unchecked');A.equal(s.verification.cec.status,'record');
  n+=s.units.length;m+=s.units.reduce((a,u)=>a+u.votes.length,0);combined+=p.combined;
 }
 A.deepEqual([n,m,combined],[23076,178946,242]);
});
test('2024 Sanhe five distinct ballots preserve exact old votes and overlay-only source geometry',()=>{
 const path='reports/research-handoffs/20261222-majia-sanhe-map/sanhe-20230317-reference.geojson';
 A.equal(hash(path),'2e7c9d11463fe98c99dd64007617ae022248ba691af87f692972b53e7c0791a9');
 const f=JSON.parse(fs.readFileSync(path,'utf8')).features[0],ring=f.geometry.coordinates[0];
 A.equal(f.properties.villageCode,'100132800006');A.equal(f.properties.exactElectionDayBoundary,false);A.equal(f.properties.overlayOnly,true);
 A.equal(ring.length,36);A.deepEqual(ring[0],ring[35]);A.equal(new Set(ring.slice(0,35).map(x=>x.join(','))).size,35);
 for(const[office,b,n]of [['president','regional',957],['legislative','regional',26],['legislative','party',1052],['legislative','plains',9],['legislative','mountain',900]]){
  const s=read('assets/village-elections/2024-'+office+'-'+b+'/10013.json'),u=s.units.find(u=>u.id==='10:013:01:280:0006'),r=C.result(u,s.candidates);
  A.equal(s.electionDate,'2024-01-13');A.equal(u.sourceCode,'100132800006');A.equal(u.nameOfficial,'三和村');A.equal(u.boundaryStatus,'missing');A.equal(u.verification,'source_and_parent_reconciled');A.equal(r.leaders.length,1);A.equal(r.leaders[0].votes,n);
 }
});
