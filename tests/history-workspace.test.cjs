'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

const Workspace=require('../history-workspace.js');

test('history selection normalizes incompatible office, level, electorate and metric combinations',()=>{
 assert.deepEqual(Workspace.normalizeSelection({year:1996,office:'mayor',level:'district',electorate:'all',metric:'seats',view:'bad'},[2022]),{
  year:2022,office:'mayor',electorate:'regional',county:'',level:'county',metric:'party',candidate:'',party:'',view:'candidates'
 });
 assert.deepEqual(Workspace.normalizeSelection({year:2022,office:'council',level:'town',electorate:'mountain',metric:'seats',view:'overview'},[2022]),{
  year:2022,office:'council',electorate:'minority',county:'',level:'town',metric:'party',candidate:'',party:'',view:'overview'
 });
 assert.equal(Workspace.normalizeSelection({office:'township',level:'county',electorate:'plains'},[2022]).level,'county');
 assert.equal(Workspace.normalizeSelection({office:'mayor',metric:'vote'},[2022]).metric,'share','Old combined view defaults to vote share');
 for(const metric of ['share','votes'])assert.equal(Workspace.normalizeSelection({office:'mayor',metric},[2022]).metric,metric,'Restore distinct color scales');
 for(const metric of ['share','votes'])assert.equal(Workspace.normalizeSelection({office:'council',metric},[2022]).metric,metric);
});

test('workspace offers the correct geography levels and electorate choices',()=>{
 assert.deepEqual(Workspace.levelOptions('mayor'),[['county','县市'],['town','乡镇市区']]);
 assert.deepEqual(Workspace.levelOptions('council'),[['district','选举区'],['county','县市'],['town','乡镇市区']]);
 assert.deepEqual(Workspace.levelOptions('township'),[['town','乡镇市区'],['county','县市']]);
 assert.deepEqual(Workspace.electorateOptions('council').map(item=>item[0]),['all','regional','minority']);
 assert.deepEqual(Workspace.electorateOptions('mayor'),[['regional','选举']]);
});

test('all councillor identities keep separate turnout cards and never create a combined turnout',()=>{
 const overview={turnout:null,turnoutGroups:[
  {electorate:'regional',registeredVoters:100,ballotsCast:70,validVotes:68,invalidVotes:2,turnout:70},
  {electorate:'plains',registeredVoters:40,ballotsCast:30,validVotes:29,invalidVotes:1,turnout:75},
  {electorate:'mountain',registeredVoters:20,ballotsCast:18,validVotes:18,invalidVotes:0,turnout:90}
 ]};
 const cards=Workspace.turnoutCards(overview,{office:'council',electorate:'all'});
 assert.deepEqual(cards.map(card=>card.electorate),['regional','plains','mountain']);
 assert.deepEqual(cards.map(card=>card.title),['区域议员','平地少数民族议员','山地少数民族议员']);
 assert.equal(cards.some(card=>card.electorate==='all'),false);
 assert.equal(cards.length,3);
 assert.deepEqual(cards.map(card=>card.validVotes),[68,29,18]);
 assert.deepEqual(cards.map(card=>Number(card.validRate.toFixed(2))),[97.14,96.67,100]);
});

test('single-electorate overview produces one explicit card even when turnout is unavailable',()=>{
 const cards=Workspace.turnoutCards({turnout:null,turnoutGroups:[{electorate:'regional',registeredVoters:null,ballotsCast:null,turnout:null}]},{office:'mayor',electorate:'regional'});
 assert.deepEqual(cards,[{electorate:'regional',title:'投票统计',registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null,turnout:null,validRate:null}]);
 const partial=Workspace.turnoutCards({turnoutGroups:[{electorate:'regional',validVotes:100,partial:{validVotes:'1/2区'}}]},{office:'mayor'});
 assert.deepEqual(partial[0].partial,{validVotes:'1/2区'});
});

test('historical feature presentation keeps councillor geography neutral and every party visible',()=>{
 const view=Workspace.featurePresentation({office:'council',metric:'party',region:{party:'甲党',partyCounts:new Map([['甲党',3],['乙党',3],['无党籍',1]])}});
 assert.equal(view.fill,'#f0f3ed');
 assert.deepEqual(view.badgeItems,[{party:'甲党',seats:3},{party:'乙党',seats:3},{party:'无党籍',seats:1}]);
 assert.match(view.tooltip,/甲党 3席/);assert.match(view.tooltip,/乙党 3席/);assert.match(view.tooltip,/无党籍 1席/);
});

