const test=require('node:test'),a=require('node:assert/strict');
const {publicCoverageNote,minorityVotingSummary}=require('../history-coverage.js');
test('Public archive notes omit uncast ballot details and keep other checks',()=>{
 for(const hidden of ['另有 9 張已領未投，不計入實投。','领票未投1票。','已领票 未投3张。']){
  a.equal(publicCoverageNote('选举人数123。'+hidden+'原始边界待核。'),'选举人数123。原始边界待核。');
  a.equal(publicCoverageNote(hidden),'');
 }
 a.equal(publicCoverageNote('已核实实投、有效票和无效票。'),'已核实实投、有效票和无效票。');
});
test('Public minority ballot table keeps four statistics without mutating raw ballot accounting',()=>{
 const raw={plainsCityOnly:[45,20,19,1,987],mountainCityOnly:[67,32,31,1,654]};
 const summary=minorityVotingSummary(raw);
 a.deepEqual(summary,{headers:['票种','选举人数','实投','有效票','无效票'],rows:[['平地',45,20,19,1],['山地',67,32,31,1]]});
 a.equal(raw.plainsCityOnly[4],987);a.equal(raw.mountainCityOnly[4],654);
});
