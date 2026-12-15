'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),a=require('../sources/history-expansion/township-taipei-1990-official.json'),L=require('../history-local.js');
test('1990 Taipei County roster is complete for votes and seats only',()=>{
 const r=C.taipeiTownship1990Coverage(a),e=r.counties[0];
 assert.equal(e.county,'新北市／台北县');assert.equal(e.status,'partial_verified');assert.equal(r.all.status,'partial');
 assert.equal(e.contests,29);assert.equal(e.candidates,78);assert.equal(e.townRows,0);
 assert.equal(C.matrixEntry(r,'台北市',1990,'township').status,'na');
 assert.equal(C.matrixEntry(r,'原高雄县',1990,'township').status,'unknown');
 const metrics=Object.fromEntries(e.metrics.map(m=>[m.label,[m.complete,m.total]]));
 assert.deepEqual(metrics['原表候选人票数'],[78,78]);assert.deepEqual(metrics['可读姓名'],[74,78]);
 assert.deepEqual(metrics['正式推荐政党'],[0,78]);assert.deepEqual(metrics['独立原表四项投票统计'],[29,29]);
 assert.deepEqual(e.archiveOverview,{registered_voters:1752767,ballots_cast:1146382,valid_votes:1100600,invalid_votes:45782});
 assert.equal(a.county_partial_statistics.registered_voters,1752767);
 assert.equal(a.county_partial_statistics.ballots_cast,null);
 assert.deepEqual(a.name_review.map(x=>x.name),['蔡火石','劉文秀','林慶麒']);
 assert.equal(a.towns.find(t=>t.town==='貢寮鄉').candidates[1].gender,'女');assert(!L.years('township',true).includes(1990));
});
test('right-to-left page continuations use original town names and do not create new seats',()=>{
 const r=C.taipeiTownship1990Coverage(a),d=r.counties[0].archiveTownships;
 const town=d.find(t=>t.town==='土城鄉').candidates, bali=d.find(t=>t.town==='八里鄉').candidates;
 assert.deepEqual(town.map(x=>x.pdf_page),[2,2,3,3,3]);assert.equal(town.find(x=>x.elected).votes,19901);
 assert.deepEqual(bali.map(x=>x.pdf_page),[3,4]);assert.equal(bali[1].votes,3652);assert.equal(bali[1].elected,false);
 assert.equal(d.find(t=>t.town==='瑞芳鎮').candidates[1].affiliation_as_printed,null);
 assert.equal(d.find(t=>t.town==='板橋市').candidates[1].affiliation_as_printed,'無');
 for(const mut of [
  b=>b.towns[12].candidates[2].pdf_page=2,
  b=>b.towns[0].candidates[3].votes++,
  b=>b.towns[0].candidates[3].elected=false,
  b=>b.towns[0].candidates[3].party='中國國民黨',
  b=>b.towns[22].town='八里區',
  b=>b.towns[0].statistics={},
  b=>b.official_overview.towns[0].statistics.valid_votes++,
  b=>b.official_overview.towns[0].town='三重市',
  b=>b.official_overview.county_statistics.ballots_cast++,
  b=>b.official_overview.source.sha256='wrong',
  b=>b.county_partial_statistics.ballots_cast=1146309,
  b=>b.date='1986-01-01',
 ]){const b=structuredClone(a);mut(b);assert.throws(()=>C.taipeiTownship1990Coverage(b));}
});

test('independent official overview feeds 78 archive candidates without changing votes, seats or boundaries',()=>{const A=require('../history-early-local-archive.js'),r=C.taipeiTownship1990Coverage(a),e=r.counties[0],rows=A.records(r);assert.equal(rows.length,78);assert.equal(rows.filter(x=>x.elected).length,29);assert.equal(rows.reduce((n,x)=>n+x.votes,0),1100600);assert(rows.every(x=>Number.isFinite(x.share)&&x.statistics&&x.statistics.ballots_cast===x.statistics.valid_votes+x.statistics.invalid_votes));assert.equal(new Set(rows.map(x=>x.district)).size,29);assert.equal(e.centralEarlySections[0].rows.length,30);assert.equal(e.centralEarlySections[0].rows[0][2],1146382);assert.equal(e.archiveTownships.find(x=>x.town==='中和市').statistics.valid_votes,113598);});
