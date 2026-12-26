const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'history-workspace.js'),'utf8'),moduleObject={exports:{}};
const localRequire=require('node:module').createRequire(path.join(root,'history-workspace.js'));
vm.runInNewContext(source,{module:moduleObject,exports:moduleObject.exports,require:localRequire,window:{OpenCC:require('../assets/opencc.js')}});
const W=moduleObject.exports,C=require('../history-core.js');
const raw=JSON.parse(fs.readFileSync(path.join(root,'assets/history-local-1994.json'),'utf8'));
const selection={office:'township',year:1994,electorate:'regional',scope:'county'};
const expected={'桃园县':[29,28,1,891365,646373,612280,34093],'台中县':[53,49,4,827426,667208,644150,23058],'苗栗县':[44,41,3,363697,295196,284990,10206],'彰化县':[55,53,2,804094,643674,614539,29135],'台南县':[86,84,2,703292,564270,552266,12004]};
const plain=x=>JSON.parse(JSON.stringify(x));
test('1994 township overview county choices include genuine partial archives, not only full contests',()=>{
 const i=C.index(raw),choices=W.overviewRegionChoices(i,selection).counties;
 assert.equal(choices.length,20);assert.equal(new Set(choices).size,20);
 for(const county of Object.keys(expected))assert.ok(choices.includes(county),county);
 for(const county of ['嘉义县','屏东县','金门县','台北市'])assert.ok(choices.includes(county),county);
});
test('five official county totals and candidate sex subtotals displayed without creating contests or votes',()=>{
 const i=C.index(raw),before=JSON.stringify(raw);
 for(const [county,v] of Object.entries(expected)){
  const row=W.overviewRegionData(i,{...selection,county}),o=row.overview;
  assert.equal(row.scopeStatus,'recorded');assert.equal(row.noElection,false);
  assert.deepEqual([o.candidateCount,o.gender.男,o.gender.女,o.registeredVoters,o.ballotsCast,o.validVotes,o.invalidVotes],v);
  assert.equal(row.result.contests.length,county==='彰化县'?6:0);
  const cards=Object.fromEntries(W.overviewCards(o).map(x=>[x.label,x.value]));
  assert.deepEqual([cards.候选人数,cards.男性候选人,cards.女性候选人],v.slice(0,3).map(String));
  assert.equal(cards.选举人数,v[3].toLocaleString('zh-CN'));assert.equal(cards.当选人数,undefined);
  assert.ok(!W.overviewCharts(o,selection).some(c=>c.type==='candidates'));
 }
 assert.equal(JSON.stringify(raw),before);
});
test('county total never leaks into town, all-area scope or a non-held city; malformed source fails closed',()=>{
 const i=C.index(raw),town=W.overviewRegionChoices(i,{...selection,county:'彰化县',scope:'town'}).areas[0];
 const t=W.overviewRegionData(i,{...selection,county:'彰化县',scope:'town',area:town.value});
 assert.equal(t.result.contests.length,1);assert.notEqual(t.overview.candidateCount,55);assert.notEqual(t.overview.registeredVoters,804094);
 const all=W.overviewRegionData(i,{...selection,county:'苗栗县',scope:'all'}),core=C.overview(C.filter(i,{year:1994,office:'township',electorate:'all'}));
 for(const k of ['registeredVoters','ballotsCast','validVotes','invalidVotes','candidateCount'])assert.equal(all.overview[k],core[k]);
 assert.equal(all.noElection,false);assert.match(all.overview.peopleNote,/仅统计已收录场次/);
 const city=W.overviewRegionData(i,{...selection,county:'台北市'});assert.equal(city.noElection,true);assert.equal(W.overviewCards(city.overview)[0].label,'选举状态');
 for(const mutate of [p=>p.county_summary.candidate_count++,p=>p.profiles[0].invalid_votes++,p=>p.election_date='1994-01-30',p=>p.summary_scope='town']){
  const copy=structuredClone(raw),p=copy.partialTownshipReturns.find(r=>r.county==='苗栗縣'&&r.summary_scope==='county');mutate(p);
  const o=W.overviewRegionData(C.index(copy),{...selection,county:'苗栗县'}).overview;
  assert.ok(o.candidateCount!==44||o.registeredVoters!==363697);
 }
});
