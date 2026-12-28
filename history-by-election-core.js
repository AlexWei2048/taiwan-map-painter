'use strict';
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryByElectionCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
 // Public collection begins on Taiwan's 1987-07-15 martial-law lifting date.
 const scopeStart='1987-07-15';
 const inScope=c=>typeof c?.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(c.date)&&c.date>=scopeStart;
 function activeManifest(manifest){
  return {...manifest,contests:manifest.contests.filter(inScope)};
 }
 const offices=["legislative","mayor","council","township"];
 const isCount=v=>Number.isSafeInteger(v)&&v>=0;
 const year=c=>Number(c.date.slice(0,4));
 const compareId=(a,b)=>a===b?0:a<b?-1:1;
 const order=(a,b)=>compareId(b.date,a.date)||compareId(a.id,b.id);
 // Allow one documented national archive catalog entry, not arbitrary non-CEC URLs.
 const isXindianArchive=(c,url)=>c.id==="by:township:1993-03-13:台北县:新店市"&&c.catalogSourceType==="supplemental-official-return"&&c.status==="catalog-only"&&url==="https://aa.archives.gov.tw/ELK/AllOwnFileResult?DisplayNumber=20&PageNow=1&fullpath=A315810000M%2F0082%2FV2-02-07-00%2F17";
 // The council's term history verifies the 2000 Linxi winner, not a vote table.
 const isLinxiCouncilRecord=(c,url)=>c.id==="by:township:2000-03-18:彰化县:線西鄉"&&c.catalogSourceType==="supplemental-official-return"&&c.status==="catalog-only"&&url==="https://www.chcc.gov.tw/content/index.aspx?Parser=1%2C4%2C28";
 const verifiedJinchengGazette=(c,url)=>c.id==="by:township:1992-03-28:金门县:金城鎮"&&c.catalogSourceType==="supplemental-official-return"&&c.status==="catalog-only"&&c.office==="township"&&c.date==="1992-03-28"&&c.term===5&&url==="https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=116";
 const retrospectiveWinnerProofs=Object.freeze({"by:council:1995-09-23:台东县:13":{"proof":{"method":"county-history-result-official-chronology-replayed","pollingDate":"1995-09-23","term":13,"districtNumber":13,"officialWinnerNoticeLocated":false,"officialWinnerNoticeDate":null,"resultSource":"https://tm.ncl.edu.tw/article?u=017_039_0000410931","resultTextSHA256":"19a07ecbd8f2bc6b674ffde77836aa76e9607e55c3cbec943962df4b73993996","inductionSource":"https://tm.ncl.edu.tw/article?u=017_039_0000410952","inductionTextSHA256":"7d7459dc1728a764c90c089395903fe33705a3b927db9e757ce70a85b7e5183e","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":8,"evidenceReport":"reports/research-handoffs/20261226-taitung-lugu-retrospective-winner-replay.json"},"name":"林忠平","gender":null,"expectedCandidates":null,"source":"https://tm.ncl.edu.tw/article?u=017_039_0000410931","winnerSourcePrior":"https://tm.ncl.edu.tw/article?u=017_039_0000410952","priorEvidenceReport":"sources/history-expansion/research/1995-taitung-d13-by-election-winner/evidence.json","county":"台东县","office":"council","district":"第13选区"},"by:council:1999-06-26:台东县:2":{"proof":{"method":"county-history-result-official-chronology-replayed","pollingDate":"1999-06-26","term":14,"districtNumber":2,"officialWinnerNoticeLocated":false,"officialWinnerNoticeDate":null,"resultSource":"https://tm.ncl.edu.tw/article?u=017_042_0000426499","resultTextSHA256":"e55270f599a256dd3c231e0740eb1c948c2ab7c7575529d1abb9ea4edd1ca6c6","inductionSource":null,"inductionTextSHA256":null,"chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":11,"evidenceReport":"reports/research-handoffs/20261226-taitung-lugu-retrospective-winner-replay.json"},"name":"張清忠","gender":null,"expectedCandidates":null,"source":"https://tm.ncl.edu.tw/article?u=017_042_0000426499","winnerSourcePrior":"https://tm.ncl.edu.tw/article?u=017_042_0000426499","priorEvidenceReport":"sources/history-expansion/research/1999-taitung-d2-440/chronicle-replay.json","county":"台东县","office":"council","district":"第2选区"},"by:township:1992-10-03:南投县:鹿谷鄉":{"proof":{"method":"county-yearbook-result-original-member-replayed","pollingDate":"1992-10-03","term":11,"districtNumber":null,"officialWinnerNoticeLocated":false,"officialWinnerNoticeDate":null,"resultSource":"https://www.nantou.gov.tw/getfile.php?path=upload%2F100565_1.rar","archiveSHA256":"83c950b32ea5d5dfced6174b8334bff13e6cffaefa604b47a9ec242f07113dba","memberSHA256":"0f20965c9c63a82fcc14890eb7f5c9a189b24bf9ead1a4dcaf90815217ed1edb","memberCRC32":"1bada754","sheet":"3-11-1","excelRow":10,"statistics":[15181,9709,9582,127],"evidenceReport":"reports/research-handoffs/20261226-taitung-lugu-retrospective-winner-replay.json"},"name":"林民政","gender":"男","expectedCandidates":4,"source":"https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=100565","winnerSourcePrior":"https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=100565","priorEvidenceReport":"sources/history-expansion/research/1992-lugu-township-by-election/evidence.json","county":"南投县","office":"township","district":"鹿谷鄉"}});
 function verifiedRetrospectiveWinner(c,r){
  const x=retrospectiveWinnerProofs[c.id],p=c.partial_candidate_returns,q=x?.proof;
  if(!x||!r||c.status!=='catalog-only'||c.catalogSourceType!=='supplemental-official-return'||c.nature!=='by-election'||c.office!==x.office||c.county!==x.county||c.district!==x.district||c.date!==q.pollingDate||c.term!==q.term||c.districtNumber!==q.districtNumber||c.seats!==null||c.candidates!==null||c.turnout!==null||c.geometry!==null||p?.rosterComplete!==false||p.expectedCandidates!==x.expectedCandidates||p.rows?.length!==1||p.rows[0]!==r||JSON.stringify(p.retrospectiveWinnerAdjudication)!==JSON.stringify(q)||r.name!==x.name||r.gender!==x.gender||r.elected!==true||r.reportedElected!==true||![r.number,r.party,r.votes,r.incumbent].every(v=>v===null)||r.source!==x.source||r.winnerSourcePrior!==x.winnerSourcePrior||r.winnerSource!==q.resultSource||r.winnerSourceStatus!==q.method||r.evidenceReport!==x.priorEvidenceReport||r.winnerAdjudicationEvidenceReport!==q.evidenceReport)return false;
  if(q.chronologySource)return c.source_url===q.chronologySource+'#page='+q.chronologyPage;
  const t=c.partial_turnout,original={method:q.method,source:q.resultSource,archiveSHA256:q.archiveSHA256,memberSHA256:q.memberSHA256,memberCRC32:q.memberCRC32,sheet:q.sheet,excelRow:q.excelRow,evidenceReport:q.evidenceReport};
  return c.source_url===x.source&&c.turnout_source===x.source&&JSON.stringify(t?.originalReplay)===JSON.stringify(original)&&JSON.stringify([t.electorate,t.ballots,t.valid,t.invalid])===JSON.stringify(q.statistics);
 }
 const verifiedTaitungChronicleLead=(c,r)=>{
  const p=c.partial_candidate_returns, url="https://tm.ncl.edu.tw/article?u=017_042_0000426499";
  return c.id==="by:council:1999-06-26:台东县:2"&&c.status==="catalog-only"&&c.office==="council"&&c.date==="1999-06-26"&&c.county==="台东县"&&c.districtNumber===2&&c.term===14&&c.seats===null&&c.candidates===null&&c.turnout===null&&c.geometry===null&&p?.rosterComplete===false&&p.expectedCandidates===null&&p.rows?.length===1&&p.rows[0]===r&&r.name==="張清忠"&&r.reportedElected===true&&[r.number,r.gender,r.party,r.votes,r.elected,r.incumbent].every(v=>v===null)&&r.source===url&&r.winnerSource===url&&r.winnerSourceStatus==="county-chronicle-reported-official-return-pending"&&r.evidenceReport==="sources/history-expansion/research/1999-taitung-d2-440/chronicle-replay.json";
 };
 const verifiedLuguCatalog=(c,url)=>{const p=c.partial_turnout,roster=c.partial_candidate_returns,row=roster?.rows?.[0];return c.id==="by:township:1992-10-03:南投县:鹿谷鄉"&&c.catalogSourceType==="supplemental-official-return"&&c.status==="catalog-only"&&c.office==="township"&&c.date==="1992-10-03"&&c.term===11&&c.county==="南投县"&&c.district==="鹿谷鄉"&&c.scheduledSeats===1&&c.seats===null&&c.candidates===null&&c.turnout===null&&c.geometry===null&&url==="https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=100565"&&c.source_url===url&&c.turnout_source===url&&p?.status==="official-retrospective-summary"&&p.electorate===15181&&p.ballots===9709&&p.valid===9582&&p.invalid===127&&p.valid+p.invalid===p.ballots&&p.ballots<=p.electorate&&p.reportedTurnoutPercent===63.95&&Math.abs(100*p.ballots/p.electorate-p.reportedTurnoutPercent)<0.01&&p.sources?.length===1&&p.sources[0]===url&&p.evidenceReport==="sources/history-expansion/research/1992-lugu-township-by-election/evidence.json"&&!!p.notes&&roster?.rosterComplete===false&&roster.expectedCandidates===4&&roster.rows.length===1&&row.name==="林民政"&&row.reportedElected===true&&[row.number,row.votes,row.party,row.incumbent].every(v=>v===null)&&(row.elected===null||verifiedRetrospectiveWinner(c,row))&&(row.gender===null||row.gender==="男"&&row.genderSource==="https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/16%E5%8D%97%E6%8A%95%E7%B8%A3/%E5%8D%97%E6%8A%95%E7%B8%A3%E7%AC%AC4%E9%81%B8%E8%88%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf#page=1"&&row.genderSourceStatus==="cross-term-official-profile-research-transcription-corroborated"&&row.genderEvidenceReport==="sources/history-expansion/research/1992-lugu-lin-gender/evidence.json"&&row.genderAdjudication?.oldValue===null&&row.genderAdjudication?.value==="男"&&!!row.genderAdjudication?.reason)&&row.source===url&&row.evidenceReport===p.evidenceReport;};
 const verifiedLocalTownHistory=(c,url)=>c.catalogSourceType==="supplemental-official-return"&&c.office==="township"&&c.status==="district-results"&&((c.id==="by:township:2003-06-28:金门县:金湖鎮"&&url==="https://kinhu.kinmen.gov.tw/cp.aspx?n=B0C5E5929338887B")||(c.id==="by:township:1996-04-21:宜兰县:宜蘭市"&&url==="https://yilan.e-land.gov.tw/cp.aspx?n=18724"));
 const incorporationCatalogUrl="https://ws.moi.gov.tw/Download.ashx?icon=.pdf&n=MTA05bm05YWn5pS%2F57Wx6KiI5bm05aCx6Zu75a2Q5pu4LnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvT2xkRmlsZS9zaXRlX25vZGVfZmlsZS82NTA5LzEwNOW5tOWFp%2BaUv%2Be1seioiOW5tOWgsembu%2BWtkOabuC5wZGY%3D#page=72";
 // Official investiture rolls attest only the supplemental winners, not the entire attendance roster or vote return.
 const supplementalWinnerScans={"by:council:1982-09-18:新竹市:city-summary":{"source":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-01-01/015z-01-01-0378.jpg","catalog":"https://htcc.digital.th.gov.tw/query.php?act=display&view=a0e6dd791dbb376a6c9ce6bf9bb7fb2a","archiveCode":"015z-01-01-020100-0199","page":366,"sha256":"bd8018e2ec47732939bbcbd9a28d72a69d1f4bff4996904d9ac09c97963bb529","names":["呂仁觀","鄭成光","洪金塗","魏秀珍","吳敬法","陳憲聰","方應臣"]},"by:council:1982-09-18:嘉义市:city-summary":{"source":"https://cycc.digital.th.gov.tw/application.php?act=getimg&file=021z-01-01/021z-01-01-0049.jpg","catalog":"https://cycc.digital.th.gov.tw/query.php?act=display&view=c00be64d6ec52a7417a68dc679bae091","archiveCode":"021z-01-01-020100-0036","page":3,"sha256":"10dbe8c1dfff4afe71f981250cb4081ec4264aecfbebf6203359fa096f5febb5","names":["張東坤","張榮藏","吳陳滿","鄭俊亨","蕭清玉","戴建三","呂博文","楊崇山"]}};
 function incorporationWinnerList(c){
  const e=c.winner_roster_evidence,p=c.partial_candidate_returns,w=supplementalWinnerScans[c.id];
  return !!(w&&c.status==='catalog-only'&&e?.state==='full-winner-list-only'&&e.oathDate==='1982-10-08'&&typeof e.locator==='string'&&e.locator.trim()&&
   ['source','catalog','archiveCode','page','sha256'].every(k=>e[k]===w[k])&&
   Array.isArray(e.names)&&e.names.length===w.names.length&&w.names.every((name,i)=>e.names[i]===name)&&
   p?.rosterComplete===false&&p.expectedCandidates===(c.citywide_summary?.candidateCounts?.candidates??null)&&Array.isArray(p.rows)&&p.rows.length===c.scheduledSeats&&p.rows.length===w.names.length&&
   p.rows.every((r,i)=>r.name===w.names[i]&&r.source===w.source&&r.winnerSource===w.source&&r.elected===true&&[r.number,r.votes,r.gender,r.party].every(v=>v===null)));
 }
 function citywideSummary(c){
  const s=c.citywide_summary;
  const hc=c.id==='by:council:1982-09-18:新竹市:city-summary',cy=c.id==='by:council:1982-09-18:嘉义市:city-summary';
  const source=hc?"https://dep-auditing.hccg.gov.tw/uploaddowndoc?file=StatisticalYearbook%2F202009291400520.pdf&filedisplay=108%E5%B9%B4%E7%B5%B1%E8%A8%88%E5%B9%B4%E5%A0%B1.pdf&flag=doc#page=170":"https://www.cycc.gov.tw/web/UnitStaff/UnitStaff.aspx?c0=3680&p0=14";
  const independentlyPublished=hc?"https://dep-auditing.hccg.gov.tw/uploaddowndoc?file=StatisticalYearbook%2F201604011041260.pdf&filedisplay=101yearbook2.pdf&flag=doc#page=69":"https://journal.th.gov.tw/intro.php?council=cycc";
  if((!hc&&!cy)||c.subtype!=='incorporation-supplementary'||c.office!=='council'||c.date!=='1982-09-18'||c.term!==1||
     c.id!==`by:council:1982-09-18:${c.county}:city-summary`||c.electorate!=='unknown'||c.district!=='全市统计（分区待核）'||c.districtNumber!==null||
     c.source_url!==incorporationCatalogUrl||c.catalogSourceType!=='supplemental-official-return'||c.status!=='catalog-only'||
     c.geometry!==null||c.scheduledSeats!==(hc?7:8)||c.seats!==null||c.town_results||c.partial_town_results||!incorporationWinnerList(c)||c.partial_turnout||
     s?.scope!=='citywide-only'||!Number.isSafeInteger(s.electorate)||s.electorate<=0||
     !Array.isArray(s.sources)||s.sources.length!==2||s.sources[0]?.source!==source||s.sources[1]?.source!==independentlyPublished||
     !s.sources.every(x=>typeof x.locator==='string'&&x.locator.trim())||
     !Number.isFinite(s.reportedTurnoutPercent)||s.reportedTurnoutPercent<=0||s.reportedTurnoutPercent>100)return false;
  if(cy)return ['ballots','valid','invalid'].every(k=>s[k]===null)&&s.candidateCounts===null&&s.electorate===145607&&s.reportedTurnoutPercent===65.5;
  const n=s.candidateCounts;
  return ['ballots','valid','invalid'].every(k=>isCount(s[k]))&&s.valid+s.invalid===s.ballots&&s.ballots<=s.electorate&&
   Math.round(10000*s.ballots/s.electorate)/100===s.reportedTurnoutPercent&&n&&
   ['candidates','maleCandidates','femaleCandidates','elected','maleElected','femaleElected'].every(k=>isCount(n[k]))&&
   n.maleCandidates+n.femaleCandidates===n.candidates&&n.maleElected+n.femaleElected===n.elected&&n.elected===c.scheduledSeats&&
   n.maleElected<=n.maleCandidates&&n.femaleElected<=n.femaleCandidates;
 }
 // Exact oath record confirms the district-eight winner, not votes or the boundary.
 function verifiedHualienInduction(c,r){
  const e=c.official_induction_evidence,p=c.partial_candidate_returns,s=e?.scans;
  if(c.id!=="by:council:1983-03-26:花莲县:8"||c.districtNumber!==8||c.status!=="catalog-only"||c.catalogSourceType!=="supplemental-official-return"||
    c.seats!==null||c.electorate!=="unknown"||c.geometry!==null||e?.archiveCode!=="024c-10-03-020100-0012"||e.authority!=="花蓮縣議會"||e.oathDate!=="1983-05-06"||
    e.districtNumber!==8||e.name!=="田定芳"||!Array.isArray(s)||s.length!==2||p?.rosterComplete!==false||p.expectedCandidates!==null||p.rows?.length!==1)return false;
  return s[0]?.page===6&&s[0].source==="https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-10-03/024c-10-03-0028.jpg"&&s[0].sha256==="20946b11b81637848e7528255bb526267ad06177c9e50aa358121df1eb0027d1"&&
    s[1]?.page===7&&s[1].source==="https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-10-03/024c-10-03-0029.jpg"&&s[1].sha256==="2b117ad87ac5e473f098d54c8cc13c3e301f044cf048823d80b89b614949229e"&&
    r?.name===e.name&&r.source===s[0].source&&r.winnerSource===s[1].source&&r.genderSource===s[1].source&&r.gender==="男"&&r.elected===true&&
    [r.number,r.votes,r.party].every(v=>v===null);
 }
 // Replayed official Pingtung council records identify eight elected persons only, not an exhaustive candidate return.
 const pingtungSupplementalWinnerProofs=Object.freeze({"by:council:1987-08-15:屏东县:5":{"proof":{"method":"official-council-supplemental-induction-crosschecked","historicalTerm":11,"pollingDate":"1987-08-15","districtNumber":5,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":null,"swornInDate":"1987-09-01","swearingWindow":null,"councilSource":"https://web.archive.org/web/20220621024806/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=30b6d2c3-7f3f-800a-dbaf-46cbc6f563a5","councilSHA256":"919e3424a8cbbd470aaadbc3bc4677a8541109c9d7aae954c394e6ea2e7deb78","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":4,"evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["王啟敏","男"],["陳長源","男"]]},"by:council:1988-08-06:屏东县:13":{"proof":{"method":"official-council-supplemental-induction-crosschecked","historicalTerm":11,"pollingDate":"1988-08-06","districtNumber":13,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":null,"swornInDate":null,"swearingWindow":["1988-08-27","1988-09-02"],"councilSource":"https://web.archive.org/web/20220621024806/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=30b6d2c3-7f3f-800a-dbaf-46cbc6f563a5","councilSHA256":"919e3424a8cbbd470aaadbc3bc4677a8541109c9d7aae954c394e6ea2e7deb78","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":4,"evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["柯炳炎","男","柯柄炎"]]},"by:council:1999-09-26:屏东县:5":{"proof":{"method":"official-council-supplemental-announcement-crosschecked","historicalTerm":14,"pollingDate":"1999-09-26","districtNumber":5,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":"1999-10-03","swornInDate":"1999-10-07","swearingWindow":null,"councilSource":"https://web.archive.org/web/20220621024754/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=7ea8d59e-aab8-547c-339b-244d786d9865","councilSHA256":"b86b86954136eff5f0c7493fd63dc65863516128b1ca1451bbb89ad574a4182b","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":11,"commissionSource":"https://web.cec.gov.tw/api/file/9f07a6fd-5435-42a6-84b1-12010718c3fc.pdf","commissionSHA256":"004a3860eebd98f3d06de4f6543873accda7005e1016a8d8f50077d166bfe43b","evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["林蓮祥","男"],["楊嘉慶","男"]]},"by:council:1999-09-26:屏东县:7":{"proof":{"method":"official-council-supplemental-announcement-crosschecked","historicalTerm":14,"pollingDate":"1999-09-26","districtNumber":7,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":"1999-10-03","swornInDate":"1999-10-07","swearingWindow":null,"councilSource":"https://web.archive.org/web/20220621024754/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=7ea8d59e-aab8-547c-339b-244d786d9865","councilSHA256":"b86b86954136eff5f0c7493fd63dc65863516128b1ca1451bbb89ad574a4182b","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":11,"commissionSource":"https://web.cec.gov.tw/api/file/9f07a6fd-5435-42a6-84b1-12010718c3fc.pdf","commissionSHA256":"004a3860eebd98f3d06de4f6543873accda7005e1016a8d8f50077d166bfe43b","evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["陳惠琴","女"]]},"by:council:1999-09-26:屏东县:8":{"proof":{"method":"official-council-supplemental-announcement-crosschecked","historicalTerm":14,"pollingDate":"1999-09-26","districtNumber":8,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":"1999-10-03","swornInDate":"1999-10-07","swearingWindow":null,"councilSource":"https://web.archive.org/web/20220621024754/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=7ea8d59e-aab8-547c-339b-244d786d9865","councilSHA256":"b86b86954136eff5f0c7493fd63dc65863516128b1ca1451bbb89ad574a4182b","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":11,"commissionSource":"https://web.cec.gov.tw/api/file/9f07a6fd-5435-42a6-84b1-12010718c3fc.pdf","commissionSHA256":"004a3860eebd98f3d06de4f6543873accda7005e1016a8d8f50077d166bfe43b","evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["潘裕隆","男"]]},"by:council:1999-09-26:屏东县:9":{"proof":{"method":"official-council-supplemental-announcement-crosschecked","historicalTerm":14,"pollingDate":"1999-09-26","districtNumber":9,"officialAnnouncementAttachmentLocated":false,"winnerNoticeDate":"1999-10-03","swornInDate":"1999-10-07","swearingWindow":null,"councilSource":"https://web.archive.org/web/20220621024754/https://www.ptcc.gov.tw/?Page=MakeThingDetail&Guid=7ea8d59e-aab8-547c-339b-244d786d9865","councilSHA256":"b86b86954136eff5f0c7493fd63dc65863516128b1ca1451bbb89ad574a4182b","chronologySource":"https://web.cec.gov.tw/api/file/7a815b45-72a5-4f5a-a2e3-d1d2f9e3f43e.pdf","chronologySHA256":"c22cc82f0875d83306c447569aae12cc9336f31f581175dcc1013d395749b81e","chronologyPage":11,"commissionSource":"https://web.cec.gov.tw/api/file/9f07a6fd-5435-42a6-84b1-12010718c3fc.pdf","commissionSHA256":"004a3860eebd98f3d06de4f6543873accda7005e1016a8d8f50077d166bfe43b","evidenceReport":"reports/research-handoffs/20261226-pingtung-council-by-election-winner-replay.json"},"rows":[["包金蓮","女"]]}});
 function verifiedPingtungSupplementalWinners(c){
  const w=pingtungSupplementalWinnerProofs[c.id],p=c.partial_candidate_returns;
  return !!w&&c.status==='catalog-only'&&c.catalogSourceType==='supplemental-official-return'&&c.office==='council'&&c.nature==='by-election'&&c.county==='屏东县'&&c.date===w.proof.pollingDate&&c.term===w.proof.historicalTerm&&c.districtNumber===w.proof.districtNumber&&c.seats===null&&c.candidates===null&&c.turnout===null&&c.geometry===null&&p?.rosterComplete===false&&p.expectedCandidates===null&&JSON.stringify(p.winnerAdjudication)===JSON.stringify(w.proof)&&p.rows?.length===w.rows.length&&p.rows.every((r,i)=>r.name===w.rows[i][0]&&r.gender===w.rows[i][1]&&(r.sourceVariant??null)===(w.rows[i][2]??null)&&r.elected===true&&r.reportedElected===true&&[r.number,r.party,r.votes,r.incumbent].every(v=>v===null)&&r.source===w.proof.chronologySource+'#page='+w.proof.chronologyPage&&r.winnerSourceStatus===w.proof.method&&r.winnerAdjudicationEvidenceReport===w.proof.evidenceReport&&r.winnerSourceReplayed===w.proof.councilSource&&r.winnerSource===w.proof.councilSource&&r.winnerSourcePrior===w.proof.councilSource.replace(/(\/web\/\d+)\//,'$1id_/'));
 }
 // Original Tainan county council oath records verify one winner, not a complete return.
 function verifiedTainanInduction(c,r){
  const p=c.partial_candidate_returns,e=c.electorateEvidence?.contestScopeCrosscheck;
  return c.id==="by:council:1999-04-17:台南县:8"&&c.status==="catalog-only"&&c.catalogSourceType==="supplemental-official-return"&&c.term===14&&c.districtNumber===8&&c.electorate==="regional"&&c.scheduledSeats===1&&c.seats===null&&c.geometry===null&&c.turnout===null&&c.candidates===null&&p?.rosterComplete===false&&p.expectedCandidates===null&&p.rows?.length===1&&r.name==="江仲祥"&&r.elected===true&&r.gender==="男"&&r.incumbent===false&&[r.number,r.votes,r.party].every(v=>v===null)&&r.source==="https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-14-03/009c-14-03-0015.jpg"&&r.winnerSource==="https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-14-03/009c-14-03-0016.jpg"&&r.evidenceReport==="sources/history-expansion/research/1999-tainan-d8-council-by-election/evidence.json"&&e?.source==="https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-14-03/009c-14-03-0017.jpg"&&e.secondarySource==="https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-14-03/009c-14-03-1744.jpg"&&e.geometryVerified===false&&Array.isArray(e.scopeNames)&&e.scopeNames.length===4&&["南化乡","左镇乡","楠西乡","玉井乡"].every(n=>e.scopeNames.includes(n));
 }
 // The preserved election-night dispatch is attribution, not an official return.
 const isDouliuDispatch=(c,r)=>c.id==="by:township:2008-01-26:云林县:斗六市"&&c.status==="catalog-only"&&c.partial_candidate_returns?.reportedResults?.source==="https://www.epochtimes.com/b5/8/1/26/n1991637.htm"&&r.source===c.partial_candidate_returns.reportedResults.source&&r.voteSourceStatus==="contemporaneous-media-primary-pending";
 // The Xindian newspaper clips establish reported values only, not an official roster.
 function xindianScopedIncumbency(c,p,q,i){
  const targets={"顏固傳":6413,"高正義":1348,"孫德紀":877},meta={"incumbentSource":"https://www.xindian.ntpc.gov.tw/home.jsp?id=d127e0ce0f4f407b","incumbentSourceStatus":"official-tenure-register","incumbentEvidenceReport":"sources/history-expansion/research/1993-xindian-by-election-cna-results/partial-incumbency-review.json"},fields=Object.keys(meta);
  if(c.id!=="by:township:1993-03-13:台北县:新店市"||i<2||p.rows.length!==5)return false;
  const legacy=r=>r.incumbent===null&&fields.every(k=>!Object.hasOwn(r,k));
  const exact=r=>Object.hasOwn(targets,r.name)&&r.votes===targets[r.name]&&r.incumbent===false&&fields.every(k=>r[k]===meta[k]);
  const tail=p.rows.slice(2);
  return (tail.every(legacy)&&legacy(q))||(tail.every(exact)&&exact(q));
 }
 function verifiedXindianDispatch(c){
  const p=c.partial_candidate_returns,t=c.partial_turnout,r=p?.reportedResults,u="https://ens.phlib.nat.gov.tw/df_ufiles/paper/pb199303/pb19930314_01.jpg",e="sources/history-expansion/research/1993-xindian-by-election-cna-results/evidence.json",expected=[["鄭三元",49888],["許曹德",23218],["顏固傳",6413],["高正義",1348],["孫德紀",877]];
  return c.id==="by:township:1993-03-13:台北县:新店市"&&c.status==="catalog-only"&&c.catalogSourceType==="supplemental-official-return"&&c.office==="township"&&c.term===11&&c.date==="1993-03-13"&&c.scheduledSeats===1&&c.seats===null&&c.candidates===null&&c.turnout===null&&c.geometry===null&&p?.rosterComplete===false&&p.expectedCandidates===5&&Array.isArray(p.rows)&&p.rows.length===5&&r?.source===u&&r.reportedElectorate===163494&&r.reportedBallots===82691&&r.reportedTurnoutPercent===50.58&&r.reportedVoteSum===81744&&r.evidenceReport===e&&r.sourceSha256==="77e286d6be8010fbb23f8d16b8e0ab37fb323222737617681a04b3d2df6d150b"&&r.clippingProvenance==="sources/history-expansion/research/1993-xindian-by-election-cna-results/review-clips/clipping-provenance.json"&&r.status==="contemporaneous-media-primary-pending"&&c.turnout_source===u&&t?.status==="reported-electorate-ballots-only"&&t.electorate===163494&&t.ballots===82691&&t.valid===null&&t.invalid===null&&t.reportedTurnoutPercent===50.58&&t.sources?.length===1&&t.sources[0]===u&&t.evidenceReport===e&&!!t.notes&&p.rows.every((q,i)=>q.name===expected[i][0]&&q.votes===expected[i][1]&&q.number===null&&q.voteSource===u&&q.voteSourceStatus==="contemporaneous-media-primary-pending"&&q.voteEvidenceReport===e&&(i<2?q.incumbent===false&&q.gender==="男"&&q.elected===(i===0):q.source===u&&q.gender===null&&q.party===null&&xindianScopedIncumbency(c,p,q,i)&&q.elected===null&&q.reportedElected===false))&&p.rows.reduce((n,q)=>n+q.votes,0)===81744;
 }
 const isXindianDispatch=(c,r)=>verifiedXindianDispatch(c)&&r.source===c.partial_candidate_returns.reportedResults.source;
 // The city gazetteer reprints the whole official Hsinchu result table.
 function hsinchuRegisterReprint(c){
  const e=c.official_return_evidence,u="https://tcmb.culture.tw/zh-tw/detail?id=165709&indexCode=Culture_Object",t=e?.originalTurnout;
  if(c.id!=="by:mayor:1984-06-23:新竹市:all"||c.result_source!==u||e?.source!==u||!Array.isArray(e?.scans)||!Array.isArray(e.candidateRows)||!Array.isArray(c.candidates)||e.candidateRows.length!==c.candidates.length)return false;
  const ref=e.scans.find(x=>x.page===1360);
  return ref?.url==="https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/410f2f0d-1b6b-43b4-bc32-dd11587990f7/b4614821-e055-41f2-ae3e-a74897d98660.jpg"&&ref.sha256==="d152a600b194ea9fc4750011973bf858d901ae895d3a11da29d250e82f3ef051"&&
   t?.electorate===c.turnout?.electorate&&t?.valid===c.turnout?.valid&&t?.invalid===c.turnout?.invalid&&isCount(t?.issuedButUncast)&&t.participatingIncludingUncast-t.issuedButUncast===c.turnout?.ballots&&
   e.partyColumnAsPrinted==='黨籍'&&c.candidates.every((r,i)=>{const x=e.candidateRows[i];return Array.isArray(x)&&x[0]===r.number&&x[1]===r.name&&x[2]===r.gender&&x[3]===r.party_membership_as_printed&&
    (x[3]==='無'?'無黨籍':x[3])===r.party&&x[4]===r.votes&&x[5]===r.elected&&r.party_source_status==='historical-membership-only'});
 }
 // Exact archived Shoufeng township original; an archive URL alone is never accepted.
 function verifiedShoufengArchivedReturn(c){
  const e=c?.precinctReturnEvidence,t=e?.totals,d=c?.dateEvidence;
  const archive='https://web.archive.org/web/20240218094317/https://web.cec.gov.tw/old_upload/16/1016/attach/15/20090925153231.pdf';
  const hash='4fd3530863b964bb3b470e92bd907a9af594795c605afcb1723e337fd9f3873a';
  return c?.id==='by:township:2006-11-04:花莲县:壽豐鄉'&&c.office==='township'&&c.county==='花莲县'&&c.district==='壽豐鄉'&&c.date==='2006-11-04'&&
   c.result_source_status==='official-archived-shoufeng-return'&&[c.result_source,c.turnout_source,c.winner_source,e?.source,d?.officialReturn].every(v=>v===archive)&&
   e.sourceSha256===hash&&d.sourceSha256===hash&&d.status==='confirmed-by-archived-official-return'&&d.printedPage===138&&e.printedPage===138&&
   e.file==='assets/historical-by-election-returns/2006-shoufeng-township.json'&&e.researchPR===338&&e.researchHead==='cfd32ff9b6c7af3dedf82f1a6f0d8969106229bc'&&
   e.precinctCount===21&&e.verifiedPrecinctCount===20&&Array.isArray(e.isolatedPrecincts)&&e.isolatedPrecincts.length===1&&e.isolatedPrecincts[0]===21&&
   [['electorate',15323],['ballots',7642],['valid',7545],['invalid',97]].every(([k,v])=>t?.[k]===v&&c.turnout?.[k]===v)&&
   Array.isArray(t.candidateVotes)&&t.candidateVotes.length===2&&Array.isArray(c.candidates)&&c.candidates.length===2&&
   [[1,'葉鯤璟',3414,false],[2,'邱美淑',4131,true]].every(([n,name,v,w],i)=>{const x=c.candidates[i];return t.candidateVotes[i]===v&&x?.number===n&&x.name===name&&x.votes===v&&x.elected===w;});
 }
 // The 2010 archive is an existing public evidence file, not a new village return.
 const precinctArchive2010='reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json';
 const precinctArchiveCounts2010=new Map([
  ['by:legislative:2010-01-09:桃園县:2',177],
  ['by:legislative:2010-01-09:台中县:3',170],
  ['by:legislative:2010-02-27:桃園县:3',158]
 ]);
 function chiayiPrecinctArchiveReference(c){
  if(c?.id!=='by:legislative:2006-03-11:嘉义市:all')return null;
   const e=c.precinctReturnEvidence,t=e?.totals,source='https://web.cec.gov.tw/api/file/02bffdfa-fbb4-4392-b6dc-085049e6b9f7.pdf';
   const rows=c.candidates?.slice().sort((a,b)=>a.number-b.number);
   if(c.date!=='2006-03-11'||c.nature!=='by-election'||c.office!=='legislative'||c.county!=='嘉义市'||c.electorate!=='regional'||e?.source!==source||
      e.sourceSha256!=='0935d451420d602a149af059cee75772b74113b184657fe1547ab3b961ccfad6'||e.precinctCount!==189||e.researchPR!==338||
      ![['electorate',195641],['ballots',83109],['valid',82720],['invalid',389]].every(([k,v])=>t?.[k]===v&&c.turnout?.[k]===v)||
      rows?.length!==2||t.candidateVotes?.length!==2||
      ![['陳麗貞',39841],['江義雄',42879]].every(([name,v],i)=>rows[i].number===i+1&&rows[i].name===name&&rows[i].votes===v&&t.candidateVotes[i]===v))return null;
   return {path:'assets/historical-by-election-returns/2006-chiayi-city-legislative.json',source,count:189,label:'下载嘉义市补选逐所票表（JSON）'};
 }
 function precinctArchiveReference(c){
  const count=precinctArchiveCounts2010.get(c?.id),e=c?.precinctReturnEvidence,t=e?.totals;
  if(!count||!e||e.evidenceReport!==precinctArchive2010||e.precinctCount!==count||e.researchPR!==314||
     !/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[0-9a-f-]+\.pdf#page=\d+$/.test(e.source||'')||
     !/^[0-9a-f]{64}$/.test(e.sourceSha256||'')||!t||!c.turnout||!Array.isArray(c.candidates)||!Array.isArray(t.candidateVotes))return null;
  const votes=c.candidates.slice().sort((a,b)=>a.number-b.number).map(r=>r.votes);
  if(!['electorate','ballots','valid','invalid'].every(k=>isCount(t[k])&&t[k]===c.turnout[k])||
    t.electorate<t.ballots||t.ballots!==t.valid+t.invalid||votes.length!==t.candidateVotes.length||
    !votes.every((v,i)=>isCount(v)&&v===t.candidateVotes[i])||votes.reduce((a,b)=>a+b,0)!==t.valid)return null;
  return {path:precinctArchive2010,source:e.source,count};
 }
 function validate(manifest){
  const errors=[],ids=new Set();
  if(manifest?.schemaVersion!==1||manifest?.nature!=="by-election"||!Array.isArray(manifest?.contests))return ["不兼容的补选数据"];
  for(const c of manifest.contests){
   const issue=m=>errors.push(`${c.id}: ${m}`);
   if(!c.id||ids.has(c.id))issue("重复或缺少场次 ID");ids.add(c.id);
   if(!offices.includes(c.office)||c.nature!=="by-election"||!c.county||!c.district||!Number.isInteger(c.term)||c.term<1||(!(c.status==='catalog-only'&&c.seats===null)&&(!isCount(c.seats)||c.seats<1)))issue("场次基本信息无效");
   if(!/^\d{4}-\d{2}-\d{2}$/.test(c.date)||!Number.isFinite(Date.parse(c.date))||new Date(c.date).toISOString().slice(0,10)!==c.date)issue("投票日期无效");
   // Exact official municipal archive exception for the 2003 Taichung result release.
   if(typeof c.source_url!=="string"||(!/^https:\/\/(?:[^/]+\.)?cec\.gov\.tw\//.test(c.source_url)&&!(c.catalogSourceType==="supplemental-official-return"&&c.source_url==="https://www.taichung.gov.tw/8868/8872/9962/920806")&&!isXindianArchive(c,c.source_url)&&!isLinxiCouncilRecord(c,c.source_url)&&!verifiedJinchengGazette(c,c.source_url)&&!verifiedLuguCatalog(c,c.source_url)&&!verifiedLocalTownHistory(c,c.source_url)&&!citywideSummary(c)))issue("缺少官方来源");
   if((c.citywide_summary!==undefined||c.subtype==='incorporation-supplementary')&&!citywideSummary(c))issue("增额补选全市统计无法对账");
   if(precinctArchiveCounts2010.has(c.id)&&c.precinctReturnEvidence!==undefined&&!precinctArchiveReference(c))issue("2010逐所档案引用无法对账");
   if(c.official_induction_evidence!==undefined&&!verifiedHualienInduction(c,c.partial_candidate_returns?.rows?.[0]))issue("当届宣誓记录无法对账");
   if(c.womenGuaranteedSeats!==undefined){const w=c.womenQuotaEvidence;if(c.office!=="council"||!isCount(c.womenGuaranteedSeats)||!isCount(c.scheduledSeats)||c.womenGuaranteedSeats>c.scheduledSeats||w?.method!=="official-notice"||!w.documentNumber||typeof w.source!=="string"||!w.source.startsWith("https://"))issue("妇女保障名额或原公告无效");}
   if((pingtungSupplementalWinnerProofs[c.id]||c.partial_candidate_returns?.winnerAdjudication)&&!verifiedPingtungSupplementalWinners(c))issue("屏东补选当届当选人证据无法对账");
   if((c.partial_candidate_returns?.retrospectiveWinnerAdjudication||c.partial_candidate_returns?.rows?.some(r=>retrospectiveWinnerProofs[c.id]&&r.elected===true||r.winnerSourceStatus==='county-history-result-official-chronology-replayed'||r.winnerSourceStatus==='county-yearbook-result-original-member-replayed'))&&!verifiedRetrospectiveWinner(c,c.partial_candidate_returns?.rows?.[0]))issue("县志或统计年鉴补选当选人原件复验无法对账");
   if(c.partial_candidate_returns?.councilArchiveWitness!==undefined&&councilArchiveWitnessLinks(c).length!==2)issue('县议会归档旁证范围或原件不符');
   if(c.status==="catalog-only"){if((c.id==="by:township:1992-10-03:南投县:鹿谷鄉"||c.partial_turnout!==undefined)&&!verifiedLuguCatalog(c,c.source_url)&&!verifiedXindianDispatch(c))issue("仅目录场次统计证据无法对账");if(c.candidates!==null||c.turnout!==null)issue("仅目录场次不得包含未验证票表");const p=c.partial_candidate_returns;if(p!==undefined){const nums=new Set(),names=new Set();
    const reported=p?.reportedResults;
    if(reported&&(!Array.isArray(p.rows)||p.rosterComplete||p.rows.length!==p.expectedCandidates||!isCount(reported.reportedElectorate)||!isCount(reported.reportedVoteSum)||reported.reportedVoteSum>reported.reportedElectorate||!p.rows.every(r=>isCount(r.votes)&&r.voteSource===reported.source&&r.voteSourceStatus==="contemporaneous-media-primary-pending")||p.rows.reduce((sum,r)=>sum+r.votes,0)!==reported.reportedVoteSum||!p.rows.some(r=>isDouliuDispatch(c,r))&&!verifiedXindianDispatch(c)))issue("同期报道字段无效");
    if(!p||!Array.isArray(p.rows)||!p.rows.length||typeof p.rosterComplete!=="boolean"||!p.notes||p.expectedCandidates!==null&&(!isCount(p.expectedCandidates)||p.expectedCandidates<p.rows.length)||p.rosterComplete&&p.expectedCandidates!==p.rows.length)issue("部分候选人名录无效");else for(const r of p.rows){if(!r.name||names.has(r.name)||r.number!==null&&(!isCount(r.number)||r.number===0||nums.has(r.number))||r.votes!==null&&!isCount(r.votes)||![null,true,false].includes(r.elected)||![null,"男","女"].includes(r.gender)||r.party!==null&&typeof r.party!=="string"||(!/^https:\/\/(?:[^/]+\.)?cec\.gov\.tw\//.test(r.source||"")&&!isXindianArchive(c,r.source)&&!isLinxiCouncilRecord(c,r.source)&&!verifiedJinchengGazette(c,r.source)&&!verifiedLuguCatalog(c,r.source)&&!isDouliuDispatch(c,r)&&!isXindianDispatch(c,r)&&!verifiedTaitungChronicleLead(c,r)&&!verifiedRetrospectiveWinner(c,r)&&!(c.id==="by:township:2007-12-01:台南县:柳營鄉"&&c.status==="catalog-only"&&p.rosterComplete===false&&p.expectedCandidates===null&&p.rows.length===1&&r.name==="吳金松"&&r.reportedElected===true&&r.gender==="男"&&[r.number,r.party,r.votes,r.elected,r.incumbent].every(v=>v===null)&&r.source==="https://zh.wikipedia.org/wiki/%E6%9F%B3%E7%87%9F%E5%8D%80"&&r.winnerSource==="https://kmfinance.kinmen.gov.tw/News.aspx?Create=1&PageSize=20&n=55FDE4EAE7CDA1E6&page=20920&sms=4FEFD09995C4BB81"&&r.winnerSourceStatus==="reported-succession-official-election-return-pending"&&r.genderSource==="https://github.com/AlexWei2048/taiwan-map-painter/blob/5b8d2baabc480fa98c4cb0e5b22b93f9734a62a3/assets/history-local-2005.json"&&r.evidenceReport==="sources/history-expansion/research/2007-liuying-incumbency-lead/evidence.json")&&!(c.id==="by:council:1995-09-23:台东县:13"&&c.status==="catalog-only"&&p.rosterComplete===false&&p.expectedCandidates===null&&p.rows.length===1&&r.name==="林忠平"&&r.reportedElected===true&&[r.number,r.gender,r.party,r.votes,r.elected,r.incumbent].every(v=>v===null)&&r.source==="https://tm.ncl.edu.tw/article?u=017_039_0000410931"&&r.winnerSource==="https://tm.ncl.edu.tw/article?u=017_039_0000410952"&&r.winnerSourceStatus==="county-history-reported-primary-pending"&&r.evidenceReport==="sources/history-expansion/research/1995-taitung-d13-by-election-winner/evidence.json")&&!incorporationWinnerList(c)&&!verifiedHualienInduction(c,r)&&!verifiedTainanInduction(c,r)&&!(c.id==="by:township:2008-01-19:彰化县:溪州鄉"&&c.status==="catalog-only"&&p.rosterComplete===false&&p.expectedCandidates===3&&r.name==="江淑芬"&&r.gender==="女"&&[r.number,r.party,r.votes,r.elected,r.incumbent].every(v=>v===null)&&r.source==="https://reader.turnnewsapp.com/ct/20220325/b09aa9/q1rfmjaymjazmjvfqtlfna2/share"&&r.nameSource==="https://www.5ch.com.tw/news.php?act=view&id=267"&&r.genderSource==="https://www.chc.moj.gov.tw/296309/296339/296347/971632/990603/"&&r.participationSourceStatus==="retrospective-press-primary-pending"&&r.evidenceReport==="sources/history-expansion/research/20261208-xizhou-2008-by-election-third-candidate/evidence.json")))issue("部分候选人字段或官方来源无效");names.add(r.name);if(r.number!==null)nums.add(r.number)}}continue}
   if(c.status!=="district-results"){issue("未知结果状态");continue}
   if(!Array.isArray(c.candidates)||!c.candidates.length){issue("缺少候选人票表");continue}
   if(c.result_source_status==="official-election-register-reprint"&&!hsinchuRegisterReprint(c))issue("官方票表复刻证据无法对账");
   if(c.result_source_status==="official-archived-shoufeng-return"&&!verifiedShoufengArchivedReturn(c))issue("寿丰公所原表引用无法对账");
   const nums=new Set(),unnumberedNames=new Set();
   for(const r of c.candidates){
    const missingNumber=r.number===null&&c.catalogSourceType==='supplemental-official-return'&&!c.town_results;
    const validIdentity=missingNumber?!unnumberedNames.has(r.name):isCount(r.number)&&r.number>0&&!nums.has(r.number);
    if(!validIdentity||!r.name||!r.party||!isCount(r.votes)||typeof r.elected!=="boolean")issue("候选人记录无效");
    if(r.incumbent!==false)issue("补选候选人现任字段必须按补缺席位记为否");
    if(missingNumber)unnumberedNames.add(r.name);else nums.add(r.number);
   }
   if(c.candidates.filter(r=>r.elected).length!==c.seats)issue("当选人数与补选席次不一致");
   const t=c.turnout;
   if(t!==null){
    if(!t||!["electorate","ballots","valid","invalid"].every(k=>isCount(t[k])))issue("投票统计缺项");
    else {
     if(t.valid+t.invalid!==t.ballots||t.ballots>t.electorate)issue("投票统计不平衡");
     if(c.candidates.reduce((n,r)=>n+r.votes,0)!==t.valid)issue("候选人票数合计与有效票不一致");
    }
   }
   const splitElectorate=c.partial_turnout?.status==="electorate-conflict-ballots-verified";
   if(c.partial_turnout!==undefined){
    const p=c.partial_turnout,electorateOnly=p?.status==="reported-electorate-only",secondaryDerived=p?.status==="secondary-derived-valid-primary-pending",noDenominator=(splitElectorate||p?.status==="partial-derived-valid-from-candidate-totals")&&p.electorate===null&&p.reportedTurnoutPercent===null;
    if(t!==null||!p||!["secondary-conflict-pending","secondary-primary-pending","official-electorate-rate-only","partial-derived-valid-from-candidate-totals","electorate-conflict-ballots-verified","reported-electorate-ballots-only","reported-electorate-only","secondary-derived-valid-primary-pending"].includes(p.status)||
      !(isCount(p.electorate)||((splitElectorate||p.status==="partial-derived-valid-from-candidate-totals"||secondaryDerived)&&p.electorate===null))||!["ballots","valid","invalid"].every(k=>p[k]===null||isCount(p[k]))||
      (!noDenominator&&!electorateOnly&&!secondaryDerived&&(!Number.isFinite(p.reportedTurnoutPercent)||p.reportedTurnoutPercent<0||p.reportedTurnoutPercent>100))||
      !Array.isArray(p.sources)||!p.sources.length||p.sources.some(u=>typeof u!=="string"||!u.startsWith("https://"))||!p.notes)issue("部分投票统计来源或字段无效");
    else if(p.status==="secondary-conflict-pending"){
     if(["ballots","valid","invalid"].some(k=>p[k]!==null))issue("冲突票数不得混入部分统计");
    }else if(splitElectorate){
     const e=p.electorateConflict;
     if(!noDenominator||!["ballots","valid","invalid"].every(k=>isCount(p[k]))||p.valid+p.invalid!==p.ballots||
       !isCount(e?.countyAsPrinted)||!isCount(e?.townSum)||e.countyAsPrinted===e.townSum||Math.min(e.countyAsPrinted,e.townSum)<p.ballots||
       p.sources[0]!==c.turnout_source||c.candidates.reduce((n,r)=>n+r.votes,0)!==p.valid||!c.partial_town_results?.length)
      issue("县乡选举人数冲突或已核实投票统计无法对账");
     const review=p.countyLevelReview;
     if(review!==undefined&&(!review||review.status!=="county-level-corroborated-primary-pending"||
       review.electorate!==e?.countyAsPrinted||!Number.isFinite(review.reportedTurnoutPercent)||
       Math.abs(100*p.ballots/review.electorate-review.reportedTurnoutPercent)>0.0051||
       !p.sources.includes(review.source)||!p.sources.includes(review.corroboration)||
       typeof review.evidenceReport!=="string"||!review.evidenceReport.startsWith("sources/history-expansion/research/")))
      issue("县级补证分母、投票率或来源无法对账");
    }else if(secondaryDerived){
     const proof=p.validSource,counts=c.candidates.map(r=>r.votes);
     if(c.result_source_status!=="secondary-primary-pending"||p.ballots!==null||p.invalid!==null||p.reportedTurnoutPercent!==null||!isCount(p.valid)||p.valid!==counts.reduce((a,b)=>a+b,0)||
       (p.electorate!==null&&(!p.electorate||p.valid>p.electorate||!p.sources.includes(c.turnout_source)))||
       proof?.method!=="sum_complete_candidate_votes"||proof.scope!=="same election and existing count version; secondary returns, primary pending"||proof.primaryVerified!==false||proof.source!==c.result_source||!p.sources.includes(proof.source)||
       !Array.isArray(proof.values)||proof.values.length!==counts.length||proof.values.some((v,i)=>v!==counts[i]))
       issue("次级候选票合计仅可作待核部分统计，不得推算实投、无效票或投票率");
    }else if(p.status==="partial-derived-valid-from-candidate-totals"){
     const proof=p.validSource,sections=p.sourceSections,counts=c.candidates.map(r=>r.votes);
     if(p.ballots!==null||p.invalid!==null||!isCount(p.valid)||p.valid!==counts.reduce((a,b)=>a+b,0)||
       (p.electorate!==null&&(p.electorate<=0||p.valid>p.electorate))||
       proof?.method!=="sum_complete_candidate_votes"||proof.scope!=="same election and existing count version"||proof.source!==c.result_source||!p.sources.includes(proof.source)||
       !/^https:\/\/web\.cec\.gov\.tw\//.test(proof.source)||!Array.isArray(proof.values)||
       proof.values.length!==counts.length||proof.values.some((v,i)=>v!==counts[i])||
       (sections&&(typeof sections.electorate!=="string"||typeof sections.rate!=="string"||!sections.electorate.trim()||!sections.rate.trim()||sections.electorate===sections.rate)))
       issue("官方部分统计：候选人有效票加总或来源无法核对");
    }else if(electorateOnly){
     if(!p.electorate||p.ballots!==null||p.valid!==null||p.invalid!==null||p.reportedTurnoutPercent!==null||p.sources.length!==1||p.sources[0]!==c.turnout_source||c.candidates.reduce((n,r)=>n+r.votes,0)>p.electorate)issue("同期报道选举人数无法对账");
    }else if(p.status==="reported-electorate-ballots-only"){
     const v=p.validSource,counts=c.candidates.map(r=>r.votes);
     const knownValid=p.valid===null?v===undefined:c.id==="by:council:2007-01-27:澎湖县:3"&&p.valid===2412&&v?.method==="sum_complete_candidate_votes"&&v.source===c.result_source&&v.scope==="same election and existing count version"&&v.corroboration==="https://www.penghu.gov.tw/uploaddowndoc?file=govpaper%2F201602260928210.pdf&filedisplay=960202%282%29.pdf&flag=pdf#page=92"&&v.evidenceReport==="sources/history-expansion/research/2007-penghu-baisha-derived-valid-and-identity/evidence.json"&&Array.isArray(v.values)&&v.values.length===counts.length&&v.values.every((n,i)=>n===counts[i])&&p.valid===counts.reduce((a,b)=>a+b,0);
     if(!p.electorate||!isCount(p.ballots)||p.ballots>p.electorate||!knownValid||p.invalid!==null||counts.reduce((n,r)=>n+r,0)>p.ballots||p.sources.length!==1||p.sources[0]!==c.turnout_source||Math.abs(100*p.ballots/p.electorate-p.reportedTurnoutPercent)>0.02)issue("同期报道选举人数及实投无法对账");
    }else if(p.status==="official-electorate-rate-only"){
     const sections=p.sourceSections;
     const sameOfficialMinutes=p.sources.length===1&&p.sources[0]===c.result_source&&
       typeof sections?.electorate==="string"&&typeof sections?.rate==="string"&&
       !!sections.electorate.trim()&&!!sections.rate.trim()&&sections.electorate.trim()!==sections.rate.trim();
     const twoOfficialDocuments=p.sources.length===2&&new Set(p.sources).size===2;
     if(!p.electorate||["ballots","valid","invalid"].some(k=>p[k]!==null)||
       (!sameOfficialMinutes&&!twoOfficialDocuments)||p.sources.some(u=>!/^https:\/\/web\.cec\.gov\.tw\//.test(u))||
       p.sources[0]!==c.turnout_source)issue("官方部分统计必须区分原公告和已公布投票率，不得推算票数");
    }else if(!["ballots","valid","invalid"].every(k=>isCount(p[k]))||p.ballots>p.electorate||p.valid+p.invalid!==p.ballots||
       c.candidates.reduce((sum,r)=>sum+r.votes,0)!==p.valid||Math.abs(100*p.ballots/p.electorate-p.reportedTurnoutPercent)>0.011)issue("次级投票统计无法对账");
   }
   if(c.candidate_bulletin_evidence!==undefined){
    const proof=c.candidate_bulletin_evidence,v=proof?.independentReview;
    if(!proof||proof.sourceType!=='official-election-bulletin'||typeof proof.source!=='string'||!/^https:\/\/bulletin\.cec\.gov\.tw\/.*\.pdf#page=\d+$/.test(proof.source)||
      proof.documentNumber!==null||!v||v.visualReview!==true||!/^[0-9a-f]{64}$/.test(v.sha256||'')||!Number.isInteger(v.bytes)||v.bytes<=0||!Number.isInteger(v.page)||v.page<=0||
      !proof.source.endsWith('#page='+v.page)||!v.evidenceReport||!Array.isArray(proof.rows)||proof.rows.length!==c.candidates.length||
      new Set(proof.rows.map(r=>r?.[0])).size!==c.candidates.length||!proof.rows.every(r=>Array.isArray(r)&&r.length===2&&c.candidates.some(x=>x.number===r[0]&&x.name===r[1])))issue("官方选举公报无法与现有姓名和号次对应");
   }
   if(c.candidate_roster_evidence!==undefined){
    const proof=c.candidate_roster_evidence;
    if(!proof||typeof proof.source!=="string"||!/^https:\/\/web\.cec\.gov\.tw\//.test(proof.source)||
      !proof.documentNumber||!Array.isArray(proof.rows)||proof.rows.length!==c.candidates.length||
      new Set(proof.rows.map(r=>r?.[0])).size!==c.candidates.length||
      !proof.rows.every(r=>Array.isArray(r)&&r.length===2&&c.candidates.some(x=>x.number===r[0]&&x.name===r[1])))issue("官方候选人名册无法与现有姓名和号次对应");
   }
   if(c.partial_town_results!==undefined){
    const names=new Map(c.candidates.map(r=>[r.number,r.name])),seen=new Set(),summed=new Map();
    const parts=c.partial_town_results;
    if(!Array.isArray(parts)||!parts.length||c.town_results)issue("部分乡镇明细状态无效");
    else {
     for(const tr of parts){
      const st=tr.turnout,rs=tr.candidates;
      if(!tr.name||seen.has(tr.name)||!st||!isCount(st.electorate)||!["ballots","valid","invalid"].every(k=>st[k]===null||isCount(st[k]))||
        (st.ballots!==null&&st.ballots>st.electorate)||(st.valid!==null&&st.valid>st.electorate)||
        (st.ballots!==null&&st.valid!==null&&st.invalid!==null&&st.valid+st.invalid!==st.ballots)||
        !["mirror-votes-official-electorate","electorate-only","official-statistics-only","gazetteer-votes-electorate-conflict"].includes(tr.sourceStatus)||
        (tr.sourceStatus==="gazetteer-votes-electorate-conflict"&&(!splitElectorate||!Array.isArray(rs)))||
        typeof tr.profileSource!=="string"||!tr.profileSource.startsWith("https://")||
        (rs!==null&&(!Array.isArray(rs)||rs.length!==names.size||new Set(rs.map(r=>r.number)).size!==names.size||
          rs.some(r=>names.get(r.number)!==r.name||!isCount(r.votes)||r.incumbent!==false)||rs.reduce((n,r)=>n+r.votes,0)!==st.valid||typeof tr.ticketSource!=="string"||!tr.ticketSource.startsWith("https://")))){
       issue("部分乡镇记录无法对账");continue
      }
      seen.add(tr.name);for(const r of rs||[])summed.set(r.number,(summed.get(r.number)||0)+r.votes);
     }
     if(c.candidates.some(r=>(summed.get(r.number)||0)>r.votes)||(t&&["electorate","ballots","valid","invalid"].some(k=>parts.reduce((n,r)=>n+(r.turnout?.[k]||0),0)>t[k])))issue("部分乡镇票数超过场次总计");
     if(splitElectorate){
      const p=c.partial_turnout,sum=k=>parts.reduce((n,r)=>n+(r.turnout?.[k]||0),0);
      if(parts.some(r=>r.sourceStatus!=="gazetteer-votes-electorate-conflict"||r.profileSource!==p.sources?.[0]||r.ticketSource!==c.town_result_source||
        !["ballots","valid","invalid"].every(k=>isCount(r.turnout?.[k])))||
        c.candidates.some(r=>summed.get(r.number)!==r.votes)||["ballots","valid","invalid"].some(k=>sum(k)!==p[k])||sum("electorate")!==p.electorateConflict?.townSum)
       issue("县乡分母冲突证据或逐人乡镇票无法对账");
     }

    }
   }
   if(c.town_results!==undefined){
    const seen=new Set(),summed=new Map();
    const names=new Map(c.candidates.map(r=>[r.number,r.name]));
    if(!Array.isArray(c.town_results)||!c.town_results.length||!t)issue("乡镇明细无有效汇总");
    else {
     for(const town of c.town_results){
      const rs=town.candidates,st=town.turnout;
      if(!town.name||seen.has(town.name)||!Array.isArray(rs)||rs.length!==names.size||new Set(rs.map(r=>r.number)).size!==names.size||!st||
       !["electorate","ballots","valid","invalid"].every(k=>isCount(st[k]))||st.valid+st.invalid!==st.ballots||st.ballots>st.electorate||
       rs.some(r=>names.get(r.number)!==r.name||!isCount(r.votes)||r.incumbent!==false)||rs.reduce((n,r)=>n+r.votes,0)!==st.valid){issue("乡镇票表无法对账");continue}
      if(town.reporting_group){const g=town.reporting_group;if(g.kind!=='joint-administrative-return'||g.source_label!==town.name||typeof g.display_label!=='string'||!g.display_label.includes('合报')||!Array.isArray(g.members)||g.members.length<2||new Set(g.members.map(m=>m.name)).size!==g.members.length||g.members.some(m=>!m.name||!isCount(m.electorate))||g.members.reduce((n,m)=>n+m.electorate,0)!==st.electorate||g.geometry_status!=='unverified'||town.code!==null||!g.source?.startsWith('https://')||!g.rule_source?.startsWith('https://'))issue('共同汇报组原表或地理口径无效');}
      seen.add(town.name);
      for(const r of rs)summed.set(r.number,(summed.get(r.number)||0)+r.votes);
     }
     if(c.candidates.some(r=>summed.get(r.number)!==r.votes)||["electorate","ballots","valid","invalid"].some(k=>c.town_results.reduce((n,r)=>n+(r.turnout?.[k]||0),0)!==t[k]))issue("乡镇合计与场次票表不一致");
    }
   }
  }
  return errors;
 }
 function years(manifest,office){return [...new Set(manifest.contests.filter(c=>c.office===office).map(year))].sort((a,b)=>b-a)}
 function contestsFor(manifest,office,y,electorate='all'){return manifest.contests.filter(c=>c.office===office&&year(c)===Number(y)&&(electorate==='all'||(c.electorate||'unknown')===electorate)).sort(order)}
 function latestForMap(contests){
  // Latest only for a given historical district; do not use this list for event totals.
  const seen=new Set();
  return [...contests].sort(order).filter(c=>{const k=JSON.stringify([c.office,c.county,c.electorate,c.district]);if(seen.has(k))return false;seen.add(k);return true});
 }
 function candidateRows(contest){
  if(contest.status!=="district-results"||!Array.isArray(contest.candidates)||!contest.candidates.length)return null;
  const valid=contest.turnout?.valid??contest.candidates.reduce((n,r)=>n+r.votes,0);
  return [...contest.candidates].sort((a,b)=>b.votes-a.votes||(a.number??Number.MAX_SAFE_INTEGER)-(b.number??Number.MAX_SAFE_INTEGER)||a.name.localeCompare(b.name)).map(r=>({...r,share:valid>0?r.votes/valid*100:null}));
 }
 // A partial source is not an independently certified aggregate. Preserve its
 // reported counts with explicit field labels, but do not combine provisional
 // statistics into an ordinary turnout or valid-ballot percentage.
 function overviewData(batch,town=null){
  const selectedRows=batch.map(c=>candidateRows(town?{...c,candidates:town.candidates,turnout:town.turnout}:c));
  const summary=batch.length===1&&!town?batch[0].citywide_summary:null;
  const stats=batch.map(c=>town?town.turnout:(c.turnout||c.partial_turnout||summary));
  const pending=batch.map(c=>town?town.sourceStatus==='mirror-votes-official-electorate':!c.turnout&&['secondary-conflict-pending','secondary-primary-pending','reported-electorate-ballots-only','reported-electorate-only','secondary-derived-valid-primary-pending'].includes(c.partial_turnout?.status));
  const sum=k=>stats.length&&stats.every(x=>isCount(x?.[k]))?stats.reduce((v,x)=>v+x[k],0):null;
  const fields={electorate:'registeredVoters',ballots:'ballotsCast',valid:'validVotes',invalid:'invalidVotes'},partial={},values={};
  for(const [key,name] of Object.entries(fields)){
   values[name]=sum(key);
   const provisional=stats.filter((x,i)=>pending[i]&&isCount(x?.[key])&&(!town||key!=='electorate')).length;
   if(provisional)partial[name]=provisional+'场统计含待核来源；非正式完整统计';
  }
  const {registeredVoters,ballotsCast,validVotes,invalidVotes}=values;
  const rate=registeredVoters>0&&isCount(ballotsCast)&&ballotsCast<=registeredVoters?ballotsCast/registeredVoters*100:null;
  const reported=batch.length===1?stats[0]?.reportedTurnoutPercent:null;
  let turnout=rate;
  if(rate===null&&Number.isFinite(reported)&&reported>=0&&reported<=100){
   if(pending[0])partial.turnout='报道投票率 '+reported.toFixed(2)+'%；原表待核，不作为核实比例';
   else {turnout=reported;}
  }
  if(partial.registeredVoters||partial.ballotsCast)partial.turnout=partial.turnout||'含待核统计，不计算核实汇总投票率';
  if(partial.validVotes||partial.ballotsCast||partial.invalidVotes)partial.validRate='含待核统计，不计算核实汇总有效率';
  if(partial.turnout)turnout=null;
  const complete=batch.length>0&&selectedRows.every(Boolean),all=selectedRows.flatMap(x=>x||[]);
  const overview={...values,partial,accumulated:batch.length>1,hidePeopleMetrics:!!town,peopleComparison:!town,turnout,candidateCount:complete?all.length:summary?.candidateCounts?.candidates??null,electedCount:complete?all.filter(r=>r.elected).length:summary?.candidateCounts?.elected??null};
  return {stats,complete,all,overview,summary};
 }
 function coverage(manifest,office){
  const c=manifest.contests.filter(x=>x.office===office);
  return {catalogCoverage:manifest.catalogCoverage[office]??"unverified",knownContests:c.length,districtResults:c.filter(x=>x.status==="district-results").length,pendingResults:c.filter(x=>x.status==="catalog-only").length};
 }
 function mapStatus(contests,regionKey,catalogComplete=false){
  const c=latestForMap(contests).find(x=>JSON.stringify([x.office,x.county,x.electorate,x.district])===regionKey);
  if(!c)return catalogComplete?"not-held":"unverified";
  return c.status==="district-results"?"results":"missing";
 }
 function recordCoverage(c){
  const rows=c.candidates||[],valid=c.status==='district-results';
  const field=(key,check)=>({checked:rows.filter(r=>check(r[key],r)).length,expected:rows.length});
  const tickets=valid?'verified':'pending',turnout=c.turnout?'verified':'pending';
  const town=c.office==='township'?'na':c.town_results?.length?'verified':'pending';
  return {id:c.id,office:c.office,year:year(c),date:c.date,county:c.county,district:c.district,
   source:c.source_url,catalogSourceType:c.catalogSourceType||'official-index',resultSource:c.result_source||null,turnoutSource:c.turnout_source||null,townSource:c.town_result_source||null,
   sourceReview:valid&&(c.result_source_status==='secondary-primary-pending'||(!/^https:\/\/(?:[^/]+\.)?gov\.tw\//.test(c.result_source||'')&&!hsinchuRegisterReprint(c)&&!verifiedShoufengArchivedReturn(c)))?'pending':'na',
   status:c.partial_turnout?.status==='electorate-conflict-ballots-verified'?'conflict':tickets==='pending'?'missing':turnout==='pending'?'partial':'core',tickets,turnout,town,
   ...(c.partial_candidate_returns?.rows?.length?{partialRoster:{count:c.partial_candidate_returns.rows.length,expected:c.partial_candidate_returns.expectedCandidates,complete:!!c.partial_candidate_returns.rosterComplete,...(c.winner_roster_evidence?{winnerListVerified:true}:{}),knownWinners:c.partial_candidate_returns.rows.filter(r=>r.elected===true).length,source:c.partial_candidate_returns.rows[0]?.source||null}}:{}),
   ...(c.partial_turnout||c.citywide_summary?.ballots===null?{partialTurnout:true}:{}),
   ...(c.partial_turnout?.status==='electorate-conflict-ballots-verified'?{electorateConflict:c.partial_turnout.electorateConflict,partialTownVoteRecords:(c.partial_town_results??[]).reduce((n,r)=>n+(r.candidates??[]).length,0)}:{}),
   ...(c.citywide_summary?{citywideSummary:{complete:c.citywide_summary.ballots!==null,source:c.citywide_summary.sources[0].source,scope:c.citywide_summary.scope}}:{}),
   towns:c.town_results?.length||0,number:field('number',v=>isCount(v)&&v>0),gender:field('gender',v=>v==='男'||v==='女'),
   incumbent:field('incumbent',v=>typeof v==='boolean'),
   party:field('party',(v,r)=>!!v&&v!=='政党资料缺失'&&!['historical-membership-only','secondary-by-election-nomination-crosschecked-primary-pending'].includes(r.party_source_status))};
 }
 function coverageStats(records){
  const measure=k=>({checked:records.filter(r=>r[k]==='verified').length,expected:records.filter(r=>r[k]!=='na').length});
  const field=k=>({checked:records.reduce((n,r)=>n+r[k].checked,0),expected:records.reduce((n,r)=>n+r[k].expected,0)});
  return {known:records.length,tickets:measure('tickets'),turnout:measure('turnout'),town:measure('town'),
   sourceReviewPending:records.filter(r=>r.sourceReview==='pending').length,
   partialRoster:{contests:records.filter(r=>r.partialRoster).length,candidates:records.reduce((n,r)=>n+(r.partialRoster?.count||0),0),knownWinners:records.reduce((n,r)=>n+(r.partialRoster?.knownWinners||0),0),completeRosters:records.filter(r=>r.partialRoster?.complete).length},
   partialTurnoutContests:records.filter(r=>r.partialTurnout).length,
   ...(records.some(r=>r.electorateConflict)?{electorateConflictContests:records.filter(r=>r.electorateConflict).length,partialTownVoteRecords:records.reduce((n,r)=>n+(r.partialTownVoteRecords??0),0)}:{}),
   citywideSummaries:{complete:records.filter(r=>r.citywideSummary?.complete).length,partial:records.filter(r=>r.citywideSummary&&!r.citywideSummary.complete).length},
   townRecords:records.reduce((n,r)=>n+r.towns,0),number:field('number'),gender:field('gender'),incumbent:field('incumbent'),party:field('party'),
   pendingTasks:records.reduce((n,r)=>n+(r.tickets==='pending'?1:(r.turnout==='pending')+(r.town==='pending')+(r.sourceReview==='pending')+['number','gender','incumbent','party'].filter(k=>r[k].checked<r[k].expected).length),0)};
 }
 function completeness(manifest){
  const errors=validate(manifest);if(errors.length)throw Error('补选评价：'+errors.join('；'));
  const records=manifest.contests.map(recordCoverage).sort(order);
  const sources=Object.entries(manifest.sourceCatalogs||{}).map(([subject,s])=>({subject,...s}));
  const tasks=records.flatMap(r=>{
   const fields=r.tickets==='pending'?[['tickets',1]]:[
    ...(r.sourceReview==='pending'?[['primary-source',2]]:[]),...(r.turnout==='pending'?[['turnout',2]]:[]),...(r.town==='pending'?[['town',3]]:[]),
    ...['number','party','gender','incumbent'].filter(k=>r[k].checked<r[k].expected).map(k=>[k,4])];
   return fields.map(([field,priority])=>({id:r.id,office:r.office,date:r.date,county:r.county,district:r.district,field,priority,source:r.resultSource||r.source}));
  }).sort((a,b)=>a.priority-b.priority||order(a,b));
  return {schemaVersion:1,nature:'by-election',source:'assets/history-by-elections.json',updated:manifest.updated,
   catalog:{universe:'unknown',sources,supplemental:records.filter(r=>r.catalogSourceType==='supplemental-official-return').length,coverage:manifest.catalogCoverage},
   total:coverageStats(records),offices:Object.fromEntries(offices.map(o=>[o,coverageStats(records.filter(r=>r.office===o))])),records,tasks};
 }
 function coverageSelection(report,{office='',year:y='',county='',status=''}={}){
  const countyAliases={'臺':'台','縣':'县','蘭':'兰','東':'东','園':'园','蓮':'莲','雲':'云','連':'连','門':'门','義':'义','龍':'龙'};
  const key=s=>String(s||'').replace(/[臺縣蘭東園蓮雲連門義龍]/g,c=>countyAliases[c]).trim();
  const scope=report.records.filter(r=>(!office||r.office===office)&&(!y||r.year===Number(y))&&(!county||key(r.county).includes(key(county))));
  const records=scope.filter(r=>!status||status==='gaps'&&(r.status!=='core'||r.town==='pending'||r.sourceReview==='pending'||['number','gender','incumbent','party'].some(k=>r[k].checked<r[k].expected))||r.status===status);
  return {catalogStatus:scope.length?'recorded':'unverified',stats:coverageStats(scope),records};
 }
 // Election and source version are explicit; no name-only reuse across contests.
 const villageReferenceCases=Object.freeze({
  "by:township:2020-07-11:屏东县:崁頂鄉":Object.freeze({"county":"10013","date":"2020-07-11","office":"township","ballot":"regional","version":"2019 年 11 月 21 日版","count":8,"scopeTowns":{"崁頂鄉":["10013180",8]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2020-07-11-kanding-village-results.json","file":"assets/by-election-village-reference/2019-11-21/10013-kanding.json","sha256":"19ec89e7e6c59a729279f96636a836aaa4772fb2b6b0b692f2baf58538a69b70"}),
  "by:township:2020-08-22:屏东县:恆春鎮":Object.freeze({"county":"10013","date":"2020-08-22","office":"township","ballot":"regional","version":"2019 年 11 月 21 日版","count":17,"scopeTowns":{"恆春鎮":["10013040",17]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2020-08-22-hengchun-village-results.json","file":"assets/by-election-village-reference/2019-11-21/10013-hengchun.json","sha256":"a98ce362f0f201086edec33afe774da16290e683805bbde4e4a9794672f6ae5b"}),
  "by:legislative:2019-01-27:台中市:5": Object.freeze({"date":"2019-01-27","office":"legislative","ballot":"regional","county":"66000","version":"2019 年 11 月 21 日版","count":78,"scopeTowns":{"北屯區":["66000080",42],"北區":["66000050",36]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2019-01-27-taichung-d5-verified-village-results.json","file":"assets/by-election-village-reference/2019-11-21/66000-taichung-d5.json","sha256":"eaee9cbc61b3e193df99dbfe45f2d276cc2f4ea3c06c213e6c37d17ffa7e7e8b"}),
  "by:legislative:2006-03-11:嘉义市:all": Object.freeze({"date":"2006-03-11","office":"legislative","ballot":"regional","county":"10020","version":"2006 年 2 月调整前旧制图资（排除受影响里）","count":103,"returnCount":108,"scopeTowns":{"東區":["10020010",49],"西區":["10020020",54]},"bindOfficialVillageCode":true,"tableOnlyVillages":[["東區","建國里","10020010012"],["西區","大業里","10020020033"],["東區","東山里","10020010022"],["東區","龍山里","10020010030"],["東區","神農里","10020010032"]],"returnPublicationStatus":"official-cec-workbook-village-results","returns":"assets/historical-by-election-returns/2006-chiayi-city-village-results.json","file":"assets/by-election-village-reference/chiayi-pre201002/10020-2006-scope-safe.json","sha256":"f8ddb468f577a9da584aab0414bbf55e8ade1d6735fc04242d46e9551b6b9795","sourceLabel":"运研所旧制村里图（开放镜像）","sourceUrl":"https://github.com/g0v/twgeojson/blob/85212c5cff73b706730e624024120b134c15f861/json/twVillage1982.topo.json"}),
  "by:mayor:2020-08-15:高雄市:all": Object.freeze({"date":"2020-08-15","office":"mayor","ballot":"regional","county":"64000","version":"2019 年 11 月 21 日版","count":891,"scopeTowns":{"田寮區":["64000220",10],"阿蓮區":["64000230",12],"永安區":["64000270",6],"旗山區":["64000300",21],"美濃區":["64000310",19],"六龜區":["64000320",12],"甲仙區":["64000330",7],"杉林區":["64000340",8],"內門區":["64000350",18],"茂林區":["64000360",3],"桃源區":["64000370",8],"那瑪夏區":["64000380",3],"鹽埕區":["64000010",21],"鼓山區":["64000020",38],"左營區":["64000030",39],"楠梓區":["64000040",37],"三民區":["64000050",86],"新興區":["64000060",32],"前金區":["64000070",20],"苓雅區":["64000080",69],"前鎮區":["64000090",59],"旗津區":["64000100",13],"小港區":["64000110",38],"鳳山區":["64000120",76],"林園區":["64000130",24],"大寮區":["64000140",25],"大樹區":["64000150",18],"大社區":["64000160",9],"仁武區":["64000170",16],"鳥松區":["64000180",7],"岡山區":["64000190",33],"橋頭區":["64000200",17],"燕巢區":["64000210",11],"路竹區":["64000240",20],"湖內區":["64000250",14],"茄萣區":["64000260",15],"彌陀區":["64000280",12],"梓官區":["64000290",15]},"bindOfficialVillageCode":true,"partialCoverage":false,"returnPublicationStatus":"official-cec-database-village-results","returns":"assets/historical-by-election-returns/2020-08-15-kaohsiung-village-partial.json","file":"assets/by-election-village-reference/2019-11-21/64000-kaohsiung-2020-mayor.json","sha256":"1c95ea01ad292746e11f92c427e2d1c044f274abd6175a40834e66eb3e9e0619","sourceLabel":"内政部村里界图（历史参考）","sourceUrl":"https://data.gov.tw/dataset/7438"}),
  "by:township:2023-10-21:桃園市:復興區": Object.freeze({"date":"2023-10-21","office":"township","ballot":"regional","county":"68000","version":"2023 年 9 月 28 日版","count":10,"scopeTowns":{"復興區":["68000130",10]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2023-10-21-fuxing-village-results.json","file":"assets/by-election-village-reference/2023-09-28/68000-fuxing-local.json","sha256":"4489625a1cbf69ec363d2aa6c7272f8d9d972b58e42af57bfdd3f98dd3fa48cd"}),
  "by:township:2023-06-18:花蓮县:富里鄉": Object.freeze({"date":"2023-06-18","office":"township","ballot":"regional","county":"10015","version":"2022 年 11 月 18 日版","count":13,"scopeTowns":{"富里鄉":["10015100",13]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2023-06-18-fuli-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10015-fuli-local.json","sha256":"f33c50cc1aa8c8937f6b1ca07d72754ca4cdef4bdab098c1588e97bbbe68afd4"}),
  "by:township:2023-08-05:彰化县:北斗鎮": Object.freeze({"date":"2023-08-05","office":"township","ballot":"regional","county":"10007","version":"2022 年 11 月 18 日版","count":15,"scopeTowns":{"北斗鎮":["10007190",15]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2023-08-05-beidou-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10007-beidou-local.json","sha256":"fb941da4cc05c6218ec7351bdc7a8ee3fa7d123729706896f7a4059a105f0632"}),
  "by:township:2025-01-11:屏东县:新埤鄉": Object.freeze({"date":"2025-01-11","office":"township","ballot":"regional","county":"10013","version":"2022 年 11 月 18 日版","count":7,"scopeTowns":{"新埤鄉":["10013150",7]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2025-01-11-xinpi-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10013-xinpi-local.json","sha256":"9cb202d7746849f249fe5359b48f9a2ac3b15e163f0959d50c3a679e5a042748"}),
  "by:council:2024-04-13:台中市:15": Object.freeze({"date":"2024-04-13","office":"council","ballot":"plains","county":"66000","version":"2022 年 11 月 18 日版","count":2,"scopeTowns":{"大肚區":["66000240",1],"南區":["66000030",1]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-taichung-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/66000-taichung-2024-25.json","sha256":"bdd255f46c33081eeec88772f4faab6df1fae8b37a76898c1417df89fcca90d8","partialCoverage":true}),
  "by:township:2024-04-13:云林县:麥寮鄉": Object.freeze({"date":"2024-04-13","office":"township","ballot":"regional","county":"10009","version":"2022 年 11 月 18 日版","count":13,"scopeTowns":{"麥寮鄉":["10009130",13]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-mailiao-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10009-mailiao-2024-25.json","sha256":"8347a2a42360624653464f16084aacb62bcdf8490e5753e8893964725a4079be"}),
  "by:township:2025-01-18:南投县:草屯鎮": Object.freeze({"date":"2025-01-18","office":"township","ballot":"regional","county":"10008","version":"2022 年 11 月 18 日版","count":27,"scopeTowns":{"草屯鎮":["10008030",27]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2025-01-18-caotun-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10008-caotun-2024-25.json","sha256":"b12087f078d748cc65927d8f6e98b13b0968cbc5b93ea57b392b686b93191f99"}),
  "by:council:2024-04-13:宜兰县:4": Object.freeze({"date":"2024-04-13","office":"council","ballot":"regional","county":"10002","version":"2022 年 11 月 18 日版","count":16,"scopeTowns":{"員山鄉":["10002070",16]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-yilan-council-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10002070-yilan.json","sha256":"c40208a2c6eccb1d44187172f803384f8fea719000b8ec06bd61be27b54ef94f"}),
  "by:council:2024-06-01:新竹县:7": Object.freeze({"date":"2024-06-01","office":"council","ballot":"regional","county":"10004","version":"2022 年 11 月 18 日版","count":12,"scopeTowns":{"芎林鄉":["10004070",12]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-06-01-hsinchu-council-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10004070-hsinchu.json","sha256":"45c2a612a6a483bbc5ef0eb5bb60ba1a1ccf1fcbebf89be2297f04a2081dec6c"}),
  "by:council:2020-09-05:澎湖县:3": Object.freeze({"county":"10016","date":"2020-09-05","office":"council","ballot":"regional","version":"2019 年 11 月 21 日版","count":15,"scopeTowns":{"白沙鄉":["10016030",15]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2020-09-05-baisha-village-results.json","file":"assets/by-election-village-reference/2019-11-21/10016030-baisha.json","sha256":"6b6a1b042606f1894590d36c13722f41595af874e29e7325ffab66f2170f9a14"}),
  "by:council:2008-04-12:澎湖县:3": Object.freeze({"date":"2008-04-12","office":"council","ballot":"regional","county":"10016","version":"2015 年 10 月 01 日版","count":15,"scopeTowns":{"白沙鄉":["10016030",15]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2008-04-12-baisha-verified-village-results.json","file":"assets/by-election-village-reference/2015-10-01/10016030-baisha.json","sha256":"c84eb209eb78eb8a69d536fa328be73fd429c2ee2a9e9b71394152d173f030d7"}),
  "by:township:2024-07-27:屏东县:長治鄉": Object.freeze({"date":"2024-07-27","office":"township","ballot":"regional","county":"10013","version":"2022 年 11 月 18 日版","count":16,"scopeTowns":{"長治鄉":["10013060",16]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-07-27-changzhi-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10013060-changzhi.json","sha256":"00995dd43046f97b96fb78d537f527c0aa30ec5fad23c133035a3cec900f6407"}),
  "by:township:2024-04-13:苗栗县:苗栗市": Object.freeze({"date":"2024-04-13","office":"township","ballot":"regional","county":"10005","version":"2022 年 11 月 18 日版","count":28,"scopeTowns":{"苗栗市":["10005010",28]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-miaoli-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10005010-miaoli.json","sha256":"bca512738e2b0c495aab774faa5fe42f9e1246403875d2db3b362edb86bb9416"}),
  "by:township:2024-04-13:云林县:虎尾鎮": Object.freeze({"date":"2024-04-13","office":"township","ballot":"regional","county":"10009","version":"2022 年 11 月 18 日版","count":29,"scopeTowns":{"虎尾鎮":["10009030",29]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-huwei-verified-village-results.json","file":"assets/by-election-village-reference/2022-11-18/10009030-huwei.json","sha256":"f2fa72b1a6bf6994fd4154732233d6bf9e82b5673d370d2a5fd76715fb18c2cc"}),
  "by:township:2024-04-13:台东县:大武鄉": Object.freeze({"county":"10014","date":"2024-04-13","office":"township","ballot":"regional","version":"2022 年 11 月 18 日版","count":5,"scopeTowns":{"大武鄉":["10014100",5]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-04-13-dawu-village-results.json","file":"assets/by-election-village-reference/2022-11118/10014-dawu.json","sha256":"6f99a2549dd13b0697541ca3c44a086eec415efe40028690a2b7c839ff012162"}),
  "by:township:2025-02-15:台东县:兰嶼鄉": Object.freeze({"county":"10014","date":"2025-02-15","office":"township","ballot":"regional","version":"2022 年 11 月 18 日版","count":4,"scopeTowns":{"蘭嶼鄉":["10014160",4]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2025-02-15-lanyu-village-results.json","file":"assets/by-election-village-reference/2022-11118/10014-lanyu.json","sha256":"2e504af33fcd396aee748b24be81358ee6a522c6124942f5ff5f5acf485baeaf"}),
  "by:council:2024-06-01:台东县:16": Object.freeze({"county":"10014","date":"2024-06-01","office":"council","ballot":"mountain","version":"2022 年 11 月 18 日版","count":4,"scopeTowns":{"蘭嶼鄉":["10014160",4]},"bindOfficialVillageCode":true,"returns":"assets/historical-by-election-returns/2024-06-01-lanyu-village-results.json","file":"assets/by-election-village-reference/2022-11118/10014-lanyu.json","sha256":"2e504af33fcd396aee748b24be81358ee6a522c6124942f5ff5f5acf485baeaf"}),
  'by:legislative:2010-01-09:台东县:all': Object.freeze({county:'10014',date:'2010-01-09',version:'2011 年 12 月版',count:110,scopeTowns:Object.freeze({"卑南鄉":["10014040",13],"大武鄉":["10014100",3],"太麻里鄉":["10014090",9],"成功鎮":["10014020",5],"東河鄉":["10014070",7],"池上鄉":["10014060",6],"綠島鄉":["10014110",3],"臺東市":["10014010",46],"長濱鄉":["10014080",4],"關山鎮":["10014030",7],"鹿野鄉":["10014050",7]}),unmappedReferenceCount:37,withheldSourceRows:Object.freeze([69,70,71,72,122,125,143,144,159,164,165,166,167,168]),returns:'assets/historical-by-election-returns/2010-01-09-taitung-village-results.json',file:'assets/by-election-village-reference/2011-10012/10014.json',sha256:'5af474584952377b8d015bbc15740a1c112eb10491836bf2911103dcc870d381'}),
  'by:legislative:2010-02-27:花蓮县:all': Object.freeze({county:'10015',date:'2010-02-27',version:'2011 年 12 月版',count:171,scopeTowns:Object.freeze({"光復鄉":["10015070",14],"卓溪鄉":["10015130",6],"吉安鄉":["10015050",18],"壽豐鄉":["10015060",15],"富里鄉":["10015100",13],"新城鄉":["10015040",8],"玉里鎮":["10015030",15],"瑞穗鄉":["10015090",11],"秀林鄉":["10015110",9],"花蓮市":["10015010",39],"萬榮鄉":["10015120",6],"豐濱鄉":["10015080",5],"鳳林鎮":["10015020",12]}),withheldVillages:Object.freeze([["花蓮市","民族里","10015010003"],["花蓮市","主睦里","10015010005"],["花蓮市","民治里","10015010011"],["花蓮市","主義里","10015010012"],["花蓮市","民主里","10015010027"],["花蓮市","民權里","10015010035"]].map(Object.freeze)),combinedStations:Object.freeze(['022','023','029']),returns:'assets/historical-by-election-returns/2010-hualien-village-results.json',file:'assets/by-election-village-reference/2011-10012/10015.json',sha256:'f2365a824324184f77975587d366eccf0fca5c3758519e220475bed9c0957dc1'}),
  'by:legislative:2010-02-27:新竹县:all': Object.freeze({county:'10004',date:'2010-02-27',version:'2011 年 12 月版',count:184,scopeTowns:Object.freeze({"竹北市":["10004010",26],"竹東鎮":["10004020",23],"新埔鎮":["10004030",19],"關西鎮":["10004040",21],"湖口鄉":["10004050",20],"新豐鄉":["10004060",17],"芎林鄉":["10004070",12],"橫山鄉":["10004080",11],"北埔鄉":["10004090",8],"寶山鄉":["10004100",10],"峨眉鄉":["10004110",6],"尖石鄉":["10004120",7],"五峰鄉":["10004130",4]}), withheldVillages:Object.freeze([['竹東鎮','上舘里','10004020006'],['竹東鎮','鷄林里','10004020012'],['北埔鄉','水磜村','10004090004']].map(Object.freeze)),heldStations:Object.freeze(['083','084','085','086','087','088','103','104','105','310']),returns:'assets/historical-by-election-returns/2010-hsinchu-county-village-results.json',file:'assets/by-election-village-reference/2011-10012/10004.json',sha256:'a1df1f286da4488792c09a18fb8bb0ff94073d3b942fd4ac9546bd333635f3f2'}),
  'by:legislative:2009-12-05:南投县:1': Object.freeze({county:'10008',date:'2009-12-05',version:'2011 年 12 月版',count:117,combinedOnlyTown:'魚池鄉',combinedOnlyVillages:Object.freeze(['共和村','新城村']),combinedOnlyIds:Object.freeze(['10008090007','10008090004']),returns:'assets/historical-by-election-returns/2009-nantou-d1-village-results.json',file:'assets/by-election-village-reference/2011-10012/10008.json',sha256:'c8e73b88b4e7be99de65870f63d2eca5f5466e5a1877e92473fe8db184898f24'}),
  'by:legislative:2015-02-07:屏东县:3': Object.freeze({county:'10013',date:'2015-02-07',version:'2014 年 9 月版',count:148,uncoloredTowns:Object.freeze(['來義鄉','春日鄉','獅子鄉','牡丹鄉']),uncoloredVillageCount:27,scopeTowns:Object.freeze({"東港鎮":Object.freeze(["10013030",23]),"恆春鎮":Object.freeze(["10013040",17]),"新埤鄉":Object.freeze(["10013150",7]),"枋寮鄉":Object.freeze(["10013160",15]),"新園鄉":Object.freeze(["10013170",15]),"崁頂鄉":Object.freeze(["10013180",8]),"林邊鄉":Object.freeze(["10013190",10]),"南州鄉":Object.freeze(["10013200",10]),"佳冬鄉":Object.freeze(["10013210",12]),"琉球鄉":Object.freeze(["10013220",8]),"車城鄉":Object.freeze(["10013230",11]),"滿州鄉":Object.freeze(["10013240",8]),"枋山鄉":Object.freeze(["10013250",4])}),returns:'assets/historical-by-election-returns/2015-pingtung-d3-village-results.json',file:'assets/by-election-village-reference/2015-10309/10013.json',sha256:'68717c1f665b7d69dbeab6fb5c109624d5cfad3bc6d4b650849e5f31afa9ad9a'}),
  'by:legislative:2015-02-07:苗栗县:2': Object.freeze({county:'10005',date:'2015-02-07',version:'2014 年 9 月版',count:140,combinedOnlyTown:'卓蘭鎮',combinedOnlyVillages:Object.freeze(['坪林里','西坪里']),combinedOnlyIds:Object.freeze(['10005070011','10005070005']),returns:'assets/historical-by-election-returns/2015-miaoli-d2-village-results.json',file:'assets/by-election-village-reference/2015-10309/10005.json',sha256:'8aaea5a407f77a6679b816a22cc74f504c1c9f4fd9ed436cb301aa1c429812ec'}),

  'by:legislative:2009-03-14:苗栗县:1': Object.freeze({"county":"10005","date":"2009-03-14","version":"竹南分里前与其余乡镇2011年12月历史图资（分图显示）","count":130,"scopeTowns":{"苑裡鎮":["10005020",25],"通霄鎮":["10005030",24],"後龍鎮":["10005060",23],"銅鑼鄉":["10005100",10],"三義鄉":["10005130",7],"西湖鄉":["10005140",9],"造橋鄉":["10005150",9],"竹南鎮":["10005040",23]},"returns":"assets/historical-by-election-returns/2009-miaoli-d1-village-results.json","file":"assets/by-election-village-reference/miaoli-2009/10005-zoned.json","sha256":"c2ef8d5dc3d16ab16e8f8100843bb60720518e548b0fbac25cd52ae641bcd12d","separateTownReference":{"townId":"10005040","id":"zhunan-historical","title":"竹南镇 · 2010 年分里前","restTitle":"其余七乡镇 · 2011 年参考","mapCodes":{"竹南里":"10005040001","照南里":"10005040002","正南里":"10005040003","新南里":"10005040004","大厝里":"10005040005","營盤里":"10005040006","聖福里":"10005040007","竹興里":"10005040008","龍鳳里":"10005040009","山佳里":"10005040010","中港里":"10005040011","中華里":"10005040012","中英里":"10005040013","中美里":"10005040014","開元里":"10005040015","海口里":"10005040016","港墘里":"10005040017","公館里":"10005040018","大埔里":"10005040019","頂埔里":"10005040020","崎頂里":"10005040021","公義里":"10005040022","佳興里":"10005040023"}}}),

  "by:legislative:2010-01-09:台中县:3": Object.freeze({"county":"10006","date":"2010-01-09","version":"2011 年 12 月版","count":64,"returns":"assets/historical-by-election-returns/2010-01-09-taichung-county-d3-village-results.json","file":"assets/by-election-village-reference/2011-10012/10006.json","sha256":"a0218e55929083a5c44fe48ce9f0f1b7c5f58f0453dc91a3f56105d75ee109ad","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2009-03-28:台北市:6": Object.freeze({"county":"63000","date":"2009-03-28","version":"2011 年 12 月版","count":53,"returns":"assets/historical-by-election-returns/2009-03-28-taipei-d6-village-results.json","file":"assets/by-election-village-reference/2011-10012/63000.json","sha256":"f3b9b945177f35df4f1c886c9393decc85b61b823b82a4358ef8719ab7181620","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2010-01-09:桃園县:2": Object.freeze({"county":"10003","date":"2010-01-09","version":"2011 年 12 月版","count":93,"scopeTowns":{"楊梅鎮":["10003040",29],"大園鄉":["10003060",18],"新屋鄉":["10003110",23],"觀音鄉":["10003120",23]},"bindOfficialVillageCode":true,"partialCoverage":true,"returns":"assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json","file":"assets/by-election-village-reference/2011-10012/10003-d2-2010-01-09.json","sha256":"4b581a961efe2cc94c50ffa4ac4662e6eb8795d58df524f7c3e089978ce0854b","sourceLabel":"内政部村里界图（2011 年 12 月参考）","sourceUrl":"https://data.gov.tw/dataset/7438"}),
  "by:legislative:2010-02-27:桃園县:3": Object.freeze({"county":"10003","date":"2010-02-27","version":"2011 年 12 月版","count":73,"returns":"assets/historical-by-election-returns/2010-taoyuan-d3-village-results.json","file":"assets/by-election-village-reference/2011-10012/10003.json","sha256":"a4c2fa20434916c7de476c47ab9fdbeddc2826de3658a665518788dcf2adeece","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2009-09-26:云林县:2": Object.freeze({"county":"10009","date":"2009-09-26","version":"2011 年 12 月版","count":178,"returns":"assets/historical-by-election-returns/2009-yunlin-d2-village-results.json","file":"assets/by-election-village-reference/2011-10012/10009.json","sha256":"c38e3010c14bca5347ce2964b057e6f92b4a77d6aa0718105efc335b51f9501c","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2010-02-27:嘉義县:2": Object.freeze({"county":"10010","date":"2010-02-27","version":"2011 年 12 月版","count":178,"returns":"assets/historical-by-election-returns/2010-chiayi-d2-village-results.json","file":"assets/by-election-village-reference/2011-10012/10010.json","sha256":"d4e9abf2252c824d6a4c4fb813d623bb94e21888926a4472e8f7a8f45b4c2792","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2013-01-26:台中市:2": Object.freeze({"county":"66000","date":"2013-01-26","version":"2011 年 12 月版","count":92,"returns":"assets/historical-by-election-returns/2013-taichung-d2-village-results.json","file":"assets/by-election-village-reference/2011-10012/66000.json","sha256":"245f249580007514ae4040a9e4e03fc14cd0602091fe53b42b49628ca563ed6c","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2011-03-05:台南市:4": Object.freeze({"county":"67000","date":"2011-03-05","version":"2011 年 12 月版","count":99,"returns":"assets/historical-by-election-returns/2011-tainan-d4-village-results.json","file":"assets/by-election-village-reference/2011-10012/67000.json","sha256":"6f1292e78daffc900fe773fba6a8fd2701f30ff54fa4f28269c4b1d421b4faa4","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2011-03-05:高雄市:4": Object.freeze({"county":"64000","date":"2011-03-05","version":"2011 年 12 月版","count":72,"returns":"assets/historical-by-election-returns/2011-kaohsiung-d4-village-results.json","file":"assets/by-election-village-reference/2011-10012/64000.json","sha256":"286ebf90ced047ab3420304ebd0da067cae91f218abc8152a88e78547bc541f3","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2015-02-07:彰化县:4": Object.freeze({"county":"10007","date":"2015-02-07","version":"2014 年 9 月版","count":164,"returns":"assets/historical-by-election-returns/2015-changhua-d4-village-results.json","file":"assets/by-election-village-reference/2015-10309/10007.json","sha256":"0ef2d4a968a98202e20ffe61a283417214ef5708d8519766292d592479d8193e","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2015-02-07:台中市:6": Object.freeze({"county":"66000","date":"2015-02-07","version":"2014 年 9 月版","count":72,"returns":"assets/historical-by-election-returns/2015-taichung-d6-village-results.json","file":"assets/by-election-village-reference/2015-10309/66000.json","sha256":"3ef79a2f76d6d8d71c3b97a7bc5a616b0ac0619394096908ec7b79e49c96e7dc","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  "by:legislative:2015-02-07:南投县:2": Object.freeze({"county":"10008","date":"2015-02-07","version":"2014 年 9 月版","count":142,"returns":"assets/historical-by-election-returns/2015-nantou-d2-village-results.json","file":"assets/by-election-village-reference/2015-10309/10008.json","sha256":"c8b0a986c11c617131148fbe80fbdb67277e8c5fe1947e54fce5dea357e473f8","sourceLabel":"内政部统计地理资讯平台","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482"}),
  'by:legislative:2019-03-16:新北市:3': Object.freeze({county:'65000',date:'2019-03-16',version:'2018 年版',count:103,returns:'assets/historical-by-election-returns/2019-new-taipei-d3-village-results.json',file:'assets/by-election-village-reference/2019-107/65000.json',sha256:'17698c4d3c260054caf68577cb6eee358b6899479bcd340e43cfe876dd3b061b'}),
  'by:legislative:2019-03-16:彰化县:1': Object.freeze({county:'10007',date:'2019-03-16',version:'2018 年版',count:119,returns:'assets/historical-by-election-returns/2019-changhua-d1-village-results.json',file:'assets/by-election-village-reference/2019-107/10007.json',sha256:'79e620ea47d07e2a1f9058f283505fd2691da1c6b1a4c15caab80b39f6a959e3'}),
  'by:legislative:2019-01-27:台北市:2': Object.freeze({county:'63000',date:'2019-01-27',version:'2018 年版',count:63,returns:'assets/historical-by-election-returns/2019-taipei-d2-village-results.json',file:'assets/by-election-village-reference/2019-107/63000.json',sha256:'473cea7fc905f179ee1a11ad716527d00bdcc3ab3306d7a105aac28a705ee398'}),
  'by:legislative:2019-03-16:金门县:all': Object.freeze({county:'09020',date:'2019-03-16',version:'2018 年版',count:37,insetTown:'09020060',returns:'assets/historical-by-election-returns/2019-kinmen-village-results.json',file:'assets/by-election-village-reference/09020.json',sha256:'f1ff27370103833a3268bdbb9e5047804b6ab999099a54fe3aeb8e6a52cc7c9e'}),
  'by:legislative:2019-03-16:台南市:2': Object.freeze({county:'67000',date:'2019-03-16',version:'2018 年版',count:179,returns:'assets/historical-by-election-returns/2019-tainan-d2-village-results.json',file:'assets/by-election-village-reference/67000.json',sha256:'6b39b0cdb1d1d9f587854b7f287a4feaa522db843528aa30f3a570612e5f593e'}),
  'by:legislative:2023-01-08:台北市:3': Object.freeze({county:'63000',date:'2023-01-08',version:'2022-11-18',count:62,returns:'assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json',file:'assets/by-election-village-reference/63000.json',sha256:'72ba85a501f8406c3d69863e771cf3582dbc7db0dfa0c9515ebb44c455ad1bed'}),
  'by:legislative:2023-03-04:南投县:2': Object.freeze({county:'10008',date:'2023-03-04',version:'2022-11-18',count:143,returns:'assets/historical-by-election-returns/2023-nantou-d2-village-results.json',file:'assets/by-election-village-reference/10008.json',sha256:'fd5dcbe75a67f3b03abf8485bb1b0c6756414af6c185870b2001e821fcf6d23f'}),
  'by:legislative:2022-01-09:台中市:2': Object.freeze({county:'66000',date:'2022-01-09',version:'2021 年版',count:90,returns:'assets/historical-by-election-returns/2022-taichung-d2-village-results.json',file:'assets/by-election-village-reference/66000.json',sha256:'b8d061a12e1f7b85ea1caa9b165a0e8966c44bbda15311351f731226772ba5b8'})
 });
 function villageReferenceIds(){return Object.keys(villageReferenceCases)}
 function villageReference(id){return Object.hasOwn(villageReferenceCases,id)?villageReferenceCases[id]:null}
 // Wuqiu has its own scale only when both groups are visible; votes stay pooled once.
 function villageReferencePanels(contestId,rows){
  const reference=villageReference(contestId), local=reference?.separateTownReference;
  if(local){const a=rows.filter(r=>r.shape.townId===local.townId),b=rows.filter(r=>r.shape.townId!==local.townId);return [{id:'main',title:local.restTitle,rows:b},{id:local.id,title:local.title,rows:a}].filter(p=>p.rows.length);}
  const town=reference?.insetTown;
  if(!town)return [{id:'main',rows}];
  const island=rows.filter(r=>r.shape.townId===town),main=rows.filter(r=>r.shape.townId!==town);
  return main.length&&island.length?[{id:'main',title:'金门其余乡镇',rows:main},{id:'wuqiu',title:'乌坵乡（独立比例尺）',rows:island}]:[{id:'main',rows}];
 }
 function villageReferenceRows(data,features){
  const m=villageReference(data?.contestId);
  if(!m||data.date!==m.date||data.office!==(m.office||'legislative')||data.nature!=='by-election'||data.ballot!==(m.ballot||'regional')||data.mapRenderable!==false||
   (m.returnPublicationStatus&&data.publicationStatus!==m.returnPublicationStatus)||
   ((m.combinedOnlyTown||m.uncoloredTowns||m.withheldVillages||m.withheldSourceRows)&&data.publicationStatus!=='official-form8-partial-village-results')||
   !Array.isArray(data.units)||data.units.length!==(m.returnCount??m.count)||!Array.isArray(features)||features.length!==m.count||!Array.isArray(data.ballotOrder)||!data.ballotOrder.length)return null;
  const key=(town,village)=>typeof town==='string'&&town&&typeof village==='string'&&village?town.replaceAll('臺','台')+'|'+village.replaceAll('臺','台'):null;
  if(m.uncoloredTowns&&(!Array.isArray(data.groupEvidence?.heldTowns)||data.groupEvidence.heldTowns.length!==m.uncoloredTowns.length||new Set(data.groupEvidence.heldTowns).size!==m.uncoloredTowns.length||m.uncoloredTowns.some(t=>!data.groupEvidence.heldTowns.includes(t))))return null;
  const excludedStations=m.heldStations||m.combinedStations||m.withheldSourceRows;
  if(m.heldStations){
   const g=data.groupEvidence,s=g?.stationIds;
   if(g?.classification!=='unresolved_original_village_labels'||!Array.isArray(s)||s.length!==m.heldStations.length||new Set(s).size!==s.length||!m.heldStations.every(x=>s.includes(x)))return null;
  }
  const counts=new Map();
  const byKey=new Map(),ids=new Set(),combinedOnlyKeys=new Set((m.combinedOnlyVillages||[]).map(n=>key(m.combinedOnlyTown,n)));
  const withheldKeys=new Set((m.withheldVillages||[]).map(([t,n])=>key(t,n))),withheldIds=new Set((m.withheldVillages||[]).map(x=>x[2]));
  const tableOnly=new Map((m.tableOnlyVillages||[]).map(([t,n,id])=>[key(t,n),id]));
  const tableOnlyIds=new Set(tableOnly.values());
  for(const f of features){
   const k=key(f?.town,f?.nameOfficial);
   if(!k||byKey.has(k)||(m.scopeTowns&&(!Object.hasOwn(m.scopeTowns,f.town)||m.scopeTowns[f.town][0]!==f.townId))||combinedOnlyKeys.has(k)||withheldKeys.has(k)||withheldIds.has(f?.id)||tableOnly.has(k)||tableOnlyIds.has(f?.id)||m.combinedOnlyIds?.includes(f?.id)||typeof f.id!=='string'||!f.id.startsWith(m.county)||!/^[0-9]{11}$/.test(f.id)||ids.has(f.id)||f.townId!==f.id.slice(0,8)||
    !Array.isArray(f.box)||f.box.length!==4||!f.box.every(Number.isFinite)||f.box[2]<=f.box[0]||f.box[3]<=f.box[1]||typeof f.d!=='string'||!/^M[MLZ0-9.,\-]+Z$/.test(f.d))return null;
   byKey.set(k,f);ids.add(f.id);counts.set(f.town,(counts.get(f.town)||0)+1);
  }
  if(m.scopeTowns&&Object.entries(m.scopeTowns).some(([t,[,v]])=>counts.get(t)!==v))return null;
  const result=[],unitsSeen=new Set();let withheld=0;
  for(const unit of data.units){
   const k=key(unit?.townNameAsPrinted,unit?.villageNameAsPrinted),shape=byKey.get(k),vv=unit?.ballotVotes,tt=unit?.turnout;
   if(!k||unitsSeen.has(k)||combinedOnlyKeys.has(k)||withheldKeys.has(k)||(excludedStations&&(!Array.isArray(unit.originalRowReferences)||unit.originalRowReferences.some(r=>excludedStations.includes(r?.id))))||!Array.isArray(vv)||vv.length!==data.ballotOrder.length||!vv.every(isCount)||!tt||![tt.electorate,tt.ballots,tt.valid,tt.invalid].every(isCount)||vv.reduce((x,y)=>x+y,0)!==tt.valid||tt.valid+tt.invalid!==tt.ballots||tt.ballots>tt.electorate)return null;
   unitsSeen.add(k);
   if(m.withheldTown&&unit.townNameAsPrinted===m.withheldTown){if(shape)return null;withheld++;continue;}
   if(tableOnly.has(k)){if(shape||unit.villageOfficialCode!==tableOnly.get(k))return null;withheld++;continue;}
   if(shape&&m.separateTownReference?.townId===shape.townId&&m.separateTownReference.mapCodes[unit.villageNameAsPrinted]!==shape.id)return null;
   if(!shape||((m.withheldSourceRows||m.bindOfficialVillageCode)&&unit.villageOfficialCode!==shape.id))return null;
   byKey.delete(k);
   const max=Math.max(...vv);
   result.push({unit,shape,leaders:max>0?vv.flatMap((v,i)=>v===max?[i]:[]):[]});
  }
  return byKey.size||result.length!==m.count||withheld!==((m.returnCount??m.count)-m.count)?null:result;
 }
 const legacyLabelId='by:legislative:2010-01-09:桃園县:2';
 const legacyNameRows=Object.freeze({梅溪里:[121,122],金溪里:[123,124,125],裕成里:[128,129,130],富岡里:[152,153,154],三湖里:[157,158],高山里:[163,164,165]});
 function legacyVillageReportReference(id){return id===legacyLabelId?'assets/historical-by-election-returns/2010-01-09-taoyuan-d2-legacy-label-groups.json':null;}
 function legacyVillageReport(x,contest,independent){
  const id=contest?.id,keys=['electorate','ballots','valid','invalid'];
  if(id!==legacyLabelId||x?.schemaVersion!==1||x.contestId!==id||x.date!==contest.date||x.date!=='2010-01-09'||x.office!=='legislative'||x.scope!=='official-printed-legacy-label-only'||x.townAsPrinted!=='楊梅鎮'||x.unallocated!==true||x.mapRenderable!==false||independent?.contestId!==id||independent.units?.length!==93||
   x.source!=='https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf'||x.sourceSHA256!=='c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e'||
   !Array.isArray(x.rows)||x.rows.length!==6||!Array.isArray(x.ballotOrder)||x.ballotOrder.length!==3||!x.ballotOrder.every((b,i)=>b.number===contest.candidates?.[i]?.number&&b.name===contest.candidates?.[i]?.name))return null;
  const seen=new Set(),original=new Set(),names=new Set();
  for(const r of independent.units){if(!Array.isArray(r?.originalRowReferences))return null;for(const a of r.originalRowReferences){if(!Number.isInteger(a?.id)||seen.has(a.id))return null;seen.add(a.id);}if(r.townNameAsPrinted==='楊梅鎮')names.add(r.villageNameAsPrinted);}
  if(seen.size!==161)return null;
  for(const r of x.rows){
   const n=r?.labelAsPrinted,v=r?.turnout,i=legacyNameRows[n],rs=r?.officialReferences;
   if(!Object.hasOwn(legacyNameRows,n)||names.has(n)||!Array.isArray(rs)||rs.length!==i.length||
    !rs.every((z,k)=>z?.sourceRow===i[k]&&[80,81].includes(z.returnPage)&&[58,59,60].includes(z.assignmentPage)&&!seen.has(z.sourceRow)&&seen.add(z.sourceRow))||
    original.has(n)||!v||Object.keys(v).length!==4||!keys.every(k=>isCount(v[k]))||!Array.isArray(r.ballotVotes)||r.ballotVotes.length!==3||!r.ballotVotes.every(isCount)||r.ballotVotes.reduce((a,b)=>a+b,0)!==v.valid||v.valid+v.invalid!==v.ballots||v.ballots>v.electorate)return null;
   original.add(n);
  }
  if(seen.size!==177)return null;
  const all=[...x.rows,...independent.units];
  if(!contest.candidates.every((c,i)=>all.reduce((n,r)=>n+r.ballotVotes[i],0)===c.votes)||!keys.every(k=>all.reduce((n,r)=>n+r.turnout[k],0)===contest.turnout?.[k]))return null;
  return x;
 }
 const legacyMapReference=Object.freeze({"file":"assets/by-election-village-reference/2011-10012/10003-d2-2010-01-09-legacy-groups.json","sha256":"582b83bf49285b90bd802cc47fefe229b13a4ba9638a541ca882d901659a3f48","version":"2011 年 12 月版（底层2011年1月）","exactElectionDayBoundary":false,"sourceSHA256":"c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7","form8SHA256":"c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e","populationSHA256":"455e42d38188ce49b5226cdf2706823b18e5e0a5dd1c941565b256370d3b1574","groupCount":4,"memberCount":8,"heldPrintedLabels":["富岡里","三湖里"],"scopeBasis":"official-pre-split-neighborhoods","sourceUrl":"https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482","sourceLabel":"内政部SEGIS历史村里界"});
 const legacyMapPins=Object.freeze([["梅溪里",[["68000040015","梅溪里"],["68000040036","瑞溪里"]],[121,122],[567,21,571],{"electorate":4173,"ballots":1164,"valid":1159,"invalid":5},"2010-taoyuan-d2-legacy-group-1",2330252623],["金溪里",[["68000040028","金溪里"],["68000040040","三民里"]],[123,124,125],[734,7,543],{"electorate":4720,"ballots":1286,"valid":1284,"invalid":2},"2010-taoyuan-d2-legacy-group-2",2878781052],["裕成里",[["68000040029","裕成里"],["68000040039","裕新里"]],[128,129,130],[802,12,441],{"electorate":4051,"ballots":1260,"valid":1255,"invalid":5},"2010-taoyuan-d2-legacy-group-3",1702179000],["高山里",[["68000040016","高山里"],["68000040037","高上里"]],[163,164,165],[755,16,867],{"electorate":5007,"ballots":1644,"valid":1638,"invalid":6},"2010-taoyuan-d2-legacy-group-4",840901423]]);
 function legacyVillageMapReference(id){return id===legacyLabelId?legacyMapReference:null;}
 function legacyVillageMapRows(legacy,contest,independent,m){
  const x=legacyVillageReport(legacy,contest,independent),ref=legacyVillageMapReference(contest?.id),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  if(!x||!ref||m?.schemaVersion!==1||m.contestId!==contest.id||m.date!==contest.date||m.referenceVersion!==ref.version||m.exactElectionDayBoundary!==false||m.scopeBasis!==ref.scopeBasis||m.sourceGeometrySHA256!==ref.sourceSHA256||m.form8SHA256!==ref.form8SHA256||m.populationSHA256!==ref.populationSHA256||m.groupCount!==ref.groupCount||m.memberCount!==ref.memberCount||!same(m.heldPrintedLabels,ref.heldPrintedLabels)||!Array.isArray(m.groups)||m.groups.length!==ref.groupCount)return null;
  const seen=new Set(),names=new Set(independent.units.filter(r=>r.townNameAsPrinted==='楊梅鎮').map(r=>r.villageNameAsPrinted)),out=[];
  const hash32=x=>{let h=2166136261,s=JSON.stringify(x);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;};
  for(let i=0;i<legacyMapPins.length;i++){
   const [printed,members,stations,ballotVotes,turnout,shapeId,shapeFingerprint]=legacyMapPins[i],g=m.groups[i],r=x.rows.find(r=>r.labelAsPrinted===printed),z=g?.shape;
   if(!g||!r||!z||g.printedLabel!==printed||!same(g.members,members)||!same(g.stations,stations)||!same(r.officialReferences.map(v=>v.sourceRow),stations)||!same(g.ballotVotes,ballotVotes)||!same(r.ballotVotes,ballotVotes)||!same(g.turnout,turnout)||!same(r.turnout,turnout)||z.id!==shapeId||z.name!==members.map(v=>v[1]).join('、')||z.town!=='楊梅鎮'||z.townId!=='10003040'||z.county!=='桃园县'||z.groupOnly!==true||hash32(z)!==shapeFingerprint||typeof z.d!=='string'||!z.d.startsWith('M')||!z.d.endsWith('Z')||!Array.isArray(z.box)||z.box.length!==4||!z.box.every(Number.isFinite)||z.box[2]<=z.box[0]||z.box[3]<=z.box[1]||!Array.isArray(z.labelAnchor)||z.labelAnchor.length!==2||!z.labelAnchor.every(Number.isFinite))return null;
   for(const [id,name] of members){if(seen.has(id)||names.has(name))return null;seen.add(id);names.add(name);}
   const top=Math.max(...ballotVotes);out.push({unit:{townNameAsPrinted:'楊梅鎮',villageNameAsPrinted:z.name,ballotVotes:r.ballotVotes,turnout:r.turnout},shape:z,leaders:top>0?ballotVotes.flatMap((v,j)=>v===top?[j]:[]):[],memberIds:members.map(v=>v[0]),groupOnly:true,stations});
  }
  return seen.size===ref.memberCount?out:null;
 }
 const combinedVillageCounts=Object.freeze({'by:council:2024-04-13:台中市:15':9,'by:legislative:2010-02-27:花蓮县:all':3,'by:legislative:2015-02-07:苗栗县:2':1,'by:legislative:2015-02-07:屏东县:3':6,'by:legislative:2009-12-05:南投县:1':1});
 const earlierCombinedReferencePins=Object.freeze({"by:legislative:2009-12-05:南投县:1":{"ref":{"file":"assets/by-election-village-reference/2011-10012/10008-2009-nantou-d1-groups.json","sha256":"57b3655fecff4a68c080bbcb86a063abfd50fa16fbd71dd6713cb070529b98fa","version":"2011年12月参考版","exactElectionDayBoundary":false,"groupCount":1,"memberCount":2,"sourceSHA256":"2fc600636e7cf0dee7859b2634fce182328a413408d9471ef2cd1d81e9130d4f","sourceUrl":"https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10008.json","sourceLabel":"内政部历史村里界参考图","derivedGroupCount":1,"scopeBasis":"official-form8"},"rows":[["魚池鄉","共和村、新城村",[["10008090007","共和村"],["10008090004","新城村"]],["325","326","327","328","329","330"],["326"],true,[847,636,1483,48,1531,2327],"2009-nantou-d1-group-1"]],"county":"南投县"},"by:legislative:2015-02-07:苗栗县:2":{"ref":{"file":"assets/by-election-village-reference/2015-10309/10005-2015-miaoli-d2-groups.json","sha256":"2e6c1f2e8de7afc467dc69eaca4996a27f8bfa17a56057726a6e7547cff7cc5f","version":"2014年9月参考版","exactElectionDayBoundary":false,"groupCount":1,"memberCount":2,"sourceSHA256":"d5761bf552d34f23c279da82e72b54d2c0a156ed89cd87369dc1f769e6844cfc","sourceUrl":"https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309/villages/10005.json","sourceLabel":"内政部历史村里界参考图","derivedGroupCount":1,"scopeBasis":"official-form8"},"rows":[["卓蘭鎮","坪林里 西坪里",[["10005070011","坪林里"],["10005070005","西坪里"]],["234","242","243"],["243"],true,[335,486,7,828,5,833,2420],"2015-miaoli-d2-group-1"]],"county":"苗栗县"},"by:legislative:2015-02-07:屏东县:3":{"ref":{"file":"assets/by-election-village-reference/2015-10309/10013-2015-pingtung-d3-groups.json","sha256":"d6266297f58a7bd0bbc350dd4b5b834fcc49e7fc93694da81cf77865aa81a589","version":"2014年9月参考版","exactElectionDayBoundary":false,"groupCount":6,"memberCount":27,"sourceSHA256":"62266be4bb4f8af9a77a8779ec671d4683605ae9613fdd1a938b741f19fe2b63","sourceUrl":"https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309/villages/10013.json","sourceLabel":"内政部历史村里界参考图","derivedGroupCount":0,"scopeBasis":"official-form8"},"rows":[["來義鄉","來義村 義林村 丹林村 古樓村",[["10013300001","來義村"],["10013300002","義林村"],["10013300003","丹林村"],["10013300004","古樓村"]],["063"],["063"],false,[0,0,5,2,7,0,7,109],"2015-pingtung-d3-group-1"],["來義鄉","文樂村 望嘉村 南和村",[["10013300005","文樂村"],["10013300006","望嘉村"],["10013300007","南和村"]],["064"],["064"],false,[0,0,11,1,12,0,12,81],"2015-pingtung-d3-group-2"],["春日鄉","春日鄉各村",[["10013310001","春日村"],["10013310002","古華村"],["10013310003","士文村"],["10013310004","七佳村"],["10013310005","歸崇村"],["10013310006","力里村"]],["153"],["153"],false,[0,1,30,7,38,0,38,200],"2015-pingtung-d3-group-3"],["獅子鄉","獅子鄉各村",[["10013320001","楓林村"],["10013320002","丹路村"],["10013320003","草埔村"],["10013320004","內文村"],["10013320005","竹坑村"],["10013320006","獅子村"],["10013320007","內獅村"],["10013320008","南世村"]],["160"],["160"],false,[0,0,26,9,35,0,35,203],"2015-pingtung-d3-group-4"],["牡丹鄉","石門村 牡丹村 東源村 旭海村",[["10013330001","石門村"],["10013330002","牡丹村"],["10013330003","東源村"],["10013330004","旭海村"]],["161"],["161"],false,[0,0,41,10,51,1,52,241],"2015-pingtung-d3-group-5"],["牡丹鄉","高士村 四林村",[["10013330005","高士村"],["10013330006","四林村"]],["162"],["162"],false,[0,0,2,2,4,0,4,60],"2015-pingtung-d3-group-6"]],"county":"屏东县"},"by:legislative:2010-02-27:花蓮县:all":{"ref":{"file":"assets/by-election-village-reference/2011-10012/10015-2010-hualien-groups.json","sha256":"3fc361dc7132a8f8e83ab22aa8c595de9dd621e3514c96b3bf648557a61e0bd4","version":"2011年12月参考版","exactElectionDayBoundary":false,"groupCount":3,"memberCount":6,"sourceSHA256":"44b54f531b703a4b19596e65033c2eb997093ff18eaed26f0b0c1561be8feb53","sourceUrl":"https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10015.json","sourceLabel":"内政部历史村里界参考图","derivedGroupCount":0,"scopeBasis":"official-form8"},"rows":[["花蓮市","民主里、民治里",[["10015010027","民主里"],["10015010011","民治里"]],["022"],["022"],false,[14,90,163,267,1,268,601],"2010-hualien-group-1"],["花蓮市","民族里、民權里",[["10015010003","民族里"],["10015010035","民權里"]],["023"],["023"],false,[10,163,246,419,2,421,853],"2010-hualien-group-2"],["花蓮市","主義里、主睦里",[["10015010012","主義里"],["10015010005","主睦里"]],["029"],["029"],false,[19,247,223,489,3,492,1031],"2010-hualien-group-3"]],"county":"花莲县"}});
 function earlierCombinedReferenceRows(grouped,data){
  const pin=earlierCombinedReferencePins[data?.contestId],p=grouped?.groupReference;
  if(!pin||!p||JSON.stringify(p)!==JSON.stringify(pin.ref)||data.schemaVersion!==1||data.date!==grouped.date||data.referenceVersion!==p.version||data.exactElectionDayBoundary!==false||data.sourceGeometrySHA256!==p.sourceSHA256||data.form8SHA256!==grouped.form8SHA256||data.groupCount!==p.groupCount||data.memberCount!==p.memberCount||!Array.isArray(data.groups)||data.groups.length!==pin.rows.length||grouped.groups?.length!==pin.rows.length)return null;
  const seen=new Set(),stations=new Set(),out=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(let i=0;i<pin.rows.length;i++){
   const [town,name,members,ids,original,derived,values,shapeId]=pin.rows[i],g=data.groups[i],r=grouped.groups[i],z=g?.shape,t=g?.turnout;
   if(!g||!r||!z||!t||g.town!==town||r.town!==town||g.printedGroup!==name||r.printedGroup!==name||!same(g.members,members)||!same(g.stations,ids)||!same(g.originalGroupStations,original)||!same(r.stations,original)||g.derivedWholeGroup!==derived||!same([...g.ballotVotes,t.valid,t.invalid,t.ballots,t.electorate],values)||z.groupOnly!==true||z.id!==shapeId||z.town!==town||z.county!==pin.county||z.townId!==members[0][0].slice(0,8)||z.name!==name||typeof z.d!=='string'||!z.d.startsWith('M')||!z.d.endsWith('Z')||!Array.isArray(z.box)||z.box.length!==4||!z.box.every(Number.isFinite)||z.box[2]<=z.box[0]||z.box[3]<=z.box[1]||!Array.isArray(z.labelAnchor)||z.labelAnchor.length!==2||!z.labelAnchor.every(Number.isFinite))return null;
   if(!derived&&!same([r.ballotVotes,r.turnout.valid,r.turnout.invalid,r.turnout.ballots,r.turnout.electorate].flat(),values))return null;
   for(const [id] of members){if(seen.has(id))return null;seen.add(id)}
   for(const id of ids){if(stations.has(id))return null;stations.add(id)}
   const max=Math.max(...g.ballotVotes),leaders=max>0?g.ballotVotes.map((v,j)=>v===max?j:-1).filter(j=>j>=0):[];
   out.push({unit:{townNameAsPrinted:town,villageNameAsPrinted:name,ballotVotes:g.ballotVotes,turnout:t,derivedWholeGroup:derived},shape:z,leaders,memberIds:members.map(v=>v[0]),groupOnly:true,stations:ids});
  }
  return seen.size===p.memberCount?out:null;
 }
 function combinedVillageReferenceRows(grouped,data){
 if(Object.hasOwn(earlierCombinedReferencePins,data?.contestId))return earlierCombinedReferenceRows(grouped,data);

 const p=grouped?.groupReference,h='940a5a2df8da5c255664ba040effde228593fb7e43a6ad494177830b636f28ee';
 if(!p||p.sha256!==h||p.file!=='assets/by-election-village-reference/2023-09-28/66000-taichung-d15-groups.json'||p.version!=='2023-09-28'||p.exactElectionDayBoundary!==false||p.groupCount!==9||p.memberCount!==112||
  !data||data.schemaVersion!==1||data.contestId!=='by:council:2024-04-13:台中市:15'||data.date!==grouped.date||data.referenceVersion!==p.version||data.exactElectionDayBoundary!==false||
  data.sourceMap!==p.sourceMap||data.sourceSHA256!=='9ecb66f4b20165acc63058d99049bf7340d4a6e7978a3308a3e61f5c7a0e1147'||data.comparisonSHA256!=='919b178eb25a5883bf8c7c0287b09e73668c748b09da4661f0a37437b7862325'||data.sourceSHA256!==p.sourceSHA256||data.comparisonSHA256!==p.comparisonSHA256||data.scopeNoticeSHA256!==grouped.scopeNoticeSHA256||data.groupCount!==9||data.memberCount!==112||!Array.isArray(data.groups)||data.groups.length!==9||!Array.isArray(grouped.groups)||grouped.groups.length!==9)return null;
 const expected=[[8,"大肚區","66000240",[["66000240002","中和里"],["66000240007","大東里"],["66000240008","大肚里"],["66000240013","山陽里"],["66000240006","新興里"],["66000240009","永和里"],["66000240011","永順里"],["66000240004","營埔里"],["66000240001","王田里"],["66000240015","瑞井里"],["66000240010","磺溪里"],["66000240005","社腳里"],["66000240003","福山里"],["66000240017","自強里"],["66000240016","蔗廍里"],["66000240014","頂街里"]]],[17,"南屯區","66000070",[["66000070010","三厝里"],["66000070024","三和里"],["66000070025","三義里"],["66000070004","中和里"],["66000070001","南屯里"],["66000070017","同心里"],["66000070018","向心里"],["66000070015","大同里"],["66000070021","大業里"],["66000070020","大興里"],["66000070019","大誠里"],["66000070022","惠中里"],["66000070016","文心里"],["66000070003","楓樹里"],["66000070009","永定里"],["66000070011","溝墘里"],["66000070012","田心里"],["66000070002","豐樂里"],["66000070014","鎮平里"],["66000070013","黎明里"]]],[18,"南屯區","66000070",[["66000070023","寶山里"],["66000070007","文山里"],["66000070008","新生里"],["66000070006","春安里"],["66000070005","春社里"]]],[19,"北屯區","66000080",[["66000080017","仁和里"],["66000080022","仁愛里"],["66000080018","仁美里"],["66000080021","同榮里"],["66000080020","后庄里"],["66000080019","四民里"],["66000080031","大德里"],["66000080005","平和里"],["66000080026","平安里"],["66000080028","平德里"],["66000080036","平福里"],["66000080038","平陽里"],["66000080027","平順里"],["66000080042","忠平里"],["66000080025","新平里"],["66000080033","松勇里"],["66000080037","松和里"],["66000080029","松安里"],["66000080032","松強里"],["66000080016","松竹里"],["66000080030","松茂里"],["66000080023","水湳里"],["66000080024","陳平里"]]],[20,"北屯區","66000080",[["66000080003","三光里"],["66000080041","三和里"],["66000080034","北京里"],["66000080002","北屯里"],["66000080001","北興里"],["66000080010","和平里"],["66000080014","大坑里"],["66000080035","平心里"],["66000080040","平昌里"],["66000080004","平田里"],["66000080039","平興里"],["66000080013","廍子里"],["66000080006","東光里"],["66000080011","東山里"],["66000080015","民德里"],["66000080012","民政里"],["66000080008","水景里"],["66000080007","舊社里"],["66000080009","軍功里"]]],[25,"南區","66000030",[["66000030019","南和里"],["66000030003","南門里"],["66000030010","和平里"],["66000030002","國光里"],["66000030001","城隍里"],["66000030022","崇倫里"],["66000030021","工學里"],["66000030018","平和里"],["66000030004","德義里"],["66000030007","新榮里"],["66000030013","樹德里"],["66000030020","永和里"],["66000030011","永興里"],["66000030006","江川里"],["66000030009","福平里"],["66000030008","福興里"],["66000030017","福順里"],["66000030005","積善里"],["66000030014","西川里"],["66000030015","長春里"],["66000030016","長榮里"]]],[33,"和平區","66000290",[["66000290001","南勢里"],["66000290003","博愛里"],["66000290002","天輪里"]]],[34,"和平區","66000290",[["66000290004","中坑里"],["66000290005","自由里"],["66000290006","達觀里"]]],[35,"和平區","66000290",[["66000290008","平等里"],["66000290007","梨山里"]]]],seen=new Set(),out=[];
 for(let i=0;i<expected.length;i++){const [row,town,townId,members]=expected[i],g=data.groups[i],r=grouped.groups[i],z=g?.shape;
  if(!g||!r||g.sourceRow!==row||r.sourceRow!==row||g.town!==town||r.town!==town||g.scopeNotice!==r.printedGroup||!Array.isArray(g.members)||JSON.stringify(g.members)!==JSON.stringify(members)||!z||z.groupOnly!==true||z.id!=='taichung-d15-group-'+row||z.townId!==townId||z.town!==town||z.county!=='台中市'||z.name!==members.length+'里合报'||typeof z.d!=='string'||!z.d.startsWith('M')||!z.d.endsWith('Z')||!Array.isArray(z.box)||z.box.length!==4||!z.box.every(Number.isFinite)||z.box[2]<=z.box[0]||z.box[3]<=z.box[1]||!Array.isArray(z.labelAnchor)||z.labelAnchor.length!==2||!z.labelAnchor.every(Number.isFinite)||!Array.isArray(r.ballotVotes)||!r.turnout)return null;
  for(const [id] of members){if(seen.has(id)||['66000240012','66000030012'].includes(id))return null;seen.add(id);}
  const max=Math.max(...r.ballotVotes),leaders=max>0?r.ballotVotes.map((v,j)=>v===max?j:-1).filter(j=>j>=0):[];
  out.push({unit:{townNameAsPrinted:town,villageNameAsPrinted:r.printedGroup,ballotVotes:r.ballotVotes,turnout:r.turnout},shape:z,leaders,memberIds:members.map(v=>v[0]),groupOnly:true});
 }
 return seen.size===112?out:null;
}
 function combinedVillageCount(id){return Object.hasOwn(combinedVillageCounts,id)?combinedVillageCounts[id]:0}
 function taichung2024Combined(d,c){
 const ids=[8,17,18,19,20,25,33,34,35],fields=['electorate','ballots','valid','invalid'],towns=new Map((c.town_results||[]).map(x=>[x.name,x]));
 if(!d||d.date!==c.date||d.office!=='council'||d.nature!=='by-election'||d.ballot!=='plains'||c.electorate!=='plains'||d.scope!=='official-combined-villages-no-allocation'||
 d.scopeNotice!=='https://web.cec.gov.tw/api/file/1bb4e72d-7cb6-461d-8122-64cf88a180c4.pdf'||d.scopeNoticeSHA256!=='ee339823fd370446ec7692c363a438de24535e3c02bf0ec9b0efe80493f3290d'||d.memberSha256!=='46cb239235cb9312c12ea64bdb0cd7b7c9ff19dee5c13cddb5f41fa61ffee71c'||!Array.isArray(d.groups)||d.groups.length!==ids.length||!Array.isArray(d.ballotOrder)||d.ballotOrder.length!==c.candidates.length||!d.ballotOrder.every((b,i)=>b.name===c.candidates[i].name&&b.number===c.candidates[i].number))return null;
 const exact=[[8,"大肚區","全區（不含成功里）共16里"],[17,"南屯區","向心里、豐樂里、田心里、同心里、大興里、南屯里、大同里、大誠里、文心里、惠中里、永定里、中和里、溝墘里、大業里、三厝里、三和里、三義里、楓樹里、鎮平里、黎明里共20里"],[18,"南屯區","文山里、寶山里、春安里、春社里、新生里共5里"],[19,"北屯區","忠平里、仁愛里、水湳里、新平里、陳平里、大德里、后庄里、同榮里、仁和里、仁美里、松安里、松茂里、松強里、松勇里、松和里、松竹里、四民里、平和里、平陽里、平順里、平安里、平福里、平德里共23里"],[20,"北屯區","民德里、北京里、平心里、三和里、三光里、北興里、平興里、平田里、平昌里、北屯里、東光里、和平里、舊社里、水景里、東山里、廍子里、大坑里、軍功里、民政里共19里"],[25,"南區","全區（不含樹義里）共21里"],[33,"和平區","博愛里、南勢里、天輪里"],[34,"和平區","達觀里、自由里、中坑里"],[35,"和平區","梨山里、平等里"]],seen=new Set(),sum=new Map();
 for(let i=0;i<ids.length;i++){const r=d.groups[i],b=r.turnout;
  if(r.sourceRow!==ids[i]||r.town!==exact[i][1]||r.printedGroup!==exact[i][2]||!towns.has(r.town)||!Array.isArray(r.stations)||r.stations.length!==1||r.stations[0]!==String(r.sourceRow).padStart(4,'0')||seen.has(r.stations[0])||!Array.isArray(r.ballotVotes)||r.ballotVotes.length!==c.candidates.length||!r.ballotVotes.every(isCount)||!b||Object.keys(b).length!==4||!fields.every(k=>isCount(b[k]))||r.ballotVotes.reduce((a,v)=>a+v,0)!==b.valid||b.valid+b.invalid!==b.ballots||b.ballots>b.electorate)return null;
  seen.add(r.stations[0]);const z=sum.get(r.town)||{votes:c.candidates.map(()=>0),turnout:Object.fromEntries(fields.map(k=>[k,0]))};r.ballotVotes.forEach((v,i)=>z.votes[i]+=v);for(const k of fields)z.turnout[k]+=b[k];sum.set(r.town,z);
 }
 // The two already public whole-village rows are separate, excluded from these combined groups.
 for(const [town,v,b] of [['大肚區',[0,0,1,0,2],{electorate:4,ballots:3,valid:3,invalid:0}],['南區',[0,0,0,1,1],{electorate:40,ballots:2,valid:2,invalid:0}]]){const z=sum.get(town);if(!z)return null;v.forEach((n,i)=>z.votes[i]+=n);for(const k of fields)z.turnout[k]+=b[k];}
 if(sum.size!==5||[...sum].some(([town,z])=>!fields.every(k=>z.turnout[k]===towns.get(town).turnout[k])||!z.votes.every((v,i)=>v===towns.get(town).candidates[i].votes)))return null;
 return d;
}
 function combinedVillageCase(pack,c){
  if(c?.id==='by:council:2024-04-13:台中市:15')return pack?.schemaVersion===1?taichung2024Combined(pack.cases?.[c.id],c):null;
  const count=combinedVillageCount(c?.id),d=pack?.cases?.[c?.id];
  if(!count||!d||pack.schemaVersion!==1||c.office!=='legislative'||c.nature!=='by-election'||c.electorate!=='regional'||
   d.nature!==c.nature||d.office!==c.office||d.ballot!==c.electorate||d.date!==c.date||d.date!==c.id.split(':')[2]||
   d.scope!=='official-combined-villages-no-allocation'||!Array.isArray(d.groups)||d.groups.length!==count||
   !Array.isArray(d.ballotOrder)||d.ballotOrder.length!==c.candidates?.length||
   !d.ballotOrder.every((b,i)=>b.name===c.candidates[i]?.name&&b.number===c.candidates[i]?.number))return null;
  if(typeof d.form8!=='string'||!/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[a-f0-9-]+\.pdf$/.test(d.form8))return null;
  const fields=['electorate','ballots','valid','invalid'],towns=new Set((c.town_results||[]).map(x=>x.name));
  const stations=new Set(),keys=new Set(),names=new Set();
  for(const r of d.groups){
   const b=r?.turnout,st=r?.stations,k=r?.sourceKey,n=r?.printedGroup;
   if(!towns.has(r?.town)||typeof n!=='string'||n.length>100||!/\s|、|各[里村]/.test(n)||names.has(r.town+'|'+n)||
    !Array.isArray(k)||k.length!==5||k.some(x=>typeof x!=='string'||!/^\d+$/.test(x))||keys.has(k.join(':'))||
    !Array.isArray(st)||!st.length||!st.every(x=>typeof x==='string'&&/^\d{3,4}$/.test(x)&&!stations.has(x)&&stations.add(x))||
    !Array.isArray(r.ballotVotes)||r.ballotVotes.length!==d.ballotOrder.length||!r.ballotVotes.every(isCount)||!b||
    Object.keys(b).length!==4||!fields.every(x=>isCount(b[x]))||r.ballotVotes.reduce((a,b)=>a+b,0)!==b.valid||
    b.valid+b.invalid!==b.ballots||b.ballots>b.electorate)return null;
   names.add(r.town+'|'+n);keys.add(k.join(':'));
  }
  return d;
 }
 // Structured winner-notice evidence is the authoritative display link when available.
 // A publication plan or minutes are not the notice itself, and must not be labelled as one.
 function councilArchiveWitnessLinks(c){
  const w=c?.partial_candidate_returns?.councilArchiveWitness,r=c?.partial_candidate_returns?.rows?.[0];
  if(c?.id!=="by:council:2000-04-08:台东县:10"||c.status!=='catalog-only'||c.seats!==null||c.candidates!==null||c.turnout!==null||c.geometry!==null||c.partial_candidate_returns?.rosterComplete!==false||c.partial_candidate_returns?.rows?.length!==1||r?.name!=='胡振英'||r.gender!=='男'||r.elected!==null||r.votes!==null||r.number!==null||r.party!==null||r.incumbent!=null||JSON.stringify(w)!==JSON.stringify({"type":"archived-first-party-html-comment-not-certified-return","candidate":"胡振英","districtNumber":10,"vacatedSeatHolder":"邱勝英","vacancyDate":"2000-01-19","reportedElectionYear":2000,"formalWinnerVerified":false,"independentSources":1,"sourceLocator":"PeriodRemark第3行（HTML注释，非公开渲染任期表；示例届次标注冲突）","archives":[{"url":"https://web.archive.org/web/20240723032542id_/https://www.taitungcc.gov.tw/1/teamof","bytes":31563,"sha256":"1015e57f289b4d5515f9069b2de965e6404ee905ddf2e0f496c5607a58d993c7"},{"url":"https://web.archive.org/web/20240217080040id_/https://www.taitungcc.gov.tw/1/teamof","bytes":31536,"sha256":"392f8beac9897d531c8bfef4414f961fde7b959e32c4270475f9deaf27051542"}],"evidenceReport":"reports/research-handoffs/20261228-open440-taitung2000-archive-witness-replay.json"}))return [];
  return w.archives.map((a,i)=>({label:i?'县议会旧站归档旁证（同源副本，非正式公告）':'县议会旧站归档旁证（非正式当选公告）',source:a.url}));
 }
 function winnerAnnouncementLink(c){
  const a=c?.winnerAnnouncement,level=a?.evidenceLevel;
  const gov=url=>{try{const u=new URL(url);return u.protocol==='https:'&&/(^|\.)gov\.tw$/.test(u.hostname)}catch{return false}};
  const direct=['original-notice','sealed-original-notice','official-text-checked','gazette-notice','gazetted-original-notice'];
  // Minutes and an actual signed/public notice are different. These five
  // fixed historical scopes never derive a publication date from a plan.
  if(!a){
   const oldLegislative={
    'by:legislative:1998-01-24:新竹县:all':[['范振宗',96302,true],['陳濬全',84230,false]],
    'by:legislative:1998-01-24:基隆市:all':[['何聖隆',55167,true],['程惠卿',45179,false],['李彌',33573,false]]
   },old=oldLegislative[c?.id],meeting='https://web.cec.gov.tw/api/file/c9b4f475-31ab-4efb-8a09-c88b4c33e380.pdf';
   if(old)return c.office==='legislative'&&c.date==='1998-01-24'&&c.seats===1&&c.winner_source===meeting+'#page=6'&&c.result_source===meeting+'#page=6'&&JSON.stringify(c.candidates?.map(x=>[x.name,x.votes,x.elected]))===JSON.stringify(old)?{label:'当选公告决议（1月26日；原公告待核）',source:meeting+'#page=3'}:null;
   const april={
    'by:township:2024-04-13:苗栗县:苗栗市':['余文忠',12950,'dispatch-confirmed-by-minutes','https://web.cec.gov.tw/api/file/9d242c4d-9268-410f-b1c5-665c51451524.pdf#page=4','586e9b5a96c5f5982a009121dccae40d120a6782d03de833a5675f5d3f868ed1','2024-04-20','苗縣選一字第1133150073號'],
    'by:township:2024-04-13:云林县:麥寮鄉':['許忠富',9047,'announcement-planned-in-decision','https://web.cec.gov.tw/api/file/15570575-ab02-4cab-a4dc-d69c60eafb35.pdf#page=2','1232efe76d45eb35ccb1f9ea51226526ff6a0ddaeaa05291017799f410843cfa',null,null],
    'by:township:2024-04-13:云林县:虎尾鎮':['林嘉弘',10657,'announcement-planned-in-decision','https://web.cec.gov.tw/api/file/15570575-ab02-4cab-a4dc-d69c60eafb35.pdf#page=2','1232efe76d45eb35ccb1f9ea51226526ff6a0ddaeaa05291017799f410843cfa',null,null]
   },expected=april[c?.id],e=c?.winnerAnnouncementEvidence;
   if(expected){
    const [name,votes,level,source,hash,dispatch,document]=expected,w=c.candidates?.filter(x=>x.elected===true);
    if(c.office!=='township'||c.date!=='2024-04-13'||c.seats!==1||w?.length!==1||w[0].name!==name||w[0].votes!==votes||
      e?.researchPR!==584||e.evidenceReport!=='sources/history-expansion/research/2024-04-13-byelection-winner-notices/evidence.json'||e.date!==null||e.documentNumber!==document||e.dispatchDate!==dispatch||e.plannedDate!=='2024-04-19'||e.evidenceLevel!==level||e.source!==source||e.sourceSha256!==hash||e.winnerAsReported?.name!==name||e.winnerAsReported?.votes!==votes||!gov(source))return null;
    return {label:dispatch?'当选公告函发记录（4月20日；原公告待核）':'当选公告计划（4月19日；未核实）',source};
   }
  }
  // Historical report confirms prior publication, not an original notice or exact issue date.
  if(c?.id==="by:township:2003-06-28:金门县:金湖鎮"&&level==="contemporary-reporting-original-notice-pending"&&a.date===null&&a.documentNumber===null&&a.source==="https://www.matsu-news.gov.tw/news/article/165148"&&a.reportedPlanSource==="https://kmfinance.kinmen.gov.tw/news.aspx?PageSize=20&n=952CB9373DDFC708&page=22783&sms=4FEFD09995C4BB81"&&a.reportedPlanDate==='2003-07-05'&&a.publicationBefore==='2003-07-09'&&a.reportDate==='2003-07-09')return {label:'当选公告同期报道（7月5日拟公告，7月9日前已公告；原件待核）',source:a.source};
  if(a&&gov(a.source)){
   if(level==='planned-publication-only')return {label:'当选公告计划（未核实）',source:a.source};
   if(level==='publication-confirmed-by-minutes')return {label:'当选公告发布记录（会议纪要）',source:a.source};
   if(direct.includes(level)){
    const v=a.independentReview;
    return {label:'当选公告',source:v?.visualReview===true&&/^[0-9a-f]{64}$/.test(v.sha256||'')&&gov(v.source)?v.source:a.source};
   }
  }
  return c?.winner_source?{label:c.result_source_status==='official-election-register-reprint'?'当选公告记录（市志）':'当选公告',source:c.winner_source}:null;
 }
 // These references explain scope only. They never supply district returns or create contests.
 const calibratedCatalogIds=new Set([
  "by:council:2015-11-14:桃園市:12",
  "by:council:2015-09-05:宜兰县:2",
  "by:township:2015-07-11:桃園市:復興區",
  "by:township:2015-03-28:彰化县:永靖鄉",
  "by:township:2015-12-27:屏东县:鹽埔鄉",
  "by:township:2015-09-19:屏东县:琉球鄉",
  "by:township:2015-11-14:花莲县:秀林鄉",
  "by:council:2016-06-25:屏东县:9",
  "by:council:2016-01-16:台东县:12",
  "by:township:2016-03-05:苗栗县:獅潭鄉",
  "by:township:2016-05-28:屏东县:里港鄉",
  "by:township:2016-04-09:屏东县:三地門鄉"
 ]);
 function historicalContext(id){
  if(calibratedCatalogIds.has(id)){
   const first=id.includes(':2015-');
   const total=first?'2015 年议员补选 2 场、乡镇市区长补选 5 场':'2016 年上半年议员补选 2 场、乡镇市区长补选 3 场';
   return [108,'同期补选目录核对',total+'。按县市和职务核对后，本站场次与官方汇总相符。汇总表未列逐场日期。','官方分类统计','https://web.cec.gov.tw/api/file/2d3e23ce-3e83-488f-9a50-d2c5df38e321.pdf#page='+(first?1:2)];
  }
  if(id==='by:township:1996-04-21:宜兰县:宜蘭市')return [108,'同期补选人数','1996 年上半年台湾省各县市共补选乡镇市长 4 人。宜兰市长是同期已知场次，另 3 人仍待定位。统计表未列姓名或日期。','第 225 次会议记录','https://web.cec.gov.tw/api/file/b60db394-4dc3-4631-b96f-9308612f87f9.pdf'];
  if(/^by:council:2004-07-17:高雄市:(2|3|4|5|indigenous)$/.test(id))return [547,'全市补选统计 · 五个选区合计','选举人数 980,178 人，投票 314,318 人，投票率 32.07%。共 47 人参选，18 人当选。各区共用同一份全市统计，不能相加或据此分配各区票数。','市府统计表第 16 表','https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/412/relfile/74512/221667/158fe76d-9471-474b-926e-011b14c301f7.pdf#page=39'];
  if(id==='by:township:2003-06-28:金门县:金湖鎮')return [548,'投票与送证日期','2003 年 6 月 28 日投票，李成义当选。同期报道记载 7 月 9 日送交证书，当选公告日期仍待核实。','镇公所历届镇长','https://kinhu.kinmen.gov.tw/cp.aspx?n=B0C5E5929338887B'];
  if(id==='by:council:2004-02-21:宜兰县:2')return [548,'投票与就职日期','头城镇于 2004 年 2 月 21 日投票，曹乾舜当选。报道记载 3 月 5 日宣誓就职，当选公告日期仍待核实。','补选结果清册','https://web.cec.gov.tw/api/file/2c85cafd-a98a-4faa-98ad-b0a528c12717.pdf#page=1'];
  if(['by:township:2007-04-15:彰化县:線西鄉','by:township:2000-03-18:彰化县:線西鄉'].includes(id))return [550,'同乡其他届次 · 2003 年线索','2003 年 9 月已有黄弘耀担任线西乡长的报道。当年上半年会议统计未列乡名。第 14 届补选日期、票数仍待原件，未并入本场。','第 316 次会议记录','https://web.cec.gov.tw/api/file/2d3cd323-44fa-43a8-97bc-acac9232654c.pdf#page=23'];
  return null;
 }
 return {historicalContext,scopeStart,inScope,activeManifest,winnerAnnouncementLink,councilArchiveWitnessLinks,offices,validate,precinctArchiveReference,chiayiPrecinctArchiveReference,years,contestsFor,latestForMap,candidateRows,overviewData,coverage,mapStatus,completeness,coverageSelection,villageReferenceIds,villageReference,villageReferenceRows,villageReferencePanels,combinedVillageCount,combinedVillageCase,combinedVillageReferenceRows,legacyVillageReportReference,legacyVillageReport,legacyVillageMapReference,legacyVillageMapRows};
});
