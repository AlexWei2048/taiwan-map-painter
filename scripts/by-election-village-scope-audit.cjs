'use strict';
const file="reports/research-handoffs/20261220-taipei-2023-actual-scope-proof.json";
const returnsFile="assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json";
const contestId="by:legislative:2023-01-08:台北市:3";
const taskId='village:'+contestId;
const pollingDate='2023-01-08';
const evidence=[
  [
    "https://web.cec.gov.tw/api/file/2f0c90e8-9e2f-42e6-9023-bdb3ae4438a7.pdf",
    "8627f1f7a0ee0f0bd2ad5434668e5e042624801e8a253c751ead260db72d304a",
    3
  ],
  [
    "https://web.cec.gov.tw/api/file/c0e474d8-bf28-4894-8af3-3cbd56f6773f.pdf",
    "6e8d6aa5177f5d68bb78608a08b9bfade2d0dd2bb0b589bf0304188d1302310f",
    1
  ],
  [
    "https://web.cec.gov.tw/api/file/ef3d577e-7cf5-497f-afa4-d88488c1524b.pdf",
    "14de0b886c8aa208ec1efe87823fca831d748690bb2f5e70889b5b4d032557f9",
    null
  ]
];
const songshan=["三民里","中華里","介壽里","安平里","富泰里","富錦里","新東里","新益里","東光里","東勢里","東昌里","東榮里","松基里","民有里","民福里","精忠里","自強里","莊敬里","鵬程里","龍田里"];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok,msg){if(!ok)throw Error('补选实际范围验收: '+msg)}
function verify(c,d,p){
 check(c?.id===contestId&&c.date===pollingDate&&c.seats===1&&c.electorate==='regional'&&c.nature==='by-election'&&c.office==='legislative','场次键');
 check(p?.schemaVersion===1&&p.contestId===contestId&&p.taskId===taskId&&p.date===pollingDate&&p.recordedField==='actual_scope','分项及证据键');
 check(eq(p.sourceFiles?.map(x=>[x.url,x.sha256,x.page??null]),evidence),'当届原件指纹');
 check(p.scope?.allOf==='中山區'&&p.scope?.partialOf==='松山區'&&p.scope?.flavour==='regional'&&p.scope?.seats===1&&eq(p.scope?.announcedSongshanVillages?.slice().sort(),songshan),'法定范围');
 check(d?.contestId===contestId&&d.date===pollingDate&&d.mapRenderable===false&&d.units?.length===62,'已验票表');
 const stations=new Set(), pairs=new Set();
 const stationList=p.officialAssignmentIndex;
 check(Array.isArray(stationList)&&stationList.length===233,'官方设所清单范围');
 for(const x of stationList){
  check(typeof x.station==='string'&&/^\d{3}$/.test(x.station)&&!stations.has(x.station)&&['中山區','松山區'].includes(x.town)&&typeof x.village==='string'&&/[村里]$/.test(x.village)&&Number.isInteger(x.page)&&x.page>=1,'原设所名册键');
  stations.add(x.station);pairs.add(x.town+'|'+x.village);
 }
 check(eq([...stations].sort(),Array.from({length:233},(_,i)=>String(i+1).padStart(3,'0'))),'不补写所号或遗漏');
 const announced=d.units.filter(r=>r.townNameAsPrinted==='松山區').map(r=>r.villageNameAsPrinted).sort();
 const z=d.units.filter(r=>r.townNameAsPrinted==='中山區');
 check(eq(announced,songshan)&&z.length===42&&pairs.size===62&&eq([...pairs].sort(),d.units.map(r=>r.townNameAsPrinted+'|'+r.villageNameAsPrinted).sort()),'公告范围与原表逐里交叉对账');
 check(c.turnout?.electorate===267965&&d.units.reduce((s,r)=>s+r.turnout.electorate,0)===267965,'上级不变');
 return {file,fields:['actual_scope'],administrativeUnits:62,scope:'election_day_legal_coverage',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(x=>x.id===contestId),row=special.find(x=>x.id===taskId);
 check(row?.verifiedVillageReturns?.units===62,'须先验收原印村里范围');
 row.verifiedActualScope=verify(c,read(returnsFile),read(file));
 return row.verifiedActualScope;
}
module.exports={verify,apply,file,returnsFile,contestId};