test('township distribution describes the vote leader without implying election',()=>{
 const view=Workspace.featurePresentation({office:'mayor',level:'town',metric:'party',region:{top:{name:'候选人甲',party:'甲党',votes:1200},share:55.5}});
 assert.match(view.ariaLabel,/最高票/);
 assert.doesNotMatch(view.ariaLabel,/当选/);
 assert.deepEqual(view.badgeItems,[]);
});

test('councillor badge layout falls back to an indexed external card when space is tight',()=>{
 const layout=Workspace.badgeFallback({districtNumber:'7',partyCount:6,inside:false});
 assert.deepEqual(layout,{mode:'indexed',label:'7',leader:true,keyboardLabel:'第7选举区，6个政党当选'});
 assert.equal(Workspace.badgeFallback({districtNumber:'2',partyCount:2,inside:true}).mode,'badges');
});

test('candidate result rows search and filter by stable candidacy data without inferring winners',()=>{
 const rows=[
  {candidacy_id:'b',candidate_name:'王乙',party_name:'乙党',ballot_number:'2',votes:90,elected_official:false,elected_mark:''},
  {candidacy_id:'a',candidate_name:'张甲',party_name:'甲党',ballot_number:'1',votes:100,elected_official:true,elected_mark:'*'},
  {candidacy_id:'c',candidate_name:'赵丙',party_name:'甲党',ballot_number:'3',votes:80,elected_official:false,elected_mark:'?'}
 ];
 assert.deepEqual(Workspace.candidateRows(rows,{party:'甲党'}).map(row=>row.candidacy_id),['a','c']);
 assert.deepEqual(Workspace.candidateRows(rows,{search:'王'}).map(row=>row.candidacy_id),['b']);
 assert.equal(Workspace.candidateRows(rows,{party:'甲党'})[1].elected_official,false);
});

test('overview cards expose nine ordered combined metrics including election rate while charts group electorates',()=>{
 const cards=Workspace.overviewCards({candidateCount:12,electedCount:3,validVotes:1234,invalidVotes:null,incumbentCount:2});
 assert.deepEqual(cards.map(card=>card.label),['选举人数','投票人数','投票率','有效票','无效票','有效率','候选人数','当选人数','当选率']);
 assert.deepEqual(cards.map(card=>card.value),['暂无资料','暂无资料','暂无资料','1,234','暂无资料','暂无资料','12','3','25.00%']);
 const complete=Workspace.overviewCards({candidateCount:12,electedCount:3,registeredVoters:100,ballotsCast:73,validVotes:70,invalidVotes:3,turnout:73});
 assert.deepEqual(complete.map(card=>card.value),['100','73','73.00%','70','3','95.89%','12','3','25.00%']);
 const summed=Workspace.overviewCards({candidateCount:12,electedCount:3,registeredVoters:160,ballotsCast:118,validVotes:115,invalidVotes:3,turnout:73.75,
  turnoutGroups:[{electorate:'regional'},{electorate:'mountain'}]});
 assert.deepEqual(summed.map(card=>card.value),['160','118','73.75%','115','3','97.46%','12','3','25.00%']);
 assert.match(summed[0].detail,/类别加总/);
});

test('overview chart models use real ratios and never draw guessed vote segments',()=>{
 const single=Workspace.overviewCharts({candidateCount:12,electedCount:3,
  turnoutGroups:[{electorate:'regional',registeredVoters:100,ballotsCast:73,validVotes:70,invalidVotes:3,turnout:73}]},
  {office:'mayor',electorate:'regional'});
 assert.deepEqual(single.map(c=>c.type),['participation','ballots','candidates']);
 assert.equal(single[0].bars[0].percent,73);
 assert.equal(Number(single[1].bars[0].percent.toFixed(2)),95.89);
 assert.equal(single[0].bars[0].first+single[0].bars[0].second,100);
 assert.equal(single[1].bars[0].first+single[1].bars[0].second,73);
 assert.equal(single[2].percent,25);
 const unknown=Workspace.overviewCharts({candidateCount:3,electedCount:1,
  turnoutGroups:[{electorate:'regional',registeredVoters:100,ballotsCast:null,validVotes:70,invalidVotes:3}]},
  {office:'mayor',electorate:'regional'});
 assert.equal(unknown[0].bars[0].percent,null);
 assert.equal(unknown[1].bars[0].percent,null);
 const inconsistent=Workspace.overviewCharts({candidateCount:3,electedCount:1,
  turnoutGroups:[{electorate:'regional',registeredVoters:100,ballotsCast:73,validVotes:75,invalidVotes:3}]},
  {office:'mayor',electorate:'regional'});
 assert.equal(inconsistent[1].bars[0].percent,null);
});

