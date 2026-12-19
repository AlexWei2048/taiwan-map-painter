'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json'),e=r('research/1989-1990-taoyuan/evidence');
const blank=office=>({office,year:1990,counties:[],all:{metrics:[],coverageNotes:[],verificationReports:[],candidates:0,contests:0}});
test('Taoyuan 1989 mayor and 1990 county statistics retain correct levels',()=>{
 for(const office of ['council','township']){const o=C.appendTaoyuanEarly(blank(office),e),x=o.counties[0];a.equal(x.county,'桃园市／桃园县');a.equal(x.metrics[0].complete,4);a.equal(x.candidates,0);a.equal(x.contests,0);a.equal(x.taoyuanEarlyEvidence.profile.elected_count,office==='council'?56:null);}
 const m=r('mayor-1989-secondary-staging'),o=C.appendTaoyuanEarly(C.earlyLocalCoverage(m,'mayor'),e,m);a.equal(o.counties.find(x=>x.county==='桃园市／桃园县').taoyuanEarlyEvidence.profile.valid_votes,574198);
});
test('Provincial percentages match the existing 66 cells without reverse calculating votes',()=>{
 const old=r('provincial-council-1989-taoyuan-town-secondary'),o=blank('provincial-council');o.year=1989;o.counties=[{county:'桃园市／桃园县',metrics:[],coverageNotes:[],verificationReports:[]}];
 const x=C.appendTaoyuanEarly(o,e,old).counties[0];a.equal(x.metrics[0].complete,132);a.equal(x.taoyuanEarlyEvidence.record.provincial_percentages.exact_rounding_agreements,66);
 const z=structuredClone(e);z.provincial_percentages.candidate_percentages_as_printed['黃玉嬌'][0]='12.44';a.throws(()=>C.appendTaoyuanEarly(o,z,old),/原桃园县早期选举档案核验失败/);
});
test('Reject inconsistent ballots and mixed ballot categories',()=>{
 for(const f of [x=>x.yearbook_profiles[0].valid_votes++,x=>x.yearbook_profiles[3].registered++,x=>x.yearbook_profiles[1].scope='town']){const z=structuredClone(e);f(z);a.throws(()=>C.appendTaoyuanEarly(blank('township'),z),/原桃园县早期选举档案核验失败/);}
});
test('Guishan adds only four 1990 township statistics, separate from county totals',()=>{
 const x=C.appendTaoyuanEarly(blank('township'),e).counties[0];
 a.deepEqual(x.centralEarlySections[0].rows,[['龜山鄉',53100,40258,39058,1200]]);
 a.deepEqual(x.centralEarlySections[0].headers,['乡镇','选举人数','投票人数','有效票','无效票']);
 a.equal(x.taoyuanEarlyEvidence.profile.registered,779087);
 a.equal(x.candidates,0);a.equal(x.contests,0);
 a.equal(C.appendTaoyuanEarly(blank('council'),e).counties[0].centralEarlySections,undefined);
});
test('Reject Guishan statistics with wrong date, geographic level or inconsistent ballots',()=>{
 for(const mutate of [d=>d.date='1994-01-29',d=>d.scope='county',d=>d.statistics.invalid_votes=1199]){
  const tampered=structuredClone(e);mutate(tampered.guishan_township_profile);
  a.throws(()=>C.appendTaoyuanEarly(blank('township'),tampered),/原桃园县早期选举档案核验失败/);
 }
});

test('Luzhu admits only the 1990 electorate and preserves Guishan and county denominators',()=>{
 const x=C.appendTaoyuanEarly(blank('township'),e).counties[0];
 a.deepEqual(x.centralEarlySections[0].rows,[['龜山鄉',53100,40258,39058,1200]]);
 a.deepEqual(x.centralEarlySections[1].rows,[['蘆竹鄉',32083,'其余票务三项原印有1票差异，暂不填入']]);
 a.equal(x.taoyuanEarlyEvidence.profile.registered,779087);
 a.equal(x.taoyuanEarlyEvidence.profile.ballots_cast,588471);
 const metric=x.metrics.find(m=>m.label.startsWith('芦竹乡'));
 a.equal(metric.complete,1);a.equal(metric.total,4);
});
test('Luzhu rejects any attempted fill of the three held vote cells',()=>{
 for(const f of [l=>l.statistics.ballots_cast=27680,l=>l.scope='county',l=>l.date='1994-01-29',l=>l.statistics.registered_voters=32082]){
  const x=structuredClone(e);f(x.luzhu_township_electorate);
  a.throws(()=>C.appendTaoyuanEarly(blank('township'),x),/原桃园县早期选举档案核验失败/);
 }
});
