'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-by-election-core.js'),m=require('../assets/history-by-elections.json'),p=require('../reports/research-handoffs/20261228-closed537-549-584-original-notice-link-reuse.json'),fs=require('node:fs');
const byId=id=>m.contests.find(x=>x.id===id);
test('Five exact minutes-based notice links distinguish decisions, dispatch, and plans without changing election results',()=>{
 a.deepEqual(C.validate(m),[]);
 for(const x of p.actualRuntime.diffs){
  const c=byId(x.id);a.deepEqual(C.winnerAnnouncementLink(c),x.new);
  for(const d of [{date:'1999-01-01'},{seats:2},{candidates:c.candidates.map(w=>({...w,votes:w.votes+(w.elected?1:0)}))}])a.equal(C.winnerAnnouncementLink({...c,...d}),null);
  if(c.winnerAnnouncementEvidence)for(const d of [{date:'2024-04-19'},{plannedDate:'2024-04-20'},{source:'https://example.gov.tw/file.pdf'},{sourceSha256:'0'.repeat(64)},{dispatchDate:'2024-04-19'},{documentNumber:'no'},{evidenceLevel:'original-notice'},{winnerAsReported:{name:'wrong',votes:1}}])a.equal(C.winnerAnnouncementLink({...c,winnerAnnouncementEvidence:{...c.winnerAnnouncementEvidence,...d}}),null);
 }
 for(const x of p.oldExisting537Links)a.deepEqual(C.winnerAnnouncementLink(byId(x.id)),{label:x.label,source:x.source});
 for(const scope of Object.values(p.scopes))for(const x of scope){const c=byId(x.id);a.deepEqual(c.candidates,x.candidates);a.deepEqual(c.turnout,x.turnout);a.equal(c.seats,x.seats);}
 a.equal(p.dataIncrement,0);a.equal(p.taskDelta,0);
 a(fs.readFileSync('history-by-election-ui.js','utf8').includes('core.winnerAnnouncementLink(c)'));
});