test('all council electorates have distinct vote charts and one candidate comparison',()=>{
 const summary={candidateCount:7,electedCount:3,turnoutGroups:[
  {electorate:'regional',registeredVoters:100,ballotsCast:70,validVotes:68,invalidVotes:2,turnout:70},
  {electorate:'plains',registeredVoters:40,ballotsCast:30,validVotes:29,invalidVotes:1,turnout:75},
  {electorate:'mountain',registeredVoters:20,ballotsCast:18,validVotes:18,invalidVotes:0,turnout:90}
 ]};
 const charts=Workspace.overviewCharts(summary,{office:'council',electorate:'all'});
 assert.deepEqual(charts.map(c=>c.title),['区域议员','平地少数民族议员','山地少数民族议员','候选与当选对比']);
 assert.deepEqual(charts.slice(0,3).map(c=>c.bars[0].percent),[70,75,90]);
 assert.deepEqual(charts.slice(0,3).map(c=>c.bars[1].percent.toFixed(2)),['97.14','96.67','100.00']);
 assert.equal(charts.at(-1).percent,3/7*100);
 assert.equal(charts.filter(c=>c.type==='participation'||c.type==='ballots').length,0);
});

test('county mayor drill-down changes only the map level and county scope',()=>{
 assert.deepEqual(Workspace.drilldownSelection({year:2022,office:'mayor',county:'',level:'county'},'台北市'),{year:2022,office:'mayor',county:'台北市',level:'town'});
 assert.equal(Workspace.drilldownSelection({office:'council',level:'district'},'台北市'),null);
});

test('historical export stem includes year, normalized office, scope and metric',()=>{
 assert.equal(Workspace.exportStem({year:2022,office:'council',county:'台北市',metric:'party'}),'2022-县市议员-台北市-当选席次');
 assert.equal(Workspace.exportStem({year:2022,office:'mayor',county:'',level:'town',metric:'share'}),'2022-县市长-全台-得票率');
 assert.equal(Workspace.exportStem({year:2022,office:'mayor',county:'',level:'town',metric:'votes'}),'2022-县市长-全台-得票数');
 assert.equal(Workspace.exportStem({year:2004,office:'legislative',county:'',level:'district',metric:'party'}),'2004-立法机构民代-全台-当选席次');
});

