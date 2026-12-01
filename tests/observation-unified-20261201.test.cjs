const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../history-observation-core.js');
const H=require('../history-compare.js');
const D=require('../history-discovery.js');

const sample=()=>({year:2008,elections:[{office:'legislative',election_id:'e'}],contests:[{election_id:'e',electorate:'plains',contest_id:'p',valid_votes:100,seats:1}],candidacies:[{contest_id:'p',candidate_name:'甲',ballot_number:1,party_name:'新党',votes:100,elected_official:true}],rows:[{type:'legislative',level:'county',electorate:'plains',county:'台北市',name:'甲',number:1,party:'新党',votes:60},{type:'legislative',level:'county',electorate:'plains',county:'高雄市',name:'甲',number:1,party:'新党',votes:40}]});
test('minority county results reconcile against national candidates; no local seats',()=>{
 const s=sample(),m=H.summarize(s,'legislative','plains');
 assert.equal(m.all.complete,true);assert.equal(m.all.seats,null);
 assert.equal(m.counties.get('台北市').valid,60);
 s.rows[1].votes++;assert.equal(H.summarize(s,'legislative','plains').all.complete,false);
});
test('list candidates are people; personal votes do not exist',()=>{
 const s={year:2008,matchesOfficial:true,total:100,totalAssigned:1,parties:[{party:'新党',votes:100,seats:1,winners:[{name:'甲',rank:1,elected:true},{name:'乙',rank:2,elected:false},{name:'丙',disqualified:true}]}]};
 const r=C.listCandidateRecords(s);
 assert.equal(r.length,2);assert.ok(r.every(x=>x.votes===null&&x.share===null));
 assert.equal(r[1].elected,false);assert.equal(C.timelineRecords(r).length,2);
 assert.equal(C.listModel(s,3).parties[0].candidates,2);
 assert.equal(C.listModel(s,4).parties[0].candidates,null);
 assert.equal(C.listModel(s).parties[0].candidates,undefined);
});
test('party archive counts verified nomination records without inventing missing counts',()=>{
 const m=C.model(sample(),'legislative','plains','',String,true),r=D.partyArchiveRecord(m,'新党');
 assert.equal(r.candidates,1);assert.equal(r.seats,1);
 assert.equal(D.partyArchiveRecord(m,'不存在').candidates,undefined);
 assert.equal(C.model(sample(),'legislative','plains').parties[0].candidates,undefined);
});
