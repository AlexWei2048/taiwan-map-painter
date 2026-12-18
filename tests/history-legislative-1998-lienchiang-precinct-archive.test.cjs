'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const H=require('../history-legislative.js'),path='assets/historical-election-returns/1998-lienchiang-legislative-regional.json',archive=require('../'+path);
const scope={year:1998,office:'legislative',ballot:'regional',county:'连江县',town:''};
test('1998 Lienchiang county-area download does not leak to town, other years or ballots',()=>{
 a.deepEqual(H.regionalPrecinctDownload(scope),{path,count:8,label:'下载连江县逐所票表（JSON）'});
 for(const patch of [{year:1995},{year:2020},{office:'by-election'},{office:'mayor'},{ballot:'party'},{ballot:'plains'},{ballot:'mountain'},{county:'澎湖县'},{county:''},{town:'南竿乡'}])
   a.equal(H.regionalPrecinctDownload({...scope,...patch}),null);
 a.equal(H.regionalPrecinctDownload({year:2020,office:'legislative',ballot:'regional',county:'澎湖县',town:''}).count,119);
});
test('all 8 printed stations reconcile with unchanged upper turnout and candidate totals',()=>{
 const rows=archive.precincts, k='连江县';
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const totals=rs=>fields.map(f=>rs.reduce((n,r)=>n+r[f],0));
 const existing=require('../assets/history-legislative-turnout-1998.json').ballots.regional;
 const existingVotes=require('../assets/history-legislative-1998.json').rows.filter(r=>r.county===k&&r.electorate==='regional');
 a.deepEqual(rows.map(r=>r.station),['0001','0002','0003','0004','0005','0006','0007','0008']);
 a.equal(new Set(rows.flatMap(r=>r.villagesAsPrinted)).size,22);
 a.deepEqual(rows.filter(r=>r.scope==='single-village').map(r=>r.villagesAsPrinted),[['介壽村']]);
 a.equal(rows.filter(r=>r.scope==='combined-villages').length,7);
 for(const r of rows){
   a.equal(r.votes[0],r.valid_votes);
   a.equal(r.valid_votes+r.invalid_votes,r.ballots_cast);
   a.ok(r.ballots_cast<=r.registered_voters);
   a.equal(r.villageId,undefined);
 }
 for(const t of Object.keys(existing.town[k])){
   const subtotal=totals(rows.filter(r=>r.town===t));
   a.deepEqual(subtotal,existing.town[k][t]);
   a.equal(subtotal[2],existingVotes.find(r=>r.town===t&&r.level==='town').votes);
 }
 a.deepEqual(totals(rows),existing.county[k]);
 a.equal(totals(rows)[2],existingVotes.find(r=>r.level==='county').votes);
 a.doesNotMatch(fs.readFileSync(path,'utf8'),/领票未投|領票未投|issued_not_cast|issuedNotCast|ballots_issued|unused/);
});
