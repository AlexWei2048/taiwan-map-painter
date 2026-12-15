const test=require('node:test'),assert=require('node:assert/strict'),D=require('../history-discovery.js');
test('history search recognizes year, office and historical county separately',()=>{assert.deepEqual(D.parseQuery('2022年台北市长'),{year:2022,office:'mayor',county:'台北市',keyword:''});assert.equal(D.parseQuery('2022年台北市县市长').county,'台北市');assert.equal(D.countyMatches('台北县',2022),false);assert.equal(D.partition('高雄市',2006),'合并前市');assert.equal(D.partition('高雄市',2022),'合并后市')});
test('candidate search preserves names and distinguishes party and candidate modes',()=>{const rows=[{name:'李乾',party:'甲党',year:2022},{name:'李甲',party:'乙党',year:2018}];assert.equal(D.searchRows(rows,'乾','candidate').length,1);assert.equal(D.searchRows(rows,'甲党','party').length,1);assert.equal(D.searchRows(rows,'甲党','candidate').length,0)});

test('Region vote-share trend separates different merger jurisdictions and retains missing values',()=>{const rec=[{office:'mayor',y:2006,entry:{complete:true,valid:100,seats:1,parties:{甲党:{share:60,votes:60,seats:1},乙党:{share:40,votes:40,seats:0}},profile:{turnout:70,registered:200}}},{office:'mayor',y:2010,entry:{complete:true,valid:100,seats:1,parties:{甲党:{share:100,votes:100,seats:1}}}},{office:'mayor',y:2014,entry:{complete:false,parties:{乙党:{share:50}}}}];const r=D.archiveTrendRows(rec,'高雄市','share');assert.equal(r[1].parties.乙党,undefined);assert.equal(r[2].complete,false);assert.equal(D.archiveSections(r).length,2);assert.ok(r.every(row=>row.scopeSeries));assert.equal(r[0].scopeLabel,'合并前市');assert.equal(r[1].scopeLabel,'合并后市');assert.equal(D.archiveSections(D.archiveTrendRows(rec,'高雄市','votes')).length,2);assert.equal(D.archiveTrendRows(rec,'高雄市','turnout')[1].complete,false);assert.equal(D.archiveTrendRows(rec,'高雄市','seats')[0].parties.乙党,0);const csv=D.archiveCSV(rec,'高雄市');assert.equal(csv.length,5);assert.equal(csv.at(-1).at(-1),'缺档或未核实')});

test('Party archive never fills absent parties or incomplete metrics with zeros',()=>{const m={votes:100,seats:2,parties:[{party:'甲党',votes:60,seats:1},{party:'乙党',votes:40,seats:0}]};assert.deepEqual(D.partyArchiveRecord(m,'甲党'),{status:'已收录',votes:60,share:60,seats:1,seatShare:50});assert.equal(D.partyArchiveRecord(m,'乙党').seats,0);assert.equal(D.partyArchiveRecord(m,'丙党').votes,null);assert.equal(D.partyArchiveRecord({votes:null,seats:null,parties:[]},'甲党').status,'未核实');assert.equal(D.partyArchiveRecord({votes:100,seats:null,parties:m.parties},'甲党').seats,null);assert.equal(D.partyArchiveCSV([{office:'mayor',ballot:'all',y:2022,status:'未核实'}],'甲党','台北市')[1][6],'')});

test('Unidentified party votes cannot support verified party totals',()=>{assert.equal(D.partyArchiveRecord({votes:100,seats:1,parties:[{party:'甲党',votes:60,seats:1},{party:'政党资料缺失',votes:40,seats:0}]},'甲党').votes,null)});

test('recent search keeps the newest filters for one normalized keyword and caps history',()=>{
 const a={raw:'侯友宜',kind:'all',office:'all'},b={raw:' 侯友宜 ',kind:'candidate',office:'president'},c={raw:'2024',kind:'region',office:'president'};
 assert.deepEqual(D.recentEntries([b,a,c]),[b,c]);assert.equal(D.recentEntries([a,{raw:'',kind:'all',office:'all'}]).length,1);
 assert.equal(D.recentEntries(Array.from({length:10},(_,i)=>({raw:String(i),kind:'all',office:'all'}))).length,6);
});
test('presidential searches use official national totals, not county results',()=>{
 for(const year of [1996,2000,2004,2008,2012,2016,2020,2024]){
  const shard=require('../assets/history-president-'+year+'.json'),rows=D.presidentSearchRecords(shard);
  assert.equal(rows.length,shard.national.candidate_totals.length);
  assert.equal(rows.reduce((s,r)=>s+r.votes,0),shard.national.valid_votes);
  assert.ok(rows.every(r=>r.national&&r.county===''&&r.district===''));
  assert.equal(rows.filter(r=>r.elected===true).length,1);
  assert.equal(rows.find(r=>r.elected===true).name,shard.national.winner);
 }
 const rows=D.presidentSearchRecords(require('../assets/history-president-2024.json'));
 const hou=rows.find(r=>r.name==='侯友宜');assert.equal(hou.votes,4671021);assert.equal(hou.elected,false);
 assert.equal(D.presidentSearchRecords({year:2024,national:{valid_votes:100,candidate_totals:[{name:'A',votes:50}]}}).length,0);
 const route=D.searchResultRoutes(hou);assert.equal(route.detail.county,'');assert.equal(route.detail.contest,undefined);assert.equal(route.map.metric,'share');assert.equal(route.map.candidate,'president|2024|3|侯友宜');
 const local=D.searchResultRoutes({office:'council',year:2022,county:'台北市',ballot:'regional',contest:'abc'});assert.equal(local.detail.contest,'abc');assert.equal(local.map.contest,undefined);assert.equal(local.map.county,'台北市');
});


