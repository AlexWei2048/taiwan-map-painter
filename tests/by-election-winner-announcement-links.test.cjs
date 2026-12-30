const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-by-election-core.js'),manifest=require('../assets/history-by-elections.json');
test('Structured original winner announcement links use independent verified original, with honest minutes/planned labels',()=>{
 let n=0,counts={};for(const c of manifest.contests){const w=c.winnerAnnouncement;if(!w)continue;const l=C.winnerAnnouncementLink(c);a.ok(l,c.id);
 const level=w.evidenceLevel;counts[level]=(counts[level]||0)+1;
 if(level==='planned-publication-only'){a.equal(l.label,'当选公告计划（未核实）');a.equal(l.source,w.source)}
 else if(level==='publication-confirmed-by-minutes'){a.equal(l.label,'当选公告发布记录（会议纪要）');a.equal(l.source,w.source)}
 else if(level==='contemporary-reporting-original-notice-pending'){
  a.equal(c.id,'by:township:2003-06-28:金门县:金湖鎮');
  a.equal(w.date,null);a.equal(w.documentNumber,null);
  a.equal(w.reportedPlanDate,'2003-07-05');a.equal(w.publicationBefore,'2003-07-09');a.equal(w.reportDate,'2003-07-09');
  a.equal(w.reportedPlanSource,'https://kmfinance.kinmen.gov.tw/news.aspx?PageSize=20&n=952CB9373DDFC708&page=22783&sms=4FEFD09995C4BB81');
  a.equal(w.source,'https://www.matsu-news.gov.tw/news/article/165148');
  a.equal(w.researchPR,548);a.equal(w.evidenceReport,'sources/history-expansion/research/kinhu-2003-toucheng-2004-timeline/evidence.json');
  a.deepEqual(l,{label:'当选公告同期报道（7月5日拟公告，7月9日前已公告；原件待核）',source:w.source});
  const original=require('../sources/history-expansion/research/kinhu-2003-toucheng-2004-timeline/evidence.json').records.find(r=>r.contestId===c.id);
  a.equal(original.winnerAnnouncementDate,null);
  a.ok(original.observations.some(o=>o.event==='winnerCertificateDelivered'&&o.date===w.reportDate&&o.url===w.source&&o.locator.includes('此前公告')));
  for(const [key,value] of Object.entries({date:'2003-07-05',documentNumber:'unverified',reportedPlanDate:'2003-07-06',publicationBefore:'2003-07-10',reportDate:'2003-07-10',reportedPlanSource:'https://example.gov.tw/other',source:'https://example.gov.tw/other'})){
   a.equal(C.winnerAnnouncementLink({...c,winnerAnnouncement:{...w,[key]:value}}),null,key);
  }
  a.equal(C.winnerAnnouncementLink({...c,id:'other-contest'}),null);
 }
 else{a.equal(l.label,'当选公告');a.equal(l.source,w.independentReview?.visualReview===true?w.independentReview.source:w.source)}
 n++;
 }
 a.equal(n,45);a.equal(counts['publication-confirmed-by-minutes'],5);a.equal(counts['planned-publication-only'],1);a.equal(counts['contemporary-reporting-original-notice-pending'],1);a.equal(n-counts['contemporary-reporting-original-notice-pending'],44);
 const lan=manifest.contests.find(c=>c.id==='by:township:2025-02-15:台东县:兰嶼鄉');a.deepEqual(C.winnerAnnouncementLink(lan),{label:'当选公告',source:'https://web.cec.gov.tw/api/file/d0be47b5-59da-48da-b093-8fabc3e018a7.pdf#page=1'});
 a.deepEqual(C.winnerAnnouncementLink({winner_source:'https://example.gov.tw/a',result_source_status:'official-election-register-reprint'}),{label:'当选公告记录（市志）',source:'https://example.gov.tw/a'});a.equal(C.winnerAnnouncementLink({}),null);
});
