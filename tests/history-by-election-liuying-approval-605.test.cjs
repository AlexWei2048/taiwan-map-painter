'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const d=require('../assets/history-by-elections.json'), core=require('../history-by-election-core.js'), e=require('../sources/history-expansion/research/2007-liuying-commission-minutes/evidence.json');
test('Liuying result approval is not a winner notice or a complete election return',()=>{
 const row=d.contests.find(x=>x.id===e.contestId), m=row.catalogVerification.resultApproval, s=e.sources.find(x=>x.id==='minutes204');
 a.equal(m.date,'2007-12-06');a.notEqual(m.date,row.date);a.notEqual(m.date,e.dateRoles.scheduledWinnerNotice);a.equal(m.actualWinnerNoticeDate,null);
 a.deepEqual([m.meetingNumber,m.source,m.sha256,m.pdfPage,m.resultAttachmentLocated],[204,s.url,s.sha256,1,false]);
 a.deepEqual([row.status,row.candidates,row.turnout,row.catalogVerification.officialResultPending],['catalog-only',null,null,true]);
 a.equal(row.partial_candidate_returns.rows[0].elected,null);a.ok(core.completeness(d).tasks.some(x=>x.id===row.id&&x.field==='tickets'));a.deepEqual(core.validate(d),[]);
});