test('historical CSV uses one simplified column per value, percent text and safe escaped formulas',()=>{
 const result={contests:[{contest_id:'1',county_name:'台北市',district_name:'台北市',electorate:'regional'}],
  candidacies:[{contest_id:'1',candidate_name:'张甲',party_name:'=危险',ballot_number:'1',votes:500,vote_share:52.345,elected_official:true}]};
 const csv=Workspace.historyCsv(result,{year:2022,office:'mayor'});
 assert.match(csv,/"年份","选举类别","县市","选区","候选人","性别","选举时现任","政党","号次","得票数","得票率","当选"/);
 assert.match(csv,/张甲/);assert.match(csv,/52\.35%/);
 assert.match(csv,/"'=危险"/);assert.match(csv,/"是"/);
 assert.doesNotMatch(csv,/规范名称|官方名称|官方当选/);
});
test('presidential CSV differentiates lead and deputy candidates at both map levels',()=>{
 const selection={year:2020,office:'president'};
 const csv=Workspace.historyCsv({contests:[{contest_id:'pres-1',county_name:'台北市',district_name:'台北市'}],
  candidacies:[{contest_id:'pres-1',candidate_name:'蔡英文',deputy_name:'赖清德',
   party_name:'民主进步党',votes:100,vote_share:55.5,elected_official:true}]},selection);
 const header=csv.replace(/^\uFEFF/,'').split('\r\n')[0];
 assert.match(header,/"正领导人候选人","副领导人候选人"/);
 assert.doesNotMatch(header,/"选区","候选人"/);
 assert.match(csv,/"蔡英文","赖清德"/);
 const town=Workspace.presidentialTownCsv({rows:[
  {level:'town',type:'president',county:'台北市',town:'中正区',name:'蔡英文',deputy_name:'赖清德',
   party:'民主进步党',votes:123,number:1,elected:true},
  {level:'town',type:'president',county:'台北市',town:'中正区',name:'韩国瑜',deputy_name:'张善政',
   party:'中国国民党',votes:77,number:2,elected:false}
 ]},{...selection,county:'台北市'});
 const townHeader=town.replace(/^\uFEFF/,'').split('\r\n')[0];
 assert.match(townHeader,/"正领导人候选人","副领导人候选人"/);
 assert.match(town,/"61.50%","是"/);
 assert.doesNotMatch(townHeader,/"乡镇市区","候选人"/);
});
test('CSV historical export orders districts numerically and candidates by votes',()=>{
 const contests=[
  {contest_id:'d10',county_name:'台北市',county_name_official:'臺北市',district_name:'第10选区',district_name_official:'第10選區',electorate:'regional'},
  {contest_id:'d2',county_name:'台北市',county_name_official:'臺北市',district_name:'第2选区',district_name_official:'第2選區',electorate:'regional'},
  {contest_id:'d1',county_name:'台北市',county_name_official:'臺北市',district_name:'第1选区',district_name_official:'第1選區',electorate:'regional'}
 ];
 const candidacies=[
  {contest_id:'d10',candidate_name:'张十',votes:300},
  {contest_id:'d1',candidate_name:'张低',votes:1},
  {contest_id:'d2',candidate_name:'张二',votes:400},
  {contest_id:'d1',candidate_name:'张高',votes:500}
 ];
 const csv=Workspace.historyCsv({contests,candidacies},{year:2022,office:'council'});
 assert.deepEqual([...csv.matchAll(/"张(高|低|二|十)"/g)].map(match=>match[1]),['高','低','二','十']);
 const ordered=Workspace.candidateRows([
  {candidate_name:'张十',county_name:'台北市',district_name:'第10选区',electorate:'regional',votes:300},
  {candidate_name:'张二',county_name:'台北市',district_name:'第2选区',electorate:'regional',votes:400}
 ],{office:'council'});
 assert.deepEqual(ordered.map(row=>row.candidate_name),['张二','张十']);
});

test('historical legislative election ids are not shown to visitors',()=>{
 assert.equal(Workspace.readableElectionName('legislative:2004:regional'),'2004年立法机构民代选举 · 区域民代');
 assert.equal(Workspace.readableElectionName('legislative:2004:party'),'2004年立法机构民代选举 · 不分区民代');
 assert.equal(Workspace.readableElectionName('legislative:2024:party'),'2024年立法机构民代选举 · 不分区民代');
 const card=Workspace.turnoutCards({turnoutGroups:[{electorate:'plains',registeredVoters:10}]},{office:'legislative',year:2004});
 assert.equal(card[0].title,'平地少数民族民代');
});


test('1994 governor township scope exposes county aggregates and individual township turnout',()=>{
 const snapshot=require('../assets/history-governor-1994.json');
 const Core=require('../history-core.js');
 const indexed=Core.index(snapshot);
 const all=Workspace.governorRegionData(indexed,{office:'governor',year:1994,scope:'all'});
 assert.equal(all.overview.registeredVoters,11184258);
 assert.equal(all.overview.ballotsCast,8517124);
 const county=Workspace.governorRegionData(indexed,{office:'governor',year:1994,scope:'county',county:'台北县'});
 const countyTowns=Workspace.governorRegionData(indexed,{office:'governor',year:1994,scope:'town',county:'台北县',area:''});
 assert.equal(countyTowns.overview.registeredVoters,county.overview.registeredVoters);
 assert.equal(countyTowns.overview.ballotsCast,county.overview.ballotsCast);
 const first=snapshot.townProfiles.find(x=>x.county==='台北县');
 const town=Workspace.governorRegionData(indexed,{office:'governor',year:1994,scope:'town',county:first.county,area:first.town});
 assert.equal(town.overview.registeredVoters,first.registered_voters);
 assert.equal(town.overview.ballotsCast,first.ballots_cast);
 assert.equal(town.overview.validVotes,first.valid_votes);
 assert.equal(town.overview.invalidVotes,first.invalid_votes);
 assert.equal(town.townVotesVerified,true);
 const tainan=Workspace.governorChoices(snapshot,{year:1994,county:'台南市'},x=>x).areas.map(x=>x.value);
 assert.ok(tainan.includes('中区、西区（合并）'));
 assert.equal(tainan.includes('中区'),false);assert.equal(tainan.includes('西区'),false);
});
