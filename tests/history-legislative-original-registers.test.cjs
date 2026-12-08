'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {matchCounty,rosterConflictIsGeographic}=require('../scripts/import_legislative_original_rosters.cjs');
const ds=[{contest_id:'a',district_name:'第1选举区'},{contest_id:'b',district_name:'第2选举区'}];
const cs=[{contest_id:'a',candidacy_id:'a1',candidate_name:'王明',ballot_number:1,elected_official:true},{contest_id:'b',candidacy_id:'b1',candidate_name:'李明',ballot_number:1,elected_official:false}];
const src=[['台北市',1,1,'王明',true],['台北市',2,1,'李明',false]];
test('exact original roster and winners match',()=>assert.equal(matchCounty(src,ds,cs).complete,true));
test('same count but different name, district or elected flag never passes',()=>{for(const s of [[['台北市',1,1,'王华',true],src[1]],[['台北市',2,1,'王明',true],src[1]],[['台北市',1,1,'王明',false],src[1]]])assert.equal(matchCounty(s,ds,cs).complete,false)});
test('missing or additional candidate cannot pass',()=>{assert.equal(matchCounty(src.slice(0,1),ds,cs).complete,false);assert.equal(matchCounty(src,ds,cs.slice(0,1)).complete,false)});
test('single district with county-only label can match source district 1',()=>assert.equal(matchCounty([src[0]],[{contest_id:'a',district_name:'台北市'}],[cs[0]]).complete,true));

test('1992 source votes must match when provided',()=>assert.equal(matchCounty([['台北市',1,1,'王明',true,99],src[1]],ds,cs).complete,false));
test('documented 2004 orthographic alias requires exact scope and votes',()=>{const a=[{contest_id:'b',candidacy_id:'b2',candidate_name:'刘一德',ballot_number:2,elected_official:false,votes:27691}],r=[['台北县',2,2,'劉ㄧ德',false]],ctx={year:2004,county:'新北市／台北县',corrections:[{year:2004,electorate:'regional',old_name:'刘ㄧ德',name:'刘一德',votes:27691,ballot_number:'2'}]};assert.equal(matchCounty(r,[ds[1]],a,ctx).complete,true);assert.equal(matchCounty(r,[ds[1]],[{...a[0],votes:27692}],ctx).complete,false);assert.equal(matchCounty(r,[ds[1]],a,{...ctx,year:2001}).complete,false)});

test('only the documented 1992 Lienchiang geographic conflict is separate from county roster evidence',()=>{
 const e={sourceConflict:true,conflictNote:'原始票表尚待复核：候选人票数对调及统计差额。'};
 assert.equal(rosterConflictIsGeographic(1992,'连江县',e),true);
 assert.equal(rosterConflictIsGeographic(1995,'连江县',e),false);
 assert.equal(rosterConflictIsGeographic(1992,'金门县',e),false);
 assert.equal(rosterConflictIsGeographic(1992,'连江县',{...e,conflictNote:'候选人名录冲突'}),false);
 assert.equal(rosterConflictIsGeographic(1992,'连江县',{...e,sourceConflict:false}),false);
 assert.equal(e.sourceConflict,true);
});
