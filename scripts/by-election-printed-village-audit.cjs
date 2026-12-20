'use strict';
const legacySpec={
 file:'assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json',
 official:['吳怡農','王鴻薇','蕭赫麟'],formal:['吴怡农','王鸿薇','萧赫麟'],
 counts:{'中山區':42,'松山區':20},sourceUrl:'https://web.cec.gov.tw/api/file/18f5a2a2-8cda-4785-8606-699b4f9bf117.pdf',fingerprint:'e468f7f015d4d1f9d0e96d163683709df4d6b91ad62a59c170e3e931527b8686',minPage:1,maxPage:3
};
const contestId='by:legislative:2023-01-08:台北市:3',file=legacySpec.file;
const additionalSpecs={
  "by:legislative:2013-01-26:台中市:2": {
    "file": "assets/historical-by-election-returns/2013-taichung-d2-village-results.json",
    "official": [
      "顏寬恒",
      "余思家",
      "陳世凱"
    ],
    "formal": [
      "顏寬恒",
      "余思家",
      "陳世凱"
    ],
    "counts": {
      "沙鹿區": 21,
      "龍井區": 16,
      "大肚區": 17,
      "烏日區": 16,
      "霧峰區": 20,
      "大里區": 2
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/260ffc89-32c0-4d45-b905-f2bfcddcfbd2.pdf",
    "fingerprint": "f4ce203254ae7f35a4e27a3d6e30debf5cf96771b6b374384f94a2f475fdd393",
    "minPage": 1,
    "maxPage": 10
  },
  "by:legislative:2010-02-27:嘉義县:2": {
    "file": "assets/historical-by-election-returns/2010-chiayi-d2-village-results.json",
    "official": [
      "陳明文",
      "林德瑞"
    ],
    "formal": [
      "陳明文",
      "林德瑞"
    ],
    "counts": {
      "溪口鄉": 14,
      "大林鎮": 21,
      "梅山鄉": 18,
      "新港鄉": 23,
      "民雄鄉": 28,
      "竹崎鄉": 24,
      "中埔鄉": 22,
      "番路鄉": 11,
      "阿里山鄉": 12,
      "大埔鄉": 5
    },
    "sourceUrl": "https://web.cec.gov.tw/api/file/f226f535-3dff-42c7-a035-41303e38c7aa.pdf",
    "fingerprint": "164911d4a103555b6463dd407fe76334499b08bb966f1ecd05a363ce7ff2474f",
    "minPage": 1,
    "maxPage": 11
  }
};
const fieldKeys=['electorate','ballots','valid','invalid'],acceptedFields=['original_returns','statistics'];
const check=(ok,msg)=>{if(!ok)throw Error('补选村里验收: '+msg)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), nn=n=>Number.isSafeInteger(n)&&n>=0;
function verify(c,d){
 const id=c?.id, legacy=id===contestId, s=legacy?legacySpec:additionalSpecs[id];
 check(s&&c.office==='legislative'&&c.nature==='by-election'&&c.electorate==='regional','正式场次');
 const num=s.official.length, count=Object.values(s.counts).reduce((a,b)=>a+b,0);
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===c.date&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.mapRenderable===false,'当届原表层级');
 check(d.source?.url===s.sourceUrl&&(legacy?d.source.replayedBinarySha256===s.fingerprint&&d.source.pinnedResearchSha256===s.fingerprint:d.source.sha256===s.fingerprint),'原件指纹');
 check(legacy?d.publicationStatus==='official-printed-village-download-only'&&d.precinctVotes===null:d.publicationStatus==='official-form8-village-results'&&d.scope==='official-form8-village-reporting-unit-sum','统计口径');
 check(eq(d.ballotOrder?.map(x=>[x.number,x.name]),s.official.map((n,i)=>[i+1,n]))&&eq(c.candidates.map(x=>[x.number,x.name]),s.formal.map((n,i)=>[i+1,n])),'候选次序');
 check(Array.isArray(d.units)&&d.units.length===count,'村里行数');
 const seen=new Set();
 for(const r of d.units){
  const key=JSON.stringify([r.townNameAsPrinted,r.villageNameAsPrinted]), pages=legacy?[r.pdfPage]:r.pdfPages;
  check(Object.hasOwn(s.counts,r.townNameAsPrinted)&&typeof r.villageNameAsPrinted==='string'&&/[村里]$/.test(r.villageNameAsPrinted.trim())&&!/[、／□]/.test(r.villageNameAsPrinted)&&!seen.has(key),'村里原表主键');
  seen.add(key);
  check(r.station===undefined&&r.villageOfficialCode===undefined&&Array.isArray(pages)&&pages.length&&pages.every(p=>Number.isInteger(p)&&p>=s.minPage&&p<=s.maxPage)&&(!legacy||(Number.isInteger(r.sourceTextLine)&&r.sourceTextLine>0)),'原表页及独立村里口径');
  const t=r.turnout;
  check(Array.isArray(r.ballotVotes)&&r.ballotVotes.length===num&&r.ballotVotes.every(nn)&&t&&Object.keys(t).length===4&&fieldKeys.every(k=>nn(t[k])),'票格与四项统计');
  check(r.ballotVotes.reduce((a,b)=>a+b)===t.valid&&t.valid+t.invalid===t.ballots&&t.ballots<=t.electorate,'逐行闭合');
 }
 function compare(rows,parent){
  check(eq(Array.from({length:num},(_,i)=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)),parent.candidates.map(v=>v.votes)),'上级候选票闭合');
  check(fieldKeys.every(k=>rows.reduce((n,r)=>n+r.turnout[k],0)===parent.turnout[k]),'上级统计闭合');
 }
 check(c.town_results?.length===Object.keys(s.counts).length,'正式行政区小计');
 for(const [town,n] of Object.entries(s.counts)){
  const rows=d.units.filter(x=>x.townNameAsPrinted===town), parent=c.town_results.find(x=>x.name===town);
  check(rows.length===n&&parent,'正式行政区覆盖');compare(rows,parent);
 }
 if(id==='by:legislative:2013-01-26:台中市:2')check(eq(d.units.filter(x=>x.townNameAsPrinted==='大里區').map(x=>x.villageNameAsPrinted).sort(),['東湖里','西湖里'].sort()),'大里两里正式范围');
 compare(d.units,c);
 return {file:s.file,units:count,voteCells:count*num,statisticsFields:count*4,fields:acceptedFields.slice(),grain:legacy?'official_printed_village':'official_form8_village_scope',mapRenderable:false};
}
function applyOne(read,by,special,id,path){
 const c=by.contests.find(c=>c.id===id), row=special.find(r=>r.id==='village:'+id);
 check(c&&row,'现有稳定任务键');
 const result=verify(c,read(path));
 Object.assign(row,{state:'partial',verifiedVillageReturns:result});
 row.status.votes=row.status.statistics='recorded';
 return result;
}
function apply(read,by,special){return applyOne(read,by,special,contestId,file)}
function applyAll(read,by,special){return [apply(read,by,special),...Object.entries(additionalSpecs).map(([id,s])=>applyOne(read,by,special,id,s.file))]}
module.exports={verify,apply,applyAll,contestId,file,additionalSpecs};
