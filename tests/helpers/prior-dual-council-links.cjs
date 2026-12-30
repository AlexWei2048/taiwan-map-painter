'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),core=require('../../history-by-election-core.js'),proof=require('../../reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json');
const ids=['by:council:2024-06-01:新竹县:7','by:council:2024-06-01:台东县:16'];
const exact={"reviewedAt":"2026-12-30","source":"https://web.cec.gov.tw/api/file/a7d9d13c-0642-4f65-8cbd-3c81e15087b1.pdf#page=1","sha256":"ab0cb797c328eea833c80e8764a5f1958b2c7f776b31b79eceebe93fa59b04c8","page":1,"visualReview":true,"originalStoredBytesMatch":false,"evidenceReport":"reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json","notes":"原留档行政院公报同号PDF本轮HTTP403；同次CEC正式公告直取HTTP200，逐栏视觉与文字核实两当选人、性别、推荐及票数，原公报URL、指纹、刊日保持，不视为独立选举数据源。"};
const rows=[{"contestId":"by:council:2024-06-01:新竹县:7","name":"陳星宏","gender":"男","party_recommendation":"中國國民黨","votes":4480},{"contestId":"by:council:2024-06-01:台东县:16","name":"董昌華","gender":"男","party_recommendation":"無","votes":374}];
const blob=o=>{const b=Buffer.from(JSON.stringify(o,null,2)+'\n');return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
function stripLaterLanyu(manifest,canonical){
 const prior=structuredClone(manifest),source=structuredClone(canonical);
 // Later Lanyu source intake must be reversed explicitly before testing the older #593
 // inverse. Keep the full pre-Lanyu asset and source SHA guards, not weaker row counts.
 const lp=require('../../reports/research-handoffs/20261230-lanyu-winner-notice-actual-original.json'),lid='by:township:2025-02-15:台东县:兰嶼鄉',matches=prior.contests.filter(c=>c.id===lid);
 a.equal(matches.length,1);const lc=matches[0],ls=source[lid],lw=lc.winnerAnnouncement;
 const oldWinnerSource='https://web.cec.gov.tw/api/file/c8d1ba31-0bea-420e-8b2b-0d8f14c4d0a4.pdf';
 a.deepEqual(lw,ls.winnerAnnouncement);a.equal(lc.winner_source,ls.winner_source);
 a.deepEqual([lp.taskKey,lp.activeTaskReduction,lp.formal.recordKey,lp.formal.changedFields],[lid+'#winner-announcement',0,lid,['winner_source','winnerAnnouncement']]);
 a.deepEqual([lw.date,lw.documentNumber,lw.evidenceLevel,lw.source,lw.sourceSha256],['2025-02-20','東選一字第1143150017號','sealed-original-notice',lp.official.url+'#page=1','34efbdb29255a2d93b8d83f33a3abbb0a843eb968460d96ff5757113dc8a86f3']);
 a.deepEqual(lw.winnerAsPrinted,{name:'吳清美',gender:'女',party_recommendation:'無',votes:623});a.deepEqual(lw.previousEvidence,lp.priorEvidence);a.equal(lw.previousEvidence.source,oldWinnerSource+'#page=1');a.deepEqual([lw.previousEvidence.date,lw.previousEvidence.documentNumber,lw.previousEvidence.evidenceLevel],[null,null,'planned-publication-only']);
 a.deepEqual(lc.candidates,lp.formal.unchangedCandidates);a.deepEqual(lc.turnout,lp.formal.unchangedTurnout);a.deepEqual([lc.candidates,lc.turnout],[ls.candidates,ls.turnout]);
 a.equal(lc.winner_source,lw.source);a.deepEqual(core.winnerAnnouncementLink(lc),{label:'当选公告',source:lw.source});
 for(const x of [lc,ls]){x.winner_source=oldWinnerSource;x.winnerAnnouncement=structuredClone(lp.priorEvidence)}
 a.deepEqual(core.winnerAnnouncementLink(lc),{label:'当选公告计划（未核实）',source:oldWinnerSource+'#page=1'});
 a.equal(blob(prior),'4814b6cfd9d7e6c7b9acab5e36d33309a1466f2d');a.equal(blob(source),'3ad7652b87df9e77390761d8c44297d50275686e');
 return {prior,source};
}
function priorDualCouncilLinks(manifest,canonical){
 a.deepEqual([proof.originalPR,proof.netNew,proof.taskDelta,proof.closureApproved,proof.freezeApproved],[593,0,0,false,false]);
 a.deepEqual(proof.directOriginal.rows,rows);a.deepEqual([proof.directOriginal.source,proof.directOriginal.sha256,proof.directOriginal.bytes,proof.directOriginal.visualReview,proof.directOriginal.http,proof.directOriginal.documentNumber,proof.directOriginal.date],[exact.source,exact.sha256,41320,true,200,'中選務字第1133150297號','2024-06-07']);
 const old={"source":"https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg030108/ch02/type3/gov15/num1/Eg.pdf#page=1","sha256":"589c04b58f09a9684368e00dd0f43dc85ab090f8221e18759363e3595a81d775","observedHttp":403,"officialHtml":"https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg030108/ch02/type3/gov15/num1/Eg.htm","publicationDate":"2024-06-11"};a.deepEqual(proof.originalGazette,old);
 const paths=['assets/history-by-elections.json','sources/history-by-election-gazette-returns.json'],before=['c4668fb66b0fb2f112219c2e08422047b9027076','bd1da9b97d1eec66865ec417d7854d202b2fbe31'];
 a.deepEqual(proof.productionChanges,paths.map((path,i)=>({path,beforeBlob:before[i],changedOnly:ids.map(id=>({id,path:'winnerAnnouncement.independentReview',value:exact})),inverseExact:true})));
 const {prior,source}=stripLaterLanyu(manifest,canonical);
 for(const [i,id]of ids.entries()){
   const cc=prior.contests.filter(c=>c.id===id);a.equal(cc.length,1);
   const c=cc[0],s=source[id],w=c.winnerAnnouncement,r=rows[i],winner=core.candidateRows(c).filter(x=>x.elected);
   a.deepEqual(w,s.winnerAnnouncement);a.deepEqual(w.independentReview,exact);a.deepEqual([w.source,w.sourceSha256,w.gazettePublicationDate,w.documentNumber,w.date],[old.source,old.sha256,old.publicationDate,proof.directOriginal.documentNumber,proof.directOriginal.date]);
   a.deepEqual(w.winnerAsPrinted,{name:r.name,gender:r.gender,party_recommendation:r.party_recommendation,votes:r.votes});a.equal(winner.length,1);a.deepEqual([winner[0].name,winner[0].votes],[r.name,r.votes]);
   a.deepEqual(core.winnerAnnouncementLink(c),{label:'当选公告',source:exact.source});
   delete w.independentReview;delete s.winnerAnnouncement.independentReview;
   a.deepEqual(core.winnerAnnouncementLink(c),{label:'当选公告',source:old.source});
 }
 a.equal(blob(prior),before[0]);a.equal(blob(source),before[1]);return {prior,source};
}
module.exports=priorDualCouncilLinks;
module.exports.stripLaterLanyu=stripLaterLanyu;