test('Combined search separates overlapping county and office, exact polling year and party aliases',()=>{
 const rows=[{"name":"蒋万安","party":"中国国民党","county":"台北市","year":2022},{"name":"蒋万安","party":"中国国民党","county":"新北市","year":2022},{"name":"蒋万安","party":"中国国民党","county":"台北市","year":2018},{"name":"甲","party":"中国国民党","county":"台北市","year":2022},{"name":"蒋万安","party":"民主进步党","county":"台北市","year":2022}],presets=[["中国国民党","国民党"],["民主进步党","民进党"]];
 for(const q of ['2022台北市长国民党蒋万安','台北市县市长蒋万安国民党2022'])assert.deepEqual(D.scopedSearchRows(rows,D.parseQuery(q),'all',String,presets),[rows[0]]);
 assert.deepEqual(D.scopedSearchRows(rows,D.parseQuery('2022台北市长国民党'),'party',String,presets).map(r=>r.name).sort(),[rows[0].name,rows[3].name].sort());
 assert.equal(D.parseQuery('1994年乡镇市长').office,'township');
 assert.deepEqual(D.parseQuery('2009/2010高雄市县市议员 国民党').cycleYears,[2009,2010]);
 assert.equal(D.searchCycleMatches(D.parseQuery('1989年议员'),1990,'council',()=>1990,true),false);
 assert.equal(D.searchCycleMatches(D.parseQuery('1989年议员'),1990,'council',()=>1990),true);
 assert.equal(D.scopedSearchRows(rows,D.parseQuery('2022台北市长不存在'),'all').length,0);
});

test('Combined search retains punctuation in personal names and normalizes party aliases once per search',()=>{
 const rows=[{name:"阿美·A'ci",party:'甲党',county:'花莲县',year:2022},{name:"阿美·A'ci",party:'乙党',county:'花莲县',year:2022}];
 const presets=[['甲党','甲简称'],['乙党','乙简称']];
 const q=D.parseQuery("2022年花莲县议员 甲简称 阿美·A'ci");
 assert.equal(q.keyword,"甲简称阿美·a'ci");
 assert.deepEqual(D.scopedSearchRows(rows,q,'all',String,presets),[rows[0]]);
 assert.deepEqual(D.scopedSearchRows(rows,D.parseQuery("2022年花莲县议员 阿美·A'ci"),'candidate',String,presets),rows);
 let calls=0;const n=v=>{if(v==='甲简称')calls++;return v};
 assert.equal(D.searchRows(Array.from({length:100},()=>rows[0]),'阿美','candidate',n,[],presets).length,100);
 assert.equal(calls,1);
});


test('Explicit by-election search uses actual dates and contest routes without manufacturing candidates',()=>{
 const B=require('../history-by-election-core.js'),manifest=B.activeManifest(require('../assets/history-by-elections.json'));
 const q=D.parseQuery('2020年高雄市长补选');assert.deepEqual(q,{year:2020,office:'mayor',county:'高雄市',keyword:'',nature:'by-election'});
 const found=D.byElectionSearch(manifest,q,'all',['mayor'],String,[],B.candidateRows);assert.equal(found.contests.length,1);assert.equal(found.rows.length,3);assert.ok(found.rows.every(r=>r.year===2020&&r.byContest===found.contests[0].byContest));assert.equal(D.searchResultRoutes(found.rows[0]).detail.nature,'by-election');assert.equal(D.searchResultRoutes(found.rows[0]).detail.byContest,found.contests[0].byContest);
 const missing=D.byElectionSearch({contests:[{id:'x',date:'1999-01-01',office:'township',county:'甲县',district:'乙乡',status:'catalog-only'}]},D.parseQuery('1999乙乡补选'),'all',['township'],String,[],B.candidateRows);assert.equal(missing.contests.length,1);assert.equal(missing.rows.length,0);
});
test('Township legal constituency can qualify a name or party search without assigning local votes to other offices',()=>{
 const a={office:'township',county:'甲县',district:'乙乡',year:2022,name:'甲乙',party:'甲党'},z={...a,district:'丙乡'},p=[['甲党','简称']];
 assert.deepEqual(D.localSearchRows([a,z],D.parseQuery('2022乙乡乡长简称甲乙'),'all',String,p),[a]);assert.deepEqual(D.localSearchRows([a,z],D.parseQuery('2022乙乡乡长'),'all'),[a]);assert.deepEqual(D.localSearchRows([{...a,office:'council'}],D.parseQuery('2022乙乡议员'),'all'),[]);
});

