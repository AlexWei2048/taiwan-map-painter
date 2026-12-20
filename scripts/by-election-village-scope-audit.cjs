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
const rosterFile="reports/research-handoffs/20261220-taipei-d3-verified-roster.json";
function verifyRoster(d,p){
 check(d?.contestId===contestId&&d.date===pollingDate&&d.mapRenderable===false&&d.units?.length===62,'版别分离');
 check(p?.schemaVersion===1&&p.contestId===contestId&&p.electionDate===pollingDate&&p.recordedField==='election_date_roster'&&p.geometryCertified===false&&p.mapRenderable===false,'仅验当届名录');
 check(p.codebook?.url==='https://www.ris.gov.tw/documents/data/5/1/11109VillageUTF8.txt'&&p.codebook.version==='2022-09'&&p.codebook.sha256==='78a53459ac359e2e1c79e29ea32751b5fd46e8241fa068dcd7f6fd41108e9242','选前户政名录');
 check(p.sources?.actualScope===file&&p.sources?.returns===returnsFile&&p.rows?.length===62,'来源及范围');
 const codes=new Set(), keys=new Set(), lines=new Set(), prefixes={'中山區':'63000040','松山區':'63000010'};
 const key=r=>JSON.stringify([r.townNameAsPrinted,r.villageNameAsPrinted]);
 for(const r of p.rows){
  check(Object.hasOwn(prefixes,r.townNameAsPrinted)&&r.townCode===prefixes[r.townNameAsPrinted]&&/^\d{11}$/.test(r.villageCode)&&r.villageCode.slice(0,8)===r.townCode&&!codes.has(r.villageCode)&&!keys.has(key(r)),'真实代码及唯一性');
  check(Number.isSafeInteger(r.sourceLine)&&r.sourceLine>0&&!lines.has(r.sourceLine),'户政名录定位');
  codes.add(r.villageCode);keys.add(key(r));lines.add(r.sourceLine);
 }
 check(eq([...keys].sort(),d.units.map(key).sort()),'代码与公告/结果逐里同范围');
 return {file:rosterFile,fields:['election_date_roster'],administrativeUnits:keys.size,scope:'election_day_code_roster',mapRenderable:false};
}
const taipei2019File='reports/research-handoffs/20261220-2019-taipei-d2-bracketed-map-join.json';
const taipei2019Id='by:legislative:2019-01-27:台北市:2';
const taipei2019Returns="assets/historical-by-election-returns/2019-taipei-d2-village-results.json";
const taipei2019Date='2019-01-27';
function verifyTaipei2019Roster(c,d,p){
 check(c?.id===taipei2019Id&&c.date===taipei2019Date&&c.electorate==='regional'&&c.nature==='by-election','台北2019场次与票种');
 check(p?.schemaVersion===1&&p.contestId===taipei2019Id&&p.electionDate===taipei2019Date&&p.scopeIsVerified===true&&p.geometryCertified===false&&p.mapRenderable===false&&p.referencePathsOnly===true,'仅验名录，不准着色');
 const stamp=p=>require('node:crypto').createHash('sha256').update(JSON.stringify(p)).digest('hex');
 check(stamp(p.legalScopeEvidence)==='7f119a9716aa815bd0b798127ad9fb1598719e5345304bb22ee7086294709c49'&&stamp(p.codebookBrackets)==='a63bdc9b09463cf8468963b9bf480e9e66c30b418894acf18aec0bc4190c2838', '公报及选日前后户政原件固定指纹');
 check(p.returns?.path===taipei2019Returns&&p.returns.blob==='18417e12d31b4b2c7095d70ad842c0c70986ec7d'&&d?.contestId===c.id&&d.date===c.date&&d.mapRenderable===false&&d.units?.length===63,'已验63里票表');
 const key=r=>JSON.stringify([r.townNameAsPrinted,r.villageNameAsPrinted]);
 const rows=p.candidateJoin;
 check(rows?.length===63&&stamp(rows)==='ccfecd0fc666677612f139bae96c10ee9932490d01c720e242da64281157acb4', '冻结名录与稳定代码关联');
 const prefixes={'大同區':'63000060','士林區':'63000110'},codes=new Set();
 for(const x of rows){
  check(Object.hasOwn(prefixes,x.townNameAsPrinted)&&x.townCode===prefixes[x.townNameAsPrinted]&&/^\d{11}$/.test(x.villageCode)&&x.villageCode.startsWith(x.townCode)&&!codes.has(x.villageCode),'行政区代码唯一');
  codes.add(x.villageCode);
 }
 check(rows.filter(x=>x.townNameAsPrinted==='大同區').length===25&&eq(rows.map(key).sort(),d.units.map(key).sort()),'大同25里及士林公告38里确切匹配');
 return {file:taipei2019File,fields:['election_date_roster'],administrativeUnits:63,scope:'legal_election_roster_with_bracketed_codes',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(x=>x.id===contestId),row=special.find(x=>x.id===taskId);
 check(row?.verifiedVillageReturns?.units===62,'须先验收原印村里范围');
 const returns=read(returnsFile);
 row.verifiedActualScope=verify(c,returns,read(file));
 row.verifiedElectionRoster=verifyRoster(returns,read(rosterFile));
 row.status.roster='recorded';
 return row.verifiedActualScope;
}
function applyTaipei2019(read,by,special){
 const roster19=special.find(r=>r.id==='village:'+taipei2019Id);
 check(roster19?.verifiedVillageReturns?.units===63,'先验台北2019正式票表');
 roster19.verifiedElectionRoster=verifyTaipei2019Roster(by.contests.find(x=>x.id===taipei2019Id),read(taipei2019Returns),read(taipei2019File));
 roster19.status.roster='recorded';
 return roster19.verifiedElectionRoster;
}
module.exports={verify,verifyRoster,verifyTaipei2019Roster,apply,applyTaipei2019,file,returnsFile,contestId};
