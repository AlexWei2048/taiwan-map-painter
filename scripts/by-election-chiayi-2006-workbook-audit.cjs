'use strict';
const {createHash}=require('node:crypto');
const file="assets/historical-by-election-returns/2006-chiayi-city-village-results.json", archive="assets/historical-by-election-returns/2006-chiayi-city-legislative.json", evidence="reports/research-handoffs/20261220-2006-chiayi-108-village-workbook-candidate.json";
const id="by:legislative:2006-03-11:嘉义市:all", dat='2006-03-11';
const stats=['electorate','ballots','valid','invalid'], n=x=>Number.isSafeInteger(x)&&x>=0;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hash=a=>createHash('sha256').update(JSON.stringify(a)).digest('hex');
function check(ok,msg){if(!ok)throw Error('嘉义2006村里验收：'+msg)}
function verify(c,d,a){
 check(c?.id===id&&c.date===dat&&c.office==='legislative'&&c.nature==='by-election'&&c.electorate==='regional','固定场次');
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===dat&&d.office===c.office&&d.nature===c.nature&&d.ballot==='regional'&&d.mapRenderable===false&&d.publicationStatus==='official-cec-workbook-village-results'&&d.scope==='official-workbook-village-label-rollup-with-dated-roster','不混淆官方工作簿或历史边界');
 check(hash(d.source)==='c63463b2d390752342e608831c29018c76b5607d6d45317b58cae7f5e0a64503'&&hash(d.workbookGlyph)==='5f45032108c3a5e72d74f946cc6493e1f9896f20b56a03264205ccdaf0978600','官方工作簿与两版户政册指纹及造字证据');
 check(a?.contestId===id&&a.date===dat&&a.source?.sha256===d.source.pdfSha256&&a.rows?.length===189,'固定PDF转录');
 check(eq(d.ballotOrder,a.ballotOrder)&&eq(d.ballotOrder,c.candidates.map(x=>({number:x.number,name:x.name}))), '候选号次');
 check(d.units?.length===108&&hash(d.units)==='e6f89628c0d6e812f3078c99851d1b3fb9d374e0e61ebb16c3c7efb3c42eeded','固定工作簿分组及当届名录');
 const towns={'東區':{code:'10020010',count:53},'西區':{code:'10020020',count:55}},byId=new Map(),seen=new Set(),codes=new Set(),keys=new Set();
 for(const x of a.rows){check(n(x.station)&&!byId.has(x.station),'原档唯一所号');byId.set(x.station,x)}
 for(const u of d.units){
  const t=towns[u.townNameAsPrinted],k=u.townNameAsPrinted+'|'+u.villageNameAsPrinted;
  check(t&&/^\d{11}$/.test(u.villageOfficialCode)&&u.villageOfficialCode.startsWith(t.code)&&!codes.has(u.villageOfficialCode)&&!keys.has(k)&&/^[\p{Script=Han}]+里$/u.test(u.villageNameAsPrinted)&&u.rosterLines?.length===2&&u.rosterLines.every(x=>n(x)&&x>0),'村里、代码及日期名录');
  codes.add(u.villageOfficialCode);keys.add(k);
  check(u.originalRowReferences?.length>0,'不得产生没有原件的村里值');
  const rr=u.originalRowReferences.map(r=>{
   const old=byId.get(r.id),glyph=d.workbookGlyph.records.includes(r.id);
   const asPrinted=glyph?d.workbookGlyph.display:old?.villageLabelAsPrinted+'里';
   check(old&&old.districtAsPrinted===u.townNameAsPrinted&&u.villageNameAsPrinted===asPrinted&&(!glyph||old.villageLabelAsPrinted===d.workbookGlyph.form)&&old.pdfPage===r.pdfPage&&r.workbookRow===r.id+6&&!seen.has(r.id),'固定原表定位及不拆分');
   seen.add(r.id);return old;
  });
  check(u.ballotVotes?.length===2&&u.ballotVotes.every(n)&&Object.keys(u.turnout??{}).length===4&&stats.every(k=>n(u.turnout[k]))&&u.ballotVotes[0]+u.ballotVotes[1]===u.turnout.valid&&u.turnout.valid+u.turnout.invalid===u.turnout.ballots&&u.turnout.ballots<=u.turnout.electorate,'每一村里四项闭合');
  check(eq(u.ballotVotes,['votes1','votes2'].map(k=>rr.reduce((s,o)=>s+o[k],0)))&&stats.every(k=>u.turnout[k]===rr.reduce((s,o)=>s+o[k],0)),'逐行复算到村里');
 }
 check(seen.size===189,'全部工作簿行均有归属，未忽略或重复');
 const match=(rows,parent)=>parent&&stats.every(k=>rows.reduce((s,x)=>s+x.turnout[k],0)===parent.turnout[k])&&parent.candidates.every((c,i)=>rows.reduce((s,x)=>s+x.ballotVotes[i],0)===c.votes);
 check(c.town_results?.length===2&&match(d.units,c),'市级合计');
 for(const [town,t] of Object.entries(towns)){const rows=d.units.filter(u=>u.townNameAsPrinted===town);check(rows.length===t.count&&match(rows,c.town_results.find(x=>x.name===town)),'东、西区正式合计及覆盖')}
 return {file,units:108,voteCells:216,statisticsFields:432,fields:['election_date_roster','original_returns','statistics'],grain:'official_workbook_historical_village_rollup',mapRenderable:false};
}
function apply(read, by, special){
 const c=by.contests.find(x=>x.id===id),r=special.find(x=>x.id==='village:'+id);check(r,'稳定任务键');
 const x=verify(c,read(file),read(archive));
 r.state='partial';r.verifiedVillageReturns={...x,fields:['original_returns','statistics']};
 r.status.votes=r.status.statistics=r.status.roster='recorded';
 r.verifiedElectionRoster={file:evidence,scope:'two_dated_official_codebooks',administrativeUnits:108,fields:['election_date_roster'],mapRenderable:false};
 return x;
}
module.exports={verify,apply,file,archive,id};