test('Regional archive share trend separates predecessor county and merged city without changing votes',()=>{
 const entry=share=>({complete:true,parties:{甲党:{share}}});
 const rows=D.archiveTrendRows([{y:2005,scopeCounty:'台中县',entry:entry(51)},{y:2010,scopeCounty:'台中市',entry:entry(49)},{y:2014,entry:null}], '台中市','share');
 assert.equal(D.archiveSections(rows).length,2);assert.deepEqual(rows.map(r=>r.parties.甲党),[51,49,undefined]);assert.equal(rows[0].scopeLabel,'合并前县');assert.equal(rows[1].scopeLabel,'合并后市');assert.equal(rows[2].complete,false);
});

 test('search routes use all counties for legal all-area contests and one map entry',()=>{
 for(const [office,year,ballot] of [['president',2012,'regional'],['legislative',2024,'party'],['legislative',2024,'plains'],['legislative',2024,'mountain'],['national-assembly',2005,'party']]){const x=D.searchResultRoutes({office,year,ballot,county:'台北市',contest:'local',name:'甲',number:1});assert.equal(x.detail.county,'');assert.equal(x.detail.contest,undefined);assert.equal(x.map.county,'');assert.equal(x.map.view,'map');}
 assert.equal(D.searchPartyName('表列政党：中国国民党'),'中国国民党');assert.equal(D.searchPartyName('表列政黨：新黨'),'新黨');
 const stat=D.listSearchInfo({partyVotes:100,partyShare:25,number:2,partySeats:1,partyNominations:4});assert.match(stat.main,/政党得票/);assert.match(stat.context,/1 \/ 4/);
 });


test('Region archive share legend uses full-history five-percent or official seats and groups remaining parties',()=>{
 const entry=(parties,seats)=>({complete:true,parties,seats});
 const rec=[{y:1994,entry:entry({'甲党':{share:90,seats:1},'早期达标党':{share:5,seats:0},'无席小党':{share:4.99,seats:0},'无党籍':{share:0.01,seats:0}},1)},{y:2022,entry:entry({'甲党':{share:90,seats:2},'早期达标党':{share:1,seats:0},'小席党':{share:2,seats:1},'无席小党':{share:4.9,seats:0},'另一小党':{share:2.1,seats:0}},3)},{y:2026,entry:entry({'甲党':{share:98,seats:null},'无席小党':{share:2,seats:1}},null)},{y:2027,entry:{complete:false,parties:{'另一小党':{share:99,seats:1}},seats:1}}];
 const rows=D.archiveTrendRows(rec,'台北市','share'),selected=rows.slice(1),g=D.archiveVoteShareGroups(selected,rows),T=require('../history-trends.js');
 assert.deepEqual(new Set(g.individual),new Set(['甲党','早期达标党','小席党']));assert.deepEqual(new Set(g.other),new Set(['无席小党','另一小党']));
 assert.equal(T.partyTrendValue(rows[1],'',g.other),7);assert.equal(T.partyTrendValue(rows[2],'',g.other),2);assert.equal(T.partyTrendValue(rows[3],'',g.other),null);
 assert.equal(rows[2].officialSeats['无席小党'],undefined);assert.equal(D.archiveVoteShareGroups(rows,rows).individual.includes('无党籍'),true);
 for(const row of rows.filter(r=>r.complete)){const all=D.archiveVoteShareGroups(rows,rows);const sum=all.individual.reduce((n,p)=>n+(T.partyTrendValue(row,p)||0),0)+(T.partyTrendValue(row,'',all.other)||0);assert.ok(Math.abs(sum-100)<1e-9)}
});


