const A=require('node:assert/strict'),test=require('node:test');
const L=require('../history-legislative.js'),m=require('../assets/map-legislative.json');
const sh=y=>({year:y,rows:[...Array.from({length:6},(_,i)=>({electorate:'regional',level:'district',county:'桃园市',district:'桃园市第'+(i+1)+'选区'})),{electorate:'regional',level:'district',county:'苗栗县',district:'苗栗县第1选区'}]});
test('2020 Taoyuan split districts show election-year legal village labels without claiming exact historical geometry',()=>{
 const out=L.periodSingleMemberGeometry(sh(2020),m,null);
 const by=(n)=>out.find(x=>x.county==='桃园市'&&x.number===n);
 const source=n=>m.legislative.find(x=>x.county==='桃园市'&&x.number===n);
 A.equal(out.length,7);
 for(const [n,count,removed] of [[1,13,['桧乐里','宝民里']],[3,73,['青溪里','兴华里','兴福里']],[4,66,['经国里']]]){
  A.match(by(n).scope,new RegExp(count+'里'));
  for(const s of removed)A.ok(!by(n).scope.includes(s),s);
  A.match(by(n).historicalBoundaryNote,/示意.*法定界线/);
  A.equal(by(n).d,source(n).d);
  A.equal(by(n).scopeEvidence.documentNumber,'1083150480');
 }
 A.match(by(1).scope,/青溪里/);
 for(const n of [2,5,6])A.equal(by(n).scope,source(n).scope);
 const later=L.periodSingleMemberGeometry(sh(2024),m,null);
 A.ok(later.find(x=>x.county==='桃园市'&&x.number===3).scope.includes('青溪里'));
 A.equal(out.find(x=>x.county==='苗栗县').scope,later.find(x=>x.county==='苗栗县').scope);
});

test('dated geometry applies only to 2020 Taoyuan and never claims election-day precision',async()=>{
 const ref=require('../assets/history-legislative-2020-taoyuan-reference.json');
 const fetcher=async path=>({ok:true,json:async()=>path.includes('taoyuan-reference')?ref:m});
 const dated=await L.loadMap(fetcher,2020);
 const out=L.periodSingleMemberGeometry(sh(2020),dated,null);
 const six=out.filter(x=>x.county==='桃园市').sort((a,b)=>a.number-b.number);
 A.deepEqual(six.map(x=>x.d),ref.districts.map(x=>x.d));
 A.deepEqual(six.map(x=>x.geometryReferenceSourceCount),[84,106,73,66,77,98]);
 A.ok(six.every(x=>x.geometryQuality==='historical-reference'&&/2019年11月.*不作投票日精确法定界线/.test(x.historicalBoundaryNote)));
 A.equal(out.find(x=>x.county==='苗栗县').d,m.legislative.find(x=>x.county==='苗栗县'&&x.number===1).d);
 const later=L.periodSingleMemberGeometry(sh(2024),dated,null);
 A.deepEqual(later.filter(x=>x.county==='桃园市').map(x=>x.d),m.legislative.filter(x=>x.county==='桃园市').map(x=>x.d));
 A.equal((await L.loadMap(fetcher,2024)).taoyuan2020,undefined);
});
