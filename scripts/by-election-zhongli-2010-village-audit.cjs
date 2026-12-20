'use strict';
const file='assets/historical-by-election-returns/2010-taoyuan-d3-village-results.json';
const rosterFile='reports/research-handoffs/20261220-2010-zhongli-d3-official-roster-join.json';
const archiveFile='reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json';
const id='by:legislative:2010-02-27:桃園县:3',date='2010-02-27';
const stats=['electorate','ballots','valid','invalid'], sf=['registered','cast','valid','invalid'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b), n=x=>Number.isSafeInteger(x)&&x>=0;
const check=(ok,msg)=>{if(!ok)throw Error('中壢2010村里验收：'+msg)};
function verify(c,d,p,a){
 check(c?.id===id&&c.date===date&&c.office==='legislative'&&c.nature==='by-election'&&c.electorate==='regional','场次');
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===date&&d.ballot==='regional'&&d.nature===c.nature&&d.office===c.office&&d.publicationStatus==='official-form8-village-results'&&d.mapRenderable===false,'票表并非地图');
 check(d.source?.url==='https://web.cec.gov.tw/api/file/1006c651-b331-4e8a-962b-4b4e8f4d7b65.pdf'&&d.source.sha256==='dc90c3c3b15bc062b7648b677b8a0ea0edf38b04d36fb58900960a62e7b5240b'&&d.source.exactOfficialForm8Rows===158,'独立表8定位');
 check(eq(d.ballotOrder,c.candidates.map(x=>({number:x.number,name:x.name})))&&d.ballotOrder.length===4,'候选号次');
 check(a?.researchPR===314&&a.researchHead==='b36a3e6d47f6bb49211faf6bb27e397c24fd85aa'&&a.scope?.contest_id===id,'固定原档及公告');
 check(p?.contestId===id&&p.electionDate===date&&p.geometryCertified===false&&p.mapRenderable===false&&p.sourceTownCode==='10003020'&&p.legalScope?.originalNotice.notice==='0983100401'&&p.legalScope?.supplement.notice==='0990000003'&&p.legalScope?.supplement.administrative_effective_date==='2010-01-01'&&p.legalScope?.supplement.changes_electoral_extent===false,'法定代码表与补充公告');
 check(eq(p.codebooks?.map(x=>[x.version,x.sha256]),[['200912','492facf39fae0e4f9ce4705b59ef6a96d3926a21babe99ab5c2f3e5233f4bb88'],['201003','949d7b91de0c96846348b3dd2739723f84d33cf95970c6ab06651e7f3b032dd5']]),'两版户政原件指纹');
 const legal=c.legal_scope_evidence, included=p.included.map(x=>x.name), legalNames=[...a.scope.included_before_split,...Object.values(a.scope.new_villages_by_parent)];
 check(legal?.partialCity==='中壢市'&&legal.originalNoticeNumber==='0983100401'&&legal.supplementNoticeNumber==='0990000003'&&legal.whole?.length===0&&legalNames.length===73&&included.length===73&&p.outside.length===12&&eq(included.slice().sort(),legalNames.sort())&&eq(included.slice().sort(),legal.partialVillages.slice().sort()),'仅法定的73里，不含区外12里');
 const codes=new Map(), codeSet=new Set();for(const x of [...p.included,...p.outside]){
  check(/^10003020[0-9]{3}$/.test(x.code)&&!codes.has(x.name)&&!codeSet.has(x.code),'不是当届唯一里代码');codes.set(x.name,x.code);codeSet.add(x.code);
 }
 const fromArchive=a.stations.filter(x=>x.contest_id===id), station=new Map(fromArchive.map(x=>[x.station,x])), seen=new Set(), villages=new Set();
 check(fromArchive.length===158&&station.size===158&&d.units?.length===73,'固定原始资料覆盖');
 for(const u of d.units){
  const name=u.villageNameAsPrinted;
  check(u.townNameAsPrinted==='中壢市'&&included.includes(name)&&u.historicalVillageCode===codes.get(name)&&!villages.has(name),'村里及代码');
  villages.add(name);
  check(u.originalRowReferences?.length>0,'拒绝无原始证据的记录');
  const rows=u.originalRowReferences.map(r=>{const x=station.get(r.id);check(x&&x.town===u.townNameAsPrinted&&x.village===name&&r.pdfPage===x.pdf_page&&!seen.has(r.id),'逐所唯一归属与原表页');seen.add(r.id);return x});
  check(u.ballotVotes?.length===4&&u.ballotVotes.every(n)&&Object.keys(u.turnout??{}).length===4&&stats.every(k=>n(u.turnout[k])),'标准票格和四项统计');
  check(eq(u.ballotVotes,[1,2,3,4].map(k=>rows.reduce((s,x)=>s+x['vote_'+k],0)))&&stats.every((k,i)=>u.turnout[k]===rows.reduce((s,x)=>s+x[sf[i]],0)),'按当届原始范围复算');
  check(u.ballotVotes.reduce((s,v)=>s+v,0)===u.turnout.valid&&u.turnout.valid+u.turnout.invalid===u.turnout.ballots&&u.turnout.ballots<=u.turnout.electorate,'村里统计闭合');
 }
 const match=x=>x&&eq(x.candidates.map(z=>z.votes),[0,1,2,3].map(k=>d.units.reduce((s,u)=>s+u.ballotVotes[k],0)))&&stats.every(k=>x.turnout[k]===d.units.reduce((s,u)=>s+u.turnout[k],0));
 check(seen.size===158&&villages.size===73&&match(c)&&c.town_results?.length===1&&c.town_results[0].name==='中壢市'&&match(c.town_results[0]),'158所、73里与两个上级保持闭合');
 return {file,units:73,voteCells:292,statisticsFields:292,fields:['original_returns','statistics'],grain:'official_form8_village_rollup',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(x=>x.id===id),q=special.find(r=>r.id==='village:'+id);check(q?.status,'稳定字段键');
 q.verifiedVillageReturns=verify(c,read(file),read(rosterFile),read(archiveFile));
 q.verifiedElectionRoster={file:rosterFile,fields:['election_date_roster'],administrativeUnits:73,scope:'two_dated_official_codebooks',mapRenderable:false};
 q.verifiedActualScope={file:rosterFile,fields:['actual_scope'],administrativeUnits:73,scope:'election_day_legal_coverage',mapRenderable:false};
 q.state='partial';q.status.votes=q.status.statistics=q.status.roster='recorded';
}
module.exports={verify,apply,file,rosterFile,archiveFile,id};