test('Region archive has 22 county families with unique modern keys and exact upgrade labels',()=>{
 const options=D.regionArchiveCountyOptions();assert.equal(options.length,22);assert.equal(new Set(options.map(x=>x.value)).size,22);
 for(const [city,old,label] of [['新北市','台北县','新北市（原台北县）'],['桃园市','桃园县','桃园市（原桃园县）'],['台中市','台中县','台中市（原台中市+原台中县）'],['台南市','台南县','台南市（原台南市+原台南县）'],['高雄市','高雄县','高雄市（原高雄市+原高雄县）']]){assert.equal(D.regionArchiveCountyKey(old),city);assert.equal(options.find(x=>x.value===city).label,label);assert.ok(!options.some(x=>x.value===old));}
 assert.equal(D.regionArchiveCountyKey('臺中縣'),'台中市');assert.equal(D.regionArchiveCountyKey('台北市'),'台北市');assert.equal(D.countyMatches('台中县',2022),false);
});
test('Regional family loads both pre-merger jurisdictions and preserves actual map and export scopes',()=>{
 const s={year:2006,elections:[{election_id:'e',office:'council'}],contests:[{election_id:'e',contest_id:'city',county_name:'台中市',electorate:'regional'},{election_id:'e',contest_id:'county',county_name:'台中县',electorate:'regional'},{election_id:'e',contest_id:'other',county_name:'彰化县',electorate:'regional'}]},summary={counties:new Map()};
 assert.deepEqual(D.regionArchiveScopes(s,summary,'台中市','',2006,'council').map(x=>x.county),['台中市','台中县']);
 assert.deepEqual(D.archiveDistrictContests(s,'council','regional','台中市').map(c=>c.contest_id),['city','county']);
 assert.deepEqual(D.archiveCountyCandidates('台中市','',2010),['台中市']);assert.deepEqual(D.archiveCountyCandidates('桃园市','',2010),['桃园县']);assert.deepEqual(D.archiveCountyCandidates('桃园市','',2014),['桃园市']);
 assert.deepEqual(D.regionArchiveScopes(s,summary,'台中市','',2006,'township').map(x=>x.county),['台中县']);assert.equal(D.regionArchiveScopes(s,summary,'台中市','',2009,'township').length,0);
 const records=[{office:'council',y:2006,scopeCounty:'台中县',entry:{complete:true,parties:{甲党:{share:10}}}},{office:'council',y:2006,scopeCounty:'台中市',entry:{complete:true,parties:{甲党:{share:20}}}},{office:'council',y:2010,scopeCounty:'台中市',entry:{complete:true,parties:{甲党:{share:30}}}}];
 assert.deepEqual(D.archiveSections(D.archiveTrendRows(records,'台中市','share')).map(x=>x.label),['原台中县','原台中市','合并后台中市']);
 assert.equal(D.archiveMapSelection(records[0],'台中市','').county,'台中县');assert.deepEqual(D.archiveCSV(records,'台中市').slice(1).map(x=>x[3]),['台中县','台中市','台中市']);
 const townSummary={counties:new Map([['台中县|丰原市',{}],['台中市|中区',{}]])};assert.deepEqual(D.regionArchiveScopes({rows:[]},townSummary,'台中市','丰原区',2006,'mayor'),[{county:'台中县',town:'丰原市'}]);
});


test('Concrete region trends use original contest years, not shared election cycles',()=>{
 const snapshot={year:2006,elections:[{election_id:'a',office:'mayor'},{election_id:'b',office:'council'}],contests:[
 {election_id:'a',county_name:'台中县',election_date:'2005-12-03'},
 {election_id:'a',county_name:'台中市',election_date:'2005-12-03'},
 {election_id:'a',county_name:'台北市',election_date:'2006-12-09'},
 {election_id:'b',county_name:'台中县',election_date:'2006-12-09'}]};
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','台中县','','all','2005/2006'),'2005');
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','台北市','','all','2005/2006'),'2006');
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','未知','','all','2005/2006'),'年份待核');
 assert.equal(D.archiveActualYearLabel({},'mayor','台北市','','all','2026'),'2026');
 const rows=D.archiveTrendRows([{y:2006,label:'2005/2006',actualYearLabel:'2005',scopeCounty:'台中县'}],'台中市','share');
 assert.equal(rows[0].label,'2005');assert.equal(rows[0].year,2006);
});

test('Actual archived county ballots select the correct year in the shared 2005/2006 cycle',()=>{
 const a=require('../assets/history-local-2005.json'),b=require('../assets/history-local-2006.json');
 const snapshot={year:2006,elections:[...a.elections,...b.elections],contests:[...a.contests,...b.contests]};
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','台中县','','all','2005/2006'),'2005');
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','台中市','','all','2005/2006'),'2005');
 assert.equal(D.archiveActualYearLabel(snapshot,'mayor','台北市','','all','2005/2006'),'2006');
});
