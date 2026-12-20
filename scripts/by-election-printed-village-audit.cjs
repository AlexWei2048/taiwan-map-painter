'use strict';
// Official printed village tabulation, not polling-station aggregation or boundary proof.
const file='assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json';
const contestId='by:legislative:2023-01-08:台北市:3';
const official=['吳怡農','王鴻薇','蕭赫麟'];
const formal=['吴怡农','王鸿薇','萧赫麟'];
const fields=['electorate','ballots','valid','invalid'];
const counts={'中山區':42,'松山區':20};
const fingerprint='e468f7f015d4d1f9d0e96d163683709df4d6b91ad62a59c170e3e931527b8686';
const check=(ok,msg)=>{if(!ok)throw Error('2023台北3补选村里验收: '+msg)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const nn=n=>Number.isSafeInteger(n)&&n>=0;
function verify(c,d){
 check(c?.id===contestId&&c.office==='legislative'&&c.electorate==='regional'&&c.nature==='by-election','正式场次');
 check(d?.schemaVersion===1&&d.contestId===c.id&&d.date===c.date&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.publicationStatus==='official-printed-village-download-only'&&d.mapRenderable===false&&d.precinctVotes===null,'当届原表层级');
 check(d.source?.replayedBinarySha256===fingerprint&&d.source?.pinnedResearchSha256===fingerprint,'原件指纹');
 check(eq(d.ballotOrder?.map(x=>[x.number,x.name]),official.map((n,i)=>[i+1,n]))&&eq(c.candidates.map(x=>[x.number,x.name]),formal.map((n,i)=>[i+1,n])),'候选次序');
 check(Array.isArray(d.units)&&d.units.length===62,'里别行数');
 const seen=new Set();
 for(const r of d.units){
  const key=JSON.stringify([r.townNameAsPrinted,r.villageNameAsPrinted]);
  check(Object.hasOwn(counts,r.townNameAsPrinted)&&typeof r.villageNameAsPrinted==='string'&&r.villageNameAsPrinted.trim().endsWith('里')&&!seen.has(key),'里别原表主键');
  seen.add(key);
  check(r.station===undefined&&r.villageOfficialCode===undefined&&Number.isInteger(r.pdfPage)&&r.pdfPage>=1&&r.pdfPage<=3&&Number.isInteger(r.sourceTextLine)&&r.sourceTextLine>0,'只认原表里的统计行');
  const t=r.turnout;
  check(Array.isArray(r.ballotVotes)&&r.ballotVotes.length===3&&r.ballotVotes.every(nn)&&Object.keys(t).length===4&&fields.every(k=>nn(t[k])),'票格与四项统计');
  check(r.ballotVotes.reduce((a,b)=>a+b)===t.valid&&t.valid+t.invalid===t.ballots&&t.ballots<=t.electorate,'逐行闭合');
 }
 function compare(rows,parent){
  check(eq([0,1,2].map(i=>rows.reduce((n,r)=>n+r.ballotVotes[i],0)),parent.candidates.map(v=>v.votes)),'上级候选票闭合');
  check(fields.every(k=>rows.reduce((n,r)=>n+r.turnout[k],0)===parent.turnout[k]),'上级统计闭合');
 }
 check(c.town_results?.length===2,'正式行政区小计');
 for(const [town,n] of Object.entries(counts)){
  const rows=d.units.filter(x=>x.townNameAsPrinted===town), parent=c.town_results.find(x=>x.name===town);
  check(rows.length===n&&parent,'正式行政区覆盖');
  compare(rows,parent);
 }
 compare(d.units,c);
 return {file,units:62,voteCells:186,statisticsFields:248,fields:['original_returns','statistics'],grain:'official_printed_village',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(c=>c.id===contestId), row=special.find(r=>r.id==='village:'+contestId);
 check(row,'现有稳定任务键');
 const result=verify(c,read(file));
 Object.assign(row,{state:'partial',verifiedVillageReturns:result});
 row.status.votes=row.status.statistics='recorded';
 return result;
}
module.exports={verify,apply,contestId,file};
