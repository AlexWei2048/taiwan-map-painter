'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const Core=require('../history-core.js');
const src=fs.readFileSync('history-2022.js','utf8'),start=src.indexOf(' function districtExportKey('),end=src.indexOf(' // Export a semantic party assignment',start);
assert.ok(start>=0&&end>start);
const row=(county,electorate,district,town,number,name,votes,elected,level)=>({county,electorate,district,town,number,name,votes,elected,level,gender:'女',party:'甲党',incumbent:false,_share:99});
const a=row('台北市','regional','第1选区','','1','甲',300,true,'district'),b=row('台北市','regional','第1选区','','2','乙',100,false,'district'),c=row('台北市','regional','第2选区','','1','丙',90,true,'district'),d=row('台北市','plains','第1选区','','1','丁',40,true,'district');
const full=[a,b,c,d],local=[{...a,town:'甲区',votes:80,level:'town',_share:80},{...b,town:'甲区',votes:20,level:'town',_share:20},{...a,town:'乙区',votes:220,level:'town',_share:73.33},{...b,town:'乙区',votes:80,level:'town',_share:26.67}];
function run(showAll,legislativeMode=false,rows=local,official=full){
 const state={exportSettings:{winnerTable:true,candidateScope:showAll?'all':'winners'}},db={mayor:[],council:official,legislative:official};
 const body=src.slice(start,end);
 return new Function('state','db','rows','legislativeMode','HistoryCore',`const currentResult={},metric='share',kind=legislativeMode?'legislative':'council',presidentialMode=false,legislativeBallot='regional',county='台北市',exportPanelFilter='';const assemblyMode=()=>false,governorMode=()=>false,presidentialTicketMode=()=>false,historyOverview=()=>false,mayorTownView=()=>false,councilTownView=()=>!legislativeMode,regionalLegislativeTownView=()=>legislativeMode,legislativeTownView=()=>legislativeMode,recordsInView=()=>rows,legislativeResultRows=()=>rows,isOfficialWinner=r=>r.elected,predictionParty=p=>({color:'#123456'}),logoFor=()=>'',allLegislative=()=>false,electorateName=x=>x,displayedCandidateName=r=>r.name,displayedGender=r=>r.gender;\n`+body+';return exportRows()')(state,db,rows,legislativeMode,Core);
}
test('Elected-only town-map export lists a real district winner once with the official full-district vote share',()=>{
 for(const legislative of [false,true]){
  const out=run(false,legislative);
  assert.equal(out.length,1);assert.equal(out[0].name,'甲');assert.equal(out[0].votes,'300');assert.equal(out[0].share,'75.00%');
  assert.equal(out[0].district,'台北市 · 第1选区');assert.equal(out[0].voteBasis,'district');
 }
});
test('All-candidate town export preserves each township tally; unavailable district totals are not invented',()=>{
 const out=run(true);assert.equal(out.length,4);assert.ok(out.some(r=>r.votes==='80'&&r.share==='80.00%'&&r.district.includes('甲区')));
 assert.deepEqual(run(false,false,local,[c,d]),[]);
});

test('Legislative and council exports keep separate town and constituency groups before vote ordering',()=>{
 const items=[{...a,town:'乙区',votes:80,level:'town'}, {...c,town:'甲区',district:'第10选区',votes:999,level:'town'}, {...b,town:'乙区',votes:100,level:'town'}, {...a,town:'甲区',district:'第2选区',votes:10,level:'town'}, {...b,town:'甲区',district:'第2选区',votes:20,level:'town'}];
 for(const legislative of [false,true]){
  const out=run(true,legislative,items);
  const groups=out.map(r=>[r.district,r.votes]);
  assert.equal(groups.length,5);
  for(let i=1;i<groups.length;i++)if(groups[i][0]===groups[i-1][0])assert.ok(Number(groups[i-1][1])>=Number(groups[i][1]));
  const ten=groups.findIndex(x=>x[0].includes('第10选区')),two=groups.findIndex(x=>x[0].includes('第2选区'));assert.ok(two>=0&&ten>two);
  assert.ok(out.every(r=>r.voteBasis===''));
 }
});

test('Equivalent numeric district names match without crossing county or electorate',()=>{
 const rows=local.map(r=>({...r,district:'第一选举区'}));
 const out=run(false,false,rows,full);
 assert.equal(out.length,1);assert.equal(out[0].votes,'300');assert.equal(out[0].share,'75.00%');
 assert.deepEqual(run(false,false,rows,[{...a,county:'高雄市'},d]),[]);
});
