const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Core=require('../history-core.js');
const Legislative=require('../history-legislative.js');
const Data=require('../history-legislative-data.js');

function shard(year){
 return JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/history-legislative-'+year+'.json'),'utf8'));
}

test('actual party votes have all-area, county and town map levels without fabricated contest winners',()=>{
 const s=shard(2024),indexed=Core.index(s);
 const choices=Data.regionChoices(indexed,{year:2024,electorate:'party',county:'金门县'});
 assert.ok(choices.counties.includes('金门县'));
 assert.ok(choices.counties.includes('连江县'));
 assert.ok(choices.areas.length>=2);
 const national=Data.localResult(indexed,{year:2024,electorate:'party',scope:'all'});
 const county=Data.localResult(indexed,{year:2024,electorate:'party',scope:'county',county:'金门县'});
 const town=Data.localResult(indexed,{year:2024,electorate:'party',scope:'town',county:'金门县',area:choices.areas[0].value});
 assert.ok(national.overview.validVotes>10000000);
 assert.ok(county.overview.validVotes>0);
 assert.ok(town.overview.validVotes>0);
 assert.ok(county.overview.validVotes<national.overview.validVotes);
 assert.equal(county.overview.electedCount,null);
 assert.equal(town.overview.registeredVoters,null);
 assert.ok(county.result.candidacies.every(r=>r.elected_official===false));
 const csv=Data.exportCsv(s,{year:2024,electorate:'party',level:'national'});
 assert.match(csv,/不分区政党票/);
 assert.match(csv,/得票率/);
 assert.doesNotMatch(csv,/候选人,号次/);
 assert.match(csv,/金/);
});
test('combined legislative CSV preserves nationally elected minority candidates on their local vote rows',()=>{
 const s=shard(2024),csv=Data.exportCsv(s,{year:2024,electorate:'all',county:'高雄市'});
 const rows=csv.trim().split(/\r?\n/).map(line=>line.replace(/^\uFEFF/,'').match(/(?:"(?:[^"]|"")*"|[^,]+)(?=,|$)/g)?.map(cell=>cell.replace(/^"|"$/g,'').replace(/""/g,'"'))||[]);
 const target=(name)=>rows.find(row=>row[1]==='平地少数民族民代'&&row[2]==='高雄市'&&row[3]==='平地少数民族选区 · 桃源区'&&row[4]===name);
 assert.equal(target('陈莹')?.at(-1),'是');
 assert.equal(target('黄仁')?.at(-1),'是');
 assert.equal(target('郑天财 Sra‧Kacaw')?.at(-1),'是');
 assert.equal(target('高美珠')?.at(-1),'');
 assert.equal(rows.find(row=>row[1]==='不分区政党票'&&row[2]==='高雄市')?.at(-1),'');
});
test('1992 NCCU indigenous ballots resolve local results and retain the recorded two-vote difference',()=>{
 const s=Legislative.apply1992Local(shard(1992),require('../assets/history-legislative-1992-local.json')),indexed=Core.index(s);
 assert.deepEqual(Legislative.levels(1992,'mountain').map(([value])=>value),['county','town']);
 const county=Data.localResult(indexed,{year:1992,electorate:'mountain',scope:'county',county:'台南县'});
 const town=Data.localResult(indexed,{year:1992,electorate:'plains',scope:'town',county:'台北市',area:'北投区'});
 assert.deepEqual(['registeredVoters','ballotsCast','validVotes','invalidVotes'].map(k=>county.overview[k]),[303,102,96,6]);
 assert.equal(town.overview.validVotes,73);
 assert.equal(Data.localResult(indexed,{year:1992,electorate:'mountain',scope:'all'}).overview.validVotes,63831);
 for(const [electorate,total] of [['plains',49333],['mountain',63831]])for(const level of ['county','town']){
  const rows=s.rows.filter(r=>r.electorate===electorate&&r.level===level);
  assert.equal(rows.length,(level==='county'?(electorate==='mountain'?24:23):(electorate==='mountain'?363:359))*9);
  assert.equal(rows.reduce((sum,row)=>sum+row.votes,0),total);
 }
 assert.match(Data.exportCsv(s,{year:1992,electorate:'plains',level:'town'}),/北投区/);
});
test('old multi-seat district reports actual elected counts and unique candidates',()=>{
 const s=shard(2004),indexed=Core.index(s);
 const choices=Data.regionChoices(indexed,{year:2004,electorate:'regional',county:'台北市'});
 assert.ok(choices.areas.length>=2);
 const local=Data.localResult(indexed,{year:2004,electorate:'regional',scope:'district',county:'台北市',area:choices.areas[0].value});
 assert.equal(local.result.contests.length,1);
 assert.equal(local.overview.electedCount,local.result.candidacies.filter(c=>c.elected_official).length);
 assert.ok(local.overview.electedCount>1);
});

test('historic county overviews suppress multi-seat logos while all-area district maps show them',()=>{
 const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
 const method=app.match(/function drawHistoricalLegislativeRegionalLabels\([\s\S]*?\n}\nfunction renderLabels\(/)?.[0]||'';
 assert.match(method,/appendHistoricalLegislativeBadges\(group,transform,nationwide,interactive\)/);
  assert.match(app,/nationwide&&History2022View\.legislativeScale\?\.\(\)!=='district'/);
 const councilSeats=fs.readFileSync(path.join(__dirname,'../council-seats.js'),'utf8');
 assert.match(councilSeats,/data-history-legislative-seat-layer/);
 assert.match(councilSeats,/councilSeatPlacement\(f,seats.length,t,used,all\)/);
 assert.match(councilSeats,/data-seat-style':'council/);
 assert.match(app,/drawHistoricalLegislativeSeats\(layer,transform,interactive\)/);
});

test('national legislative turnout is ballot-specific and all available figures reconcile',()=>{
 const T=require('../history-legislative-turnout.js');
 for(const [year,ballots] of Object.entries(T.NATIONAL))for(const ballot of Object.keys(ballots)){
  const stat=T.national(+year,ballot);
  assert.ok(stat,'Unverified count '+year+' '+ballot);
  assert.equal(stat.ballotsCast,stat.validVotes+stat.invalidVotes);
  assert.ok(stat.turnout>0&&stat.turnout<=100);
 }
 assert.equal(T.national(2004,'party'),null);
 assert.equal(T.overall(1992).ballotsCast,9666021);
 const regional=Data.localResult(Core.index(shard(2004)),{year:2004,electorate:'regional',scope:'all'});
 assert.equal(regional.overview.registeredVoters,16258979);
 assert.equal(regional.overview.invalidVotes,77336);
 const party=Data.localResult(Core.index(shard(2004)),{year:2004,electorate:'party',scope:'all'});
 assert.equal(party.overview.registeredVoters,null);
 assert.equal(party.overview.historicalOverall.registeredVoters,16559254);
 const early=Data.localResult(Core.index(shard(1998)),{year:1998,electorate:'regional',scope:'all'});
 assert.equal(early.overview.registeredVoters,null);
 assert.equal(early.overview.historicalOverall.ballotsCast,10188302);
 const local=Data.localResult(Core.index(shard(2004)),{year:2004,electorate:'regional',scope:'county',county:'台北市'});
 assert.equal(local.overview.registeredVoters,null);
});

test('geographic legislative profiles enforce exact accepted-vote reconciliation',()=>{
 const turnout=require('../history-legislative-turnout.js');
 const base={validVotes:100,turnoutGroups:[{electorate:'regional',validVotes:100}]};
 const unmatched=turnout.enrich(base,{year:1998,electorate:'regional',scope:'county',county:'台北县'});
 assert.equal(unmatched.registeredVoters,undefined);
 assert.equal(unmatched.historicalOverall,null);
 assert.equal(turnout.national(2024,'regional').validVotes,13363780);
});


test('all five separate party-ballot elections have 368 individually audited township maps',()=>{
 const Historical=require('../history-presidential.js');
 const base=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/map-base.json'),'utf8'));
 const norm=x=>String(x||'').trim().replaceAll('臺','台').replaceAll('縣','县')
  .replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('區','区');
 const baseTown=x=>norm(x).replace(/[乡镇市区]$/u,'');
 const expected={2008:[25,12,9780573],2012:[22,11,13162072],2016:[22,18,12190139],
  2020:[22,19,14160138],2024:[22,16,13776736]};
 for(const [year,expectedValues] of Object.entries(expected)){
  const s=shard(Number(year));
  const geometry=Legislative.scopeGeometry(s,base,norm,Core.mergePaths,Historical.modernCounty,baseTown);
  const audit=Legislative.auditPartyTownVotes(s,geometry);
  assert.equal(audit.valid,true,year+' '+audit.errors.join('；'));
  assert.equal(audit.areas,368,year+' real townships');
  assert.deepEqual([audit.counties,audit.politicalParties,audit.votes],expectedValues);
  assert.equal(geometry.towns.length,368,year+' polygon coverage');
  const found=new Set(geometry.towns.map(t=>t.county+'|'+t.name));
  assert.ok(found.has('台北市|北投区'));
  assert.ok(found.has('金门县|金城镇'));
  assert.ok(found.has('连江县|南竿乡'));
  const district=s.rows.filter(r=>r.electorate==='party'&&r.level==='town'&&
    r.county==='台北市'&&r.town==='北投区');
  assert.equal(district.length,expectedValues[1],year+' North Taipei party count');
  const all=district.reduce((n,r)=>n+r.votes,0);
  const indexed=Core.index(s);
  const detail=Data.localResult(indexed,{year:Number(year),electorate:'party',
   scope:'town',county:'台北市',area:'北投区'});
  assert.equal(detail.overview.validVotes,all,year+' authentic local votes');
  assert.equal(detail.result.candidacies.reduce((n,r)=>n+r.votes,0),all);
 }
});

test('party township audit rejects fabricated totals or a dropped historic polygon',()=>{
 const s=shard(2024),Historical=require('../history-presidential.js');
 const norm=x=>String(x||'').trim().replaceAll('臺','台').replaceAll('縣','县')
  .replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('區','区');
 const base=JSON.parse(fs.readFileSync(path.join(__dirname,'../assets/map-base.json'),'utf8'));
 const geometry=Legislative.scopeGeometry(s,base,norm,Core.mergePaths,Historical.modernCounty,
  x=>norm(x).replace(/[乡镇市区]$/u,''));
 const corrupt={...s,rows:s.rows.map(r=>r.electorate==='party'&&r.level==='town'&&
  r.county==='台北市'&&r.town==='北投区'&&r.party==='民主进步党'?{...r,votes:r.votes+1}:r)};
 const invalid=Legislative.auditPartyTownVotes(corrupt,geometry);
 assert.equal(invalid.valid,false);
 assert.ok(invalid.errors.some(e=>e.includes('县市与乡镇市区政党票不一致')));
 const missing=Legislative.auditPartyTownVotes(s,{...geometry,towns:geometry.towns.slice(1)});
 assert.equal(missing.valid,false);
 assert.ok(missing.errors.some(e=>e.includes('缺少乡镇图形')));
});

test('1992 regional township votes reconcile with corrected official returns and retain partial turnout',()=>{
 const archive=require('../assets/history-legislative-1992-local.json');
 const s=Legislative.apply1992Local(shard(1992),archive),indexed=Core.index(s);
 const townRows=s.rows.filter(row=>row.electorate==='regional'&&row.level==='town');
 assert.equal(townRows.length,5105);
 assert.equal(new Set(townRows.map(r=>r.county+'|'+r.town)).size,363);
 assert.equal(townRows.filter(r=>r.name==='陈锡璞').reduce((sum,r)=>sum+r.votes,0),265);
 assert.equal(Data.localResult(indexed,{year:1992,electorate:'regional',scope:'all'}).overview.validVotes,9375608);
 const taipei=Data.localResult(indexed,{year:1992,electorate:'regional',scope:'town',county:'台北市',area:'松山区'});
 assert.deepEqual(['registeredVoters','ballotsCast','validVotes','invalidVotes'].map(k=>taipei.overview[k]),[142560,94320,93150,1170]);
 assert.equal(taipei.overview.electedCount,null);
 const kaohsiung=Data.localResult(indexed,{year:1992,electorate:'regional',scope:'town',county:'高雄市',area:'前镇区'});
 assert.deepEqual(['registeredVoters','ballotsCast','validVotes','invalidVotes'].map(k=>kaohsiung.overview[k]),[128591,null,95389,null]);
 assert.deepEqual(Data.regionChoices(indexed,{year:1992,electorate:'regional',scope:'town',county:'金门县'}).areas,[]);
 assert.match(Data.exportCsv(s,{year:1992,electorate:'regional',level:'town',county:'台北市'}),/松山区/);
});

 test('2024 party-list overview counts real nominees and official nationwide seats, not party rows',()=>{
 const indexed=Core.index(shard(2024));
 const all=Data.localResult(indexed,{year:2024,electorate:'party',scope:'all'}).overview;
 assert.equal(all.candidateCount,177);assert.equal(all.electedCount,34);assert.equal(all.partyCount,16);
 const local=Data.localResult(indexed,{year:2024,electorate:'party',scope:'county',county:'台北市'}).overview;
 assert.equal(local.candidateCount,null);assert.equal(local.electedCount,null);assert.equal(local.peopleMetrics[0].value,177);assert.equal(local.peopleMetrics[1].value,34);assert.equal(local.peopleComparison,false);
 const combined=Data.localResult(indexed,{year:2024,electorate:'all',scope:'all'}).overview;
 assert.equal(combined.electedCount,113);
 const minority=Data.localResult(indexed,{year:2024,electorate:'plains',scope:'county',county:'台北市'}).overview;
 assert.equal(minority.electedCount,null);assert.equal(minority.peopleMetrics[1].value,3);
 const Workspace=require('../history-workspace.js');
 assert.deepEqual(Workspace.overviewCards(all).filter(c=>c.group==='people').map(c=>c.value),['177','34','16']);
 assert.ok(!Workspace.overviewCharts(local,{office:'legislative',year:2024}).some(c=>c.type==='candidates'));
 });
