const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-by-election-core.js'),manifest=require('../assets/history-by-elections.json');
test('Structured original winner announcement links use independent verified original, with honest minutes/planned labels',()=>{
 let n=0,counts={};for(const c of manifest.contests){const w=c.winnerAnnouncement;if(!w)continue;const l=C.winnerAnnouncementLink(c);a.ok(l,c.id);
 const level=w.evidenceLevel;counts[level]=(counts[level]||0)+1;
 if(level==='planned-publication-only'){a.equal(l.label,'当选公告计划（未核实）');a.equal(l.source,w.source)}
 else if(level==='publication-confirmed-by-minutes'){a.equal(l.label,'当选公告发布记录（会议纪要）');a.equal(l.source,w.source)}
 else{a.equal(l.label,'当选公告');a.equal(l.source,w.independentReview?.visualReview===true?w.independentReview.source:w.source)}
 n++;
 }
 a.equal(n,34);a.equal(counts['publication-confirmed-by-minutes'],5);a.equal(counts['planned-publication-only'],1);
 a.deepEqual(C.winnerAnnouncementLink({winner_source:'https://example.gov.tw/a',result_source_status:'official-election-register-reprint'}),{label:'当选公告记录（市志）',source:'https://example.gov.tw/a'});a.equal(C.winnerAnnouncementLink({}),null);
});
