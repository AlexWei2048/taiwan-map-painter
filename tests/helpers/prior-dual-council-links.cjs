'use strict';
const a=require('node:assert/strict'),crypto=require('node:crypto'),core=require('../../history-by-election-core.js'),proof=require('../../reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json');
const ids=['by:council:2024-06-01:新竹县:7','by:council:2024-06-01:台东县:16'];
const exact={"reviewedAt":"2026-12-30","source":"https://web.cec.gov.tw/api/file/a7d9d13c-0642-4f65-8cbd-3c81e15087b1.pdf#page=1","sha256":"ab0cb797c328eea833c80e8764a5f1958b2c7f776b31b79eceebe93fa59b04c8","page":1,"visualReview":true,"originalStoredBytesMatch":false,"evidenceReport":"reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json","notes":"原留档行政院公报同号PDF本轮HTTP403；同次CEC正式公告直取HTTP200，逐栏视觉与文字核实两当选人、性别、推荐及票数，原公报URL、指纹、刊日保持，不视为独立选举数据源。"};
const rows=[{"contestId":"by:council:2024-06-01:新竹县:7","name":"陳星宏","gender":"男","party_recommendation":"中國國民黨","votes":4480},{"contestId":"by:council:2024-06-01:台东县:16","name":"董昌華","gender":"男","party_recommendation":"無","votes":374}];
const blob=o=>{const b=Buffer.from(JSON.stringify(o,null,2)+'\n');return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
function priorDualCouncilLinks(manifest,canonical){
 a.deepEqual([proof.originalPR,proof.netNew,proof.taskDelta,proof.closureApproved,proof.freezeApproved],[593,0,0,false,false]);
 a.deepEqual(proof.directOriginal.rows,rows);a.deepEqual([proof.directOriginal.source,proof.directOriginal.sha256,proof.directOriginal.bytes,proof.directOriginal.visualReview,proof.directOriginal.http,proof.directOriginal.documentNumber,proof.directOriginal.date],[exact.source,exact.sha256,41320,true,200,'中選務字第1133150297號','2024-06-07']);
 const old={"source":"https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg030108/ch02/type3/gov15/num1/Eg.pdf#page=1","sha256":"589c04b58f09a9684368e00dd0f43dc85ab090f8221e18759363e3595a81d775","observedHttp":403,"officialHtml":"https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg030108/ch02/type3/gov15/num1/Eg.htm","publicationDate":"2024-06-11"};a.deepEqual(proof.originalGazette,old);
 const paths=['assets/history-by-elections.json','sources/history-by-election-gazette-returns.json'],before=['c4668fb66b0fb2f112219c2e08422047b9027076','bd1da9b97d1eec66865ec417d7854d202b2fbe31'];
 a.deepEqual(proof.productionChanges,paths.map((path,i)=>({path,beforeBlob:before[i],changedOnly:ids.map(id=>({id,path:'winnerAnnouncement.independentReview',value:exact})),inverseExact:true})));
 const prior=structuredClone(manifest),source=structuredClone(canonical);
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
