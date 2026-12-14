'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const core=require('../history-by-election-core.js');
const manifest=require('../assets/history-by-elections.json');
const mayor=manifest.contests.find(c=>c.id==='by:mayor:2020-08-15:高雄市:all');
const taipei=manifest.contests.find(c=>c.id==='by:legislative:2023-01-08:台北市:3');
const nantou=manifest.contests.find(c=>c.id==='by:legislative:2023-03-04:南投县:2');
const key=c=>JSON.stringify([c.office,c.county,c.electorate,c.district]);
test('official catalog is valid and isolated from regular elections',()=>assert.deepEqual(core.validate(manifest),[]));
test('only years with known contests are offered',()=>assert.deepEqual(core.years(manifest,'legislative'),[...new Set(manifest.contests.filter(c=>c.office==='legislative').map(c=>Number(c.date.slice(0,4))))].sort((a,b)=>b-a)));
test('presidential elections have no by-election options',()=>assert.deepEqual(core.years(manifest,'president'),[]));
test('multiple events in one year remain independent',()=>assert.ok(core.contestsFor(manifest,'legislative',2019).length>=6));
test('vote rates use valid votes, not electors or ballots',()=>{for(const c of [mayor,taipei,nantou]){const rows=core.candidateRows(c);assert.ok(Math.abs(rows.reduce((n,r)=>n+r.share,0)-100)<1e-8);assert.equal(rows[0].elected,true)}});
test('latest event for annual map does not overwrite the original event',()=>{const older={...mayor,id:'older',date:'2020-01-01'};const original=[older,mayor];assert.deepEqual(core.latestForMap(original),[mayor]);assert.equal(original.length,2)});
test('absence from an incomplete catalog is not a confirmed non-election',()=>{assert.equal(core.mapStatus([mayor],'unmatched'), 'unverified');assert.equal(core.mapStatus([mayor],'unmatched',true),'not-held')});
test('catalog-only records never produce invented candidate rows',()=>{const c={...mayor,status:'catalog-only',candidates:null,turnout:null};assert.equal(core.candidateRows(c),null);assert.equal(core.mapStatus([c],key(c)),'missing')});
test('invalid arithmetic is rejected',()=>{const bad={...manifest,contests:[{...mayor,turnout:{...mayor.turnout,valid:1}}]};assert.ok(core.validate(bad).length>0)});
test('regular and by-election records cannot be mixed',()=>assert.ok(core.validate({...manifest,contests:[{...mayor,nature:'regular'}]}).length>0));
test('all six official catalogs reconcile to stable archive identifiers',()=>{
 assert.equal(Object.values(manifest.sourceCatalogs).reduce((n,x)=>n+x.count,0)+(manifest.supplementalCatalogCount||0),manifest.contests.length);
 assert.equal(new Set(manifest.contests.filter(c=>c.officialThemeId).map(c=>c.officialThemeId)).size,manifest.contests.length-(manifest.supplementalCatalogCount||0));
 for(const office of core.offices)assert.ok(core.years(manifest,office).length>0);
 assert.ok(manifest.contests.filter(c=>c.office==='council').every(c=>c.status==='district-results'||c.seats===null));
});
test('town returns must reconcile to both the district candidate totals and turnout',()=>{
 const original=manifest.contests.find(c=>c.town_results?.length);
 assert.ok(original);
 const c=structuredClone(original);
 c.town_results[0].candidates[0].votes++;
 assert.match(core.validate({...manifest,contests:[c]}).join(' '),/乡镇/);
});
test('routes identify by-elections without contaminating regular election URLs',()=>{
 const routing=require('../site-routing.js');
 const r={mode:'history',office:'legislative',year:2023,nature:'by-election',byContest:nantou.id,byTown:'名间乡'};
 const hash=routing.format(r);
 assert.equal(routing.parse(hash).byContest,nantou.id);
 assert.equal(routing.parse(hash).byTown,'名间乡');
 assert.equal(routing.parse('#/history/president/2024?nature=by-election').nature,undefined);
 assert.equal(routing.parse('#/history/mayor/2022?byContest=bad').byContest,undefined);
});
test('by-election completeness counts the event inventory, with field and applicability denominators separated',()=>{
 const result=core.completeness(manifest);
 assert.equal(result.catalog.universe,'unknown');
 assert.equal(result.catalog.sources.length,6);
 assert.equal(result.total.known,manifest.contests.length);
 assert.equal(result.total.tickets.checked,result.records.filter(r=>r.tickets==='verified').length);
 assert.equal(result.total.tickets.expected,result.total.known);
 assert.equal(result.total.town.expected,result.records.filter(r=>r.town!=='na').length);
 assert.ok(result.records.filter(r=>r.office==='township').every(r=>r.town==='na'));
 assert.equal(result.total.gender.expected,manifest.contests.flatMap(c=>c.candidates||[]).length);
 assert.equal(result.total.pendingTasks,result.tasks.length);
 assert.ok(result.tasks.some(t=>t.field==='tickets'&&t.priority===1));
});
test('coverage does not classify an empty year as not held or make candidate identity missing counts from missing rosters',()=>{
 const r=core.completeness(manifest);
 const f=core.coverageSelection(r,{office:'mayor',year:1901});
 assert.equal(f.catalogStatus,'unverified');
 assert.equal(f.stats.known,0);
 assert.equal(f.stats.gender.expected,0);
 const selected=core.coverageSelection(r,{office:'legislative',year:2023,county:'南投县'});
 assert.deepEqual(selected.records.map(x=>x.id),[nantou.id]);
 assert.equal(selected.stats.tickets.checked,1);
 assert.equal(selected.stats.incumbent.checked,selected.stats.incumbent.expected);
});
test('checked-in by-election audit is identical to the shared live calculation',()=>{
 const audit=require('../reports/by-election-completeness.json');
 assert.deepEqual(audit,{...core.completeness(core.activeManifest(manifest)),sourceVerification:require('../scripts/election_source_review.cjs').policyRef()});
});
test('traditional and simplified county names select identical official supplements',()=>{
 const report=core.completeness(manifest);
 const f=county=>core.coverageSelection(report,{county}).records.map(r=>r.id);
 assert.deepEqual(f('桃園县'),f('桃园县'));
 assert.deepEqual(f('花蓮县'),f('花莲县'));
 assert.ok(f('桃园县').length&&f('花莲县').length);
});
test('official archive inventory keeps two distinct town elections in one term',()=>{
 const list=manifest.contests.filter(c=>c.office==='township'&&c.district==='竹南鎮'&&c.term===16);
 assert.deepEqual(list.map(c=>c.date).sort(),['2012-01-14','2013-02-02']);
 assert.equal(list.filter(c=>c.status==='district-results').length,2);
});

test('official archived candidate counts preserve verified ballot numbers and missing turnout',()=>{
 const report=core.completeness(manifest);
 const cases=[
  ['1997-11-29','嘉义市',[63801,50616],[1,2]],
  ['1998-01-24','新竹县',[96302,84230],[null,null]],
  ['1998-01-24','基隆市',[55167,45179,33573],[null,null,null]]
 ];
 for(const [date,county,votes,numbers] of cases){
  const c=manifest.contests.find(row=>row.office==='legislative'&&row.date===date&&row.county===county);
  const rows=core.candidateRows(c),record=report.records.find(row=>row.id===c.id);
  assert.deepEqual(rows.map(r=>r.votes),votes);
  assert.equal(rows[0].elected,true);
  assert.deepEqual(rows.map(r=>r.number),numbers);
  assert.equal(record.status,'partial');
  assert.deepEqual(record.number,{checked:numbers.filter(n=>n!==null).length,expected:votes.length});
  assert.equal(report.tasks.some(t=>t.id===c.id&&t.field==='number'),numbers.some(n=>n===null));
  assert.ok(report.tasks.some(t=>t.id===c.id&&t.field==='turnout'));
 }
 const numbered={...mayor,candidates:mayor.candidates.map(r=>({...r,number:null}))};
 assert.match(core.validate({...manifest,contests:[numbered]}).join(' '),/候选人记录无效/);
});


test('2003 Hualien and 2006 Taitung official PDF returns reconcile all towns and close core gaps',()=>{
 const proof=require('../sources/history-by-election-mayor-2003-2006-official-returns.json');
 const source=require('../sources/history-by-election-gazette-returns.json');
 const report=core.completeness(manifest);
 for(const [id,e] of Object.entries(proof.records)){
  const c=manifest.contests.find(x=>x.id===id);
  assert.deepEqual(c.turnout,e.turnout);
  assert.deepEqual(c.candidates.map(r=>[r.number,r.name,r.gender,r.party,r.votes,r.elected]),e.rawCandidateRows.map(([n,name,sex,party,v,w])=>[n,name,sex,party||'無黨籍',v,w]));
  assert.deepEqual(c.town_results.map(t=>[t.name,...t.candidates.map(r=>r.votes),t.turnout.valid,t.turnout.invalid,t.turnout.ballots,t.turnout.electorate]),e.townRows);
  assert.deepEqual(c.town_results,source[id].town_results);
  assert.equal(c.partial_turnout,undefined);assert.equal(c.partial_town_results,undefined);assert.equal(c.source_conflicts,undefined);
  assert.equal(report.records.find(r=>r.id===id).status,'core');assert.ok(!report.tasks.some(t=>t.id===id));
 }
 assert.equal(report.records.filter(r=>r.catalogSourceType==='official-index'&&r.status==='core').length,47);
});


test('by-election incumbency is seat-specific and does not create identity gaps',()=>{
 const report=core.completeness(manifest);
 assert.equal(report.total.incumbent.checked,report.total.incumbent.expected);
 assert.ok(!report.tasks.some(t=>t.field==='incumbent'));
 for(const c of manifest.contests){
  assert.ok((c.candidates||[]).every(r=>r.incumbent===false));
  assert.ok((c.town_results||[]).every(t=>t.candidates.every(r=>r.incumbent===false)));
 }
 const c=manifest.contests.find(c=>c.id==='by:legislative:2011-03-05:台南市:4');
 const row=c.candidates.find(r=>r.name==='陳淑慧');
 assert.equal(row.source_incumbent,true);assert.equal(row.incumbent,false);
 const bad=structuredClone(c);bad.candidates[0].incumbent=true;
 assert.match(core.validate({...manifest,contests:[bad]}).join(' '),/补缺席位/);
});


test('supplemented candidate sources preserve original vote counts and partial turnout',()=>{
 const hai=manifest.contests.find(c=>c.date==='2012-08-18'&&c.district==='海端鄉');
 assert.deepEqual(hai.candidates.map(r=>[r.party,r.votes]),[['無黨籍',725],['無黨籍',799]]);
 const j=manifest.contests.find(c=>c.date==='2011-09-17'&&c.district==='集集鎮');
 assert.deepEqual(j.turnout,{electorate:9473,ballots:5619,valid:5512,invalid:107});assert.equal(j.candidates.reduce((s,r)=>s+r.votes,0),5512);
 assert.equal(j.candidates.filter(r=>r.elected).length,1);assert.equal(j.candidates.find(r=>r.elected).name,'嚴鴻邦');
 assert.ok(j.candidates.every(r=>r.incumbent===false));
});


test('candidate gender supplements propagate to all corresponding township rows',()=>{
 for(const c of manifest.contests){for(const r of c.candidates||[]){if(!r.gender_sources)continue;assert.ok(['男','女'].includes(r.gender));for(const t of c.town_results||[]){const tr=t.candidates.find(x=>x.number===r.number&&x.name===r.name);assert.equal(tr.gender,r.gender);}}}
});


test('2019 three by-election bulletins reconcile candidate gender fields',()=>{
 for(const id of ['by:legislative:2019-03-16:新北市:3','by:legislative:2019-03-16:彰化县:1','by:legislative:2019-01-27:台北市:2']){
  const c=manifest.contests.find(c=>c.id===id);assert.ok(c.candidates.every(r=>['男','女'].includes(r.gender)));
  for(const t of c.town_results||[])for(const r of t.candidates)assert.equal(r.gender,c.candidates.find(x=>x.number===r.number).gender);
 }
});


test('Guangfu recommendation differs from party membership',()=>{
 const c=manifest.contests.find(x=>x.date==='2011-03-12'&&x.district==='光復鄉');
 assert.equal(c.candidates.filter(r=>r.party==='無黨籍').length,5);
 assert.equal(c.candidates.find(r=>r.elected).votes,1545);
 assert.equal(c.candidates.find(r=>r.number===4).party,'民主進步黨');
});


test('early by-election returns retain primary-source follow-up and verified Hsinchu turnout',()=>{
 const h=manifest.contests.find(c=>c.date==='1984-06-23'&&c.county==='新竹市');
 assert.deepEqual(h.turnout,{electorate:172962,ballots:116254,valid:114617,invalid:1637});assert.match(h.turnout_source,/dep-auditing\.hccg\.gov\.tw/);assert.equal(h.candidates.reduce((n,r)=>n+r.votes,0),114617);
 const p=manifest.contests.find(c=>c.date==='1993-02-27');assert.equal(p.candidates.reduce((n,r)=>n+r.votes,0),40384);
 const l=manifest.contests.find(c=>c.date==='1995-03-12');assert.equal(l.turnout.valid,74158);
 const report=core.completeness(manifest);for(const c of [p,l])assert.ok(report.tasks.some(t=>t.id===c.id&&t.field==='primary-source'));
 assert.equal(report.records.find(r=>r.id===h.id).sourceReview,'na');
 assert.equal(report.records.find(r=>r.id===h.id).party.checked,0);
 assert.ok(report.tasks.some(t=>t.id===h.id&&t.field==='party'));
 assert.ok(!report.tasks.some(t=>t.id===h.id&&t.field==='primary-source'));
 const evidence=h.official_return_evidence,source=require('../sources/history-by-election-gazette-returns.json')[h.id];
 assert.deepEqual(evidence,source.official_return_evidence);
 assert.deepEqual(h.candidates,source.candidates);
 assert.deepEqual(evidence.winnerNotice,{date:'1984-06-30',documentNumber:'七三省選三字第二四八號'});
 const bad=structuredClone(h);bad.official_return_evidence.scans.find(s=>s.page===1360).sha256='wrong';
 assert.ok(core.validate({...manifest,contests:[bad]}).some(v=>v.includes('官方票表复刻证据无法对账')));
});


test('2003 Hualien and 2011 Huatan source conflicts are resolved',()=>{
 const h=manifest.contests.find(x=>x.id==='by:mayor:2003-08-02:花蓮县:all');
 const report=core.completeness(manifest);assert.ok(!report.tasks.some(t=>t.id===h.id&&t.field==='primary-source'));
 assert.equal(h.source_conflicts,undefined);
 const c=manifest.contests.find(x=>x.date==='2011-10-01'&&x.district==='花壇鄉');
 assert.equal(c.candidates.find(r=>r.number===6).votes,4130);
 assert.equal(c.candidates.find(r=>r.number===5).gender,'男');
 assert.equal(c.source_conflicts,undefined);
 assert.ok(!report.tasks.some(t=>t.id===c.id&&['primary-source','turnout','gender'].includes(t.field)));
});
test('2004 Kaohsiung announced council by-election scope is five contests for eighteen seats',()=>{
 const r=core.contestsFor(manifest,'council',2004).filter(c=>c.county==='高雄市'&&c.date==='2004-07-17');
 assert.deepEqual(r.map(c=>c.scheduledSeats).sort((a,b)=>a-b),[1,3,3,4,7]);
 assert.deepEqual(r.filter(c=>c.districtNumber!==null).map(c=>c.districtNumber).sort(),[2,3,4,5]);
});
test('2023 Taipei and Nantou by-election files reconcile official town subtotals',()=>{
 const id=(county,n)=>manifest.contests.find(c=>c.office==='legislative'&&c.date.startsWith('2023')&&c.county===county&&c.districtNumber===n);
 assert.deepEqual(id('台北市',3).town_results?.map(t=>t.turnout.electorate),[175347,92618]);
 assert.equal(id('南投县',2).town_results?.length,7);
 assert.equal(id('南投县',2).town_results?.find(t=>t.name==='名間鄉').turnout.electorate,31284);
});

test('2012 Taitung council district 11 precinct returns reconcile across the four mountain-electorate towns',()=>{
 const c=manifest.contests.find(r=>r.id==='by:council:2012-11-24:台东县:11');
 assert.equal(c.electorate,'mountain');
 assert.match(c.town_result_source,/98c047cd-ff1a-4765-b0ac-6a1125434111\.pdf#page=68$/);
 assert.deepEqual(c.town_results.map(t=>[t.name,...t.candidates.map(x=>x.votes),t.turnout.electorate,t.turnout.ballots,t.turnout.valid,t.turnout.invalid]),[
  ['海端鄉',811,565,2814,1392,1376,16],['鹿野鄉',20,7,116,28,27,1],['關山鎮',32,39,173,71,71,0],['池上鄉',17,9,93,26,26,0]
 ]);
 const record=core.completeness(manifest).records.find(r=>r.id===c.id);
 assert.equal(record.town,'verified');
 assert.deepEqual(core.validate({...manifest,contests:[c]}),[]);
});

test('2016 Taitung council district 12 uses the four official town subtotals, not regular election votes',()=>{
 const c=manifest.contests.find(r=>r.id==='by:council:2016-01-16:台东县:12');
 assert.equal(c.electorate,'mountain');
 assert.match(c.town_result_source,/9a3a1dc1-ee30-442f-acb2-e94118654b45\.pdf#page=298$/);
 assert.deepEqual(c.town_results.map(t=>[t.name,...t.candidates.map(x=>x.votes),t.turnout.electorate,t.turnout.ballots,t.turnout.valid,t.turnout.invalid]),[
  ['關山鎮',19,10,42,21,181,92,92,0],['鹿野鄉',12,3,29,11,121,58,55,3],['池上鄉',14,5,9,14,104,45,42,3],['海端鄉',398,227,694,221,2828,1570,1540,30]
 ]);
 assert.equal(core.completeness(manifest).records.find(r=>r.id===c.id).town,'verified');
});

test('omitted township and autonomous district by-elections use their own local election returns',()=>{
 const expected=[
  ['2015-07-11:桃園市:復興區',[732,643,1477,1128],3,8326,4020,3980,40],
  ['2015-11-14:花莲县:秀林鄉',[918,133,2768,617,1652],3,11307,6150,6088,62],
  ['2016-03-05:苗栗县:獅潭鄉',[1371,950],1,3973,2353,2321,32],
  ['2020-08-22:台中市:和平區',[1790,2240,456],2,9058,4531,4486,45],
  ['2023-10-21:桃園市:復興區',[2372,1634,1103],1,10195,5149,5109,40],
 ];
 const report=core.completeness(manifest);
 for(const [id,votes,winner,electorate,ballots,valid,invalid] of expected){
  const c=manifest.contests.find(r=>r.id==='by:township:'+id);
  assert.ok(c,id);
  assert.deepEqual(c.candidates.map(r=>r.votes),votes);
  assert.equal(c.candidates.find(r=>r.elected).number,winner);
  assert.deepEqual(c.turnout,{electorate,ballots,valid,invalid});
  const row=report.records.find(r=>r.id===c.id);
  assert.deepEqual([row.tickets,row.turnout,row.town],['verified','verified','na']);
 }
});

test('Chiayi County township by-elections distinguish official catalog entries from a complete return',()=>{
 const records=manifest.contests.filter(c=>c.office==='township'&&c.county==='嘉义县');
 const catalog=records.filter(c=>['1993-02-20','1996-09-22','1997-01-25'].includes(c.date));
 assert.deepEqual(catalog.map(c=>[c.date,c.district]).sort(),[
  ['1993-02-20','六腳鄉'],['1996-09-22','水上鄉'],['1996-09-22','溪口鄉'],['1997-01-25','竹崎鄉']
 ]);
 for(const c of catalog){
  assert.equal(c.status,'catalog-only');assert.equal(c.scheduledSeats,1);
  assert.equal(core.candidateRows(c),null);
  assert.equal(c.turnout,null);
  assert.match(c.source_url,/\/cycec\/article\/15378$/);
 }
 const dapu=records.find(c=>c.date==='2011-03-19'&&c.district==='大埔鄉');
 assert.deepEqual(dapu.candidates.map(r=>[r.votes,r.elected]),[[1388,true],[602,false],[535,false]]);
 assert.deepEqual(dapu.turnout,{electorate:3702,ballots:2553,valid:2525,invalid:28});
 const audit=core.completeness(manifest);
 assert.deepEqual(audit.tasks.filter(t=>catalog.some(c=>c.id===t.id)).map(t=>t.field),['tickets','tickets','tickets','tickets']);
});

test('2007 Taichung County township returns and 2012 Shoufeng ballot recommendation are source-scoped',()=>{
 const [w,s]=['2007-03-17:台中县:霧峰鄉','2007-06-30:台中县:神岡鄉'].map(k=>manifest.contests.find(c=>c.id==='by:township:'+k));
 assert.ok(w&&s,'both historical township races are cataloged separately');
 assert.deepEqual(w.candidates.map(r=>[r.number,r.name,r.votes,r.elected]),[[1,'曾瑞昌',7450,false],[2,'吳耀中',912,false],[3,'林栢裕',3682,false],[4,'林海清',8071,true]]);
 assert.deepEqual(w.turnout,{electorate:47746,ballots:20332,valid:20115,invalid:217});
 assert.match(w.source_notes,/初步/);
 assert.ok(w.candidates.every(r=>r.gender==='男'));
 assert.deepEqual(s.candidates.map(r=>[r.number,r.name,r.gender,r.votes,r.elected]),[[1,'吳富貴','男',6944,false],[2,'劉八郎','男',4359,false],[3,'羅永珍','女',9941,true]]);
 assert.equal(s.candidates[1].party,'無黨籍');assert.equal(s.candidates[1].party_source_status,'official-return-contemporaneous-cross-check');assert.ok(s.candidates[1].party_sources.some(u=>u.includes('epochtimes.com')));
 assert.deepEqual(s.turnout,{electorate:46716,ballots:21564,valid:21244,invalid:320});
 const f=manifest.contests.find(c=>c.id==='by:township:2012-08-11:花莲县:壽豐鄉');
 assert.equal(f.candidates[0].party,'無黨籍');
 assert.match(f.candidate_source,/20f018e2-/);
 const rows=core.completeness(manifest).records;
 for(const [c,turnout] of [[w,'verified'],[s,'verified']]){
  const row=rows.find(r=>r.id===c.id);
  assert.deepEqual([row.tickets,row.turnout,row.town],['verified',turnout,'na']);
 }
});

test('2007 Qingshui township retains explicit provenance for representative-party backfill and remaining unknown',()=>{
 const c=manifest.contests.find(r=>r.id==='by:township:2007-10-20:台中县:清水鎮');
 assert.ok(c);
 assert.deepEqual(c.candidates.map(r=>[r.number,r.name,r.votes,r.elected]),[[1,'楊典忠',9598,false],[2,'顏秋月',11600,true],[3,'楊世黨',4270,false]]);
 assert.deepEqual(c.candidates.map(r=>r.party),['民主進步黨','中國國民黨','政党资料缺失']);assert.equal(c.candidates[1].party_source_status,'official-gazette-representative-party-primary-pending');assert.ok(c.candidates[1].party_sources.some(u=>u.includes('taichung.gov.tw')));
 assert.deepEqual(c.turnout,{electorate:62935,ballots:25774,valid:25468,invalid:306});
});

test('2003 and 2007 Taichung plains indigenous council by-elections preserve verified totals',()=>{
 const a=manifest.contests.find(c=>c.id==='by:council:2003-12-27:台中市:7');
 const b=manifest.contests.find(c=>c.id==='by:council:2007-12-22:台中市:7');
 assert.deepEqual(a.candidates.map(c=>c.votes),[41,141,264]);
 assert.deepEqual(a.turnout,{electorate:1206,ballots:453,valid:446,invalid:7});
 assert.deepEqual(b.candidates.map(c=>c.votes),[211,273]);
 assert.deepEqual(b.turnout,{electorate:1638,ballots:484,valid:484,invalid:0});
 assert.equal(b.town_results.length,7);
 for(const k of ['electorate','ballots','valid','invalid'])assert.equal(b.town_results.reduce((n,t)=>n+t.turnout[k],0),b.turnout[k]);
 for(const c of b.candidates)assert.equal(b.town_results.reduce((n,t)=>n+t.candidates.find(x=>x.number===c.number).votes,0),c.votes);
 assert.equal(a.result_source_status,'secondary-primary-pending');
 const altered=JSON.parse(JSON.stringify(manifest));altered.contests.find(c=>c.id===a.id).source_url='https://example.org/';
 assert.ok(core.validate(altered).some(e=>e.includes('缺少官方来源')));
});

test('Council by-election filters preserve unknown and separate minority constituencies',()=>{const manifest={contests:[{office:'council',date:'2024-04-13',id:'a',electorate:'regional'},{office:'council',date:'2024-06-01',id:'b',electorate:'mountain'},{office:'council',date:'2024-06-01',id:'c',electorate:'unknown'}]};const B=require('../history-by-election-core.js');assert.equal(B.contestsFor(manifest,'council',2024).length,3);assert.deepEqual(B.contestsFor(manifest,'council',2024,'mountain').map(c=>c.id),['b']);assert.deepEqual(B.contestsFor(manifest,'council',2024,'unknown').map(c=>c.id),['c']);});

test('Same-term district identity backfills preserve independently verified returns and rebuild evidence',()=>{const source=require('../sources/history-by-election-gazette-returns.json');const proof=require('../sources/history-by-election-electorate-crosscheck-20261203.json');assert.equal(proof.updates.length,9);for(const e of proof.updates){const c=manifest.contests.find(r=>r.id===e.id);assert.equal(c.electorate,e.electorate);if(e.id==='by:council:2008-04-19:屏东县:14'){assert.equal(c.status,'district-results');assert.deepEqual(c.candidates.map(x=>[x.name,x.votes,x.elected]),[['李冀香',1162,true]]);assert.deepEqual(c.turnout,{electorate:3519,ballots:1208,valid:1162,invalid:46});assert.equal(c.town_results??null,null);}else{assert.equal(c.status,'catalog-only');assert.equal(c.candidates,null);}assert.equal(c.geometry,null);assert.equal(source[e.id].catalog.electorate,c.electorate);assert.equal(c.electorateEvidence.regularContestId,e.regularContestId)}assert.equal(manifest.contests.filter(c=>c.office==='council'&&c.electorate==='unknown'&&!c.citywide_summary).length,6);});

test('Partial candidate evidence is visible metadata without becoming complete vote returns',()=>{const proof=require('../sources/history-by-election-partial-candidates-20261203.json'),source=require('../sources/history-by-election-gazette-returns.json');let count=0;for(const [id,p] of Object.entries(proof.records)){const c=manifest.contests.find(x=>x.id===id);assert.equal(c.status,'catalog-only');assert.equal(core.candidateRows(c),null);if(id==='by:township:2007-11-10:高雄县:鳥松鄉'){
 const previous=p.rows[0],verified=c.partial_candidate_returns.rows.find(r=>r.elected);
 for(const field of ['name','votes','elected','gender','party'])assert.equal(verified[field],previous[field]);
 assert.equal(verified.voteSource,previous.source);
 assert.deepEqual(c.partial_candidate_returns,source[id].catalog.partial_candidate_returns);
 }else if(id==='by:township:2008-05-11:台北县:烏來鄉'){
 const current=c.partial_candidate_returns;
 assert.deepEqual(current,source[id].catalog.partial_candidate_returns);
 assert.deepEqual(current.rows.map(r=>[r.name,r.number,r.gender,r.party,r.votes]),p.rows.map(r=>[r.name,r.number,r.gender,r.party,r.votes]));
 }else{
 assert.deepEqual(c.partial_candidate_returns,p);assert.deepEqual(source[id].catalog.partial_candidate_returns,p);
 }count+=p.rows.length}assert.equal(count,9);assert.deepEqual(core.validate(manifest),[]);const bad=structuredClone(manifest);bad.contests.find(c=>c.partial_candidate_returns).partial_candidate_returns.rows[0].votes=-1;assert.ok(core.validate(bad).length>0)});


test('2011 Wangan keeps its exact returns; Changhua Huatan and Yuanlin match the original result book',()=>{
 const w=manifest.contests.find(c=>c.id==='by:township:2011-03-05:澎湖县:望安鄉');
 assert.deepEqual(w.candidates.map(r=>r.votes),[834,135,232,902]);assert.equal(w.candidates.find(r=>r.elected).number,4);assert.deepEqual(w.turnout,{electorate:3932,ballots:2135,valid:2103,invalid:32});
 const proof=require('../sources/history-by-election-changhua-2011-official-returns.json');
 const rebuild=require('../sources/history-by-election-gazette-returns.json');
 assert.equal(proof.records.length,2);
 for(const e of proof.records){
  const c=manifest.contests.find(x=>x.id===e.id);
  assert.deepEqual(c.turnout,e.turnout);
  assert.deepEqual(c.candidates.map(r=>[r.number,r.name,r.gender,r.party,r.votes,r.elected]),e.rows);
  assert.deepEqual(rebuild[c.id].turnout,c.turnout);
  assert.deepEqual(rebuild[c.id].candidates,c.candidates);
  assert.equal(c.result_source,proof.pdf+'#page='+e.pdfPages.result);
  assert.equal(c.turnout_source,proof.pdf+'#page='+e.pdfPages.turnout);
  assert.ok(!core.completeness(manifest).tasks.some(x=>x.id===c.id));
 }
});




test('1993 Xindian national archive is an exact partial-catalog exception',()=>{const c=manifest.contests.find(x=>x.id==="by:township:1993-03-13:台北县:新店市");assert.equal(c.term,11);assert.equal(c.status,'catalog-only');assert.deepEqual(c.partial_candidate_returns.rows.map(r=>[r.name,r.party,r.votes,r.elected]),[['鄭三元','中國國民黨',49888,true],['許曹德','民主進步黨',23218,false],['顏固傳',null,6413,null],['高正義',null,1348,null],['孫德紀',null,877,null]]);assert.equal(core.candidateRows(c),null);assert.deepEqual(require('../sources/history-by-election-gazette-returns.json')[c.id].catalog.partial_candidate_returns,c.partial_candidate_returns);assert.deepEqual(core.validate({...manifest,contests:[c]}),[]);const bad=structuredClone(c);bad.source_url='https://example.com/';assert.ok(core.validate({...manifest,contests:[bad]}).length);const badRow=structuredClone(c);badRow.partial_candidate_returns.rows[0].source='https://example.com/';assert.ok(core.validate({...manifest,contests:[badRow]}).length);assert.ok(core.validate({...manifest,contests:[{...c,id:'other'}]}).length);});

test('2000 Kaohsiung council by-election reconciles contemporary two-person votes to the official roster, retains unknown numbers',()=>{
 const c=manifest.contests.find(r=>r.id==='by:council:2000-11-19:高雄市:indigenous');
 assert.ok(c,'the CEC chronicle confirms the election was held');
 assert.equal(c.term,5);
 assert.equal(c.scheduledSeats,1);
 assert.equal(c.electorate,'indigenous');
 assert.equal(c.status,'district-results');
 assert.deepEqual(c.candidates.map(r=>[r.name,r.number,r.votes,r.elected,r.party]),[['曾福三',null,1168,true,'政党资料缺失'],['高玉生',null,899,false,'政党资料缺失']]);
 assert.equal(c.turnout,null);
 const p=c.prior_roster_evidence;
 assert.equal(p.rosterComplete,true);
 assert.equal(p.expectedCandidates,2);
 assert.deepEqual(p.rows.map(r=>r.name),['高玉生','曾福三']);
 assert.ok(p.rows.every(r=>r.votes===null&&/44939745/.test(r.source)));
 const a=core.completeness(manifest);
 assert.ok(!a.tasks.some(t=>t.id===c.id&&t.field==='tickets'));
 for(const field of ['number','party','primary-source','turnout','town'])assert.ok(a.tasks.some(t=>t.id===c.id&&t.field===field));
 assert.equal(a.records.find(r=>r.id===c.id).town,'pending');
});

test('2008 Pingtung council return is preserved by the gazette rebuild source',()=>{
 const id='by:council:2008-04-19:屏东县:14';
 const source=require('../sources/history-by-election-gazette-returns.json')[id];
 const c=manifest.contests.find(r=>r.id===id);
 for(const key of ['status','seats','candidates','turnout','result_source','turnout_source','winner_source']) assert.deepEqual(source[key],c[key],key);
 assert.equal(source.candidates[0].votes,1162);
 assert.deepEqual(source.turnout,{electorate:3519,ballots:1208,valid:1162,invalid:46});
});

test('2011 Jiji official yearbook turnout and exhaustive gender count reconcile without certifying the remaining candidate vote sources',()=>{
 const id="by:township:2011-09-17:南投县:集集鎮",c=manifest.contests.find(r=>r.id===id),s=require('../sources/history-by-election-gazette-returns.json')[id],p=require('../sources/history-expansion/research/2011-jiji-yearbook/evidence.json');
 assert.deepEqual(c.turnout,p.proposedTurnout);assert.deepEqual(c.turnout,s.turnout);assert.equal(c.partial_turnout,undefined);assert.equal(c.previous_partial_turnout.electorate,9473);assert.equal(c.previous_partial_turnout.reportedTurnoutPercent,59.32);assert.deepEqual(c.candidate_roster_evidence.rows,[[1,'嚴鴻邦'],[2,'陳榮森'],[3,'蔡鋒河']]);assert.deepEqual(c.candidates,s.candidates);assert.equal(c.candidates[2].gender,'男');assert.equal(c.candidates[2].gender_evidence.method,'deduced-from-exhaustive-official-count-and-official-roster');
 const report=core.completeness(manifest),measured=report.records.find(r=>r.id===id);assert.equal(measured.turnout,'verified');assert.equal(measured.gender.checked,3);assert.ok(report.tasks.some(t=>t.id===id&&t.field==='primary-source'));assert.ok(!report.tasks.some(t=>t.id===id&&['turnout','gender'].includes(t.field)));const invalid=structuredClone(c);invalid.turnout.ballots++;assert.ok(core.validate({...manifest,contests:[invalid]}).length);
});

test('1997 Zhuqi school evidence verifies post-election officeholding without inventing a by-election result',()=>{
 const key='by:township:1997-01-25:嘉义县:竹崎鄉';
 const c=manifest.contests.find(x=>x.id===key), archived=require('../sources/history-by-election-gazette-returns.json')[key].catalog;
 assert.deepEqual(c.partial_candidate_returns,archived.partial_candidate_returns);
 assert.equal(c.source_notes,archived.source_notes);
 assert.doesNotMatch(c.source_notes,/确认[^。]*当选人游吉焜/);
 assert.match(c.source_notes,/不作为当选人/);
 const [r]=c.partial_candidate_returns.rows;
 assert.deepEqual([r.name,r.elected,r.number,r.party,r.votes],['陳吉焜',null,null,null,null]);
 const e=r.postElectionOfficeholding;
 assert.deepEqual([e.name,e.observedDate,e.office,e.page],['陳吉焜','1997-04-13','township',2]);
 assert.match(e.source,/^https:\/\/www\.jcps\.cyc\.edu\.tw\/.+#page=2$/);
 assert.match(e.sha256,/^[a-f0-9]{64}$/);
 assert.ok(core.completeness(manifest).tasks.some(t=>t.id===key&&t.field==='tickets'));
});

test('Chiayi notices distinguish announcement dates from the actual by-election dates',()=>{
 const data=require('../sources/history-by-election-gazette-returns.json');
 const cases=[
  ['1993-02-20','六腳鄉','1992-12-01','楊再興'],
  ['1996-09-22','水上鄉','1996-07-05','鄭來居'],
  ['1996-09-22','溪口鄉','1996-07-05','劉邦詩'],
  ['1997-01-25','竹崎鄉','1996-11-20','游吉焜'],
  ['2011-03-19','大埔鄉','2011-02-01','黃國明']
 ];
 for(const [date,district,notice,winnerAsPrinted] of cases){
  const id='by:township:'+date+':嘉义县:'+district, c=manifest.contests.find(x=>x.id===id);
  assert.equal(c.date,date);
  const entry=c.retrospectiveNotice;
  assert.equal(entry.announcementDate,notice);
  assert.ok(notice<date);
  assert.equal(entry.winnerAsPrinted,winnerAsPrinted);
  assert.equal(entry.seats,1);
  assert.match(entry.source,/\/cycec\/article\/15378$/);
  assert.deepEqual(entry,data[id].catalog.retrospectiveNotice);
 }
});

test('Miaoli 248 official minutes close only the 2007 Yuanli candidate result gap',()=>{
 const key='by:township:2007-03-31:苗栗县:苑裡鎮';
 const row=manifest.contests.find(x=>x.id===key);
 assert.deepEqual(row.candidates.map(c=>[c.number,c.name,c.votes,c.elected]),[[1,'洪木貴',4200,false],[2,'林月珠',8727,true],[3,'葉益男',6058,false]]);
 assert.ok(row.candidates.every(c=>c.party==='政党资料缺失'));
 assert.deepEqual(row.candidates.map(c=>c.gender),['男','女','男']);
 assert.equal(row.turnout,null);
 assert.equal(row.official_return_evidence.reportedTurnoutPercent,53.94);
 assert.equal(row.official_return_evidence.candidateVotesSum,18985);
 assert.match(row.result_source,/e266f9c2-.+#page=10$/);
 const summary=core.completeness(manifest);
 assert.equal(summary.records.find(x=>x.id===key).tickets,'verified');
 assert.deepEqual(summary.tasks.filter(t=>t.id===key).map(t=>t.field).sort(),['party','turnout']);
 const g=require('../sources/history-by-election-gazette-returns.json')[key];
 assert.deepEqual(row.candidates,g.candidates);
 assert.deepEqual(row.official_return_evidence,g.official_return_evidence);
});

test('Pingtung 310 and 311 verify all 2007 Manzhou ballots and the actual announcement',()=>{
 const k='by:township:2007-03-31:屏东县:滿州鄉', row=manifest.contests.find(x=>x.id===k);
 assert.deepEqual(row.candidates.map(x=>[x.number,x.name,x.votes,x.elected]),[[1,'熊師範',2456,true],[2,'潘坤福',2101,false]]);
 assert.deepEqual(row.turnout,{electorate:6888,ballots:4602,valid:4557,invalid:45});
 assert.deepEqual(row.candidates.map(x=>[x.gender,x.party]),[['男','政党资料缺失'],['男','政党资料缺失']]);
 assert.equal(row.official_return_evidence.winnerNoticeDate,'2007-04-04');
 assert.match(row.official_return_evidence.determinationSource,/01b928b4-.+#page=5$/);
 assert.match(row.official_return_evidence.executedNoticeReference,/c52fec29-.+#page=2$/);
 const c=core.completeness(manifest);
 assert.deepEqual(c.tasks.filter(x=>x.id===k).map(x=>x.field).sort(),['party']);
 const g=require('../sources/history-by-election-gazette-returns.json')[k];
 assert.deepEqual(g.candidates,row.candidates);
 assert.deepEqual(g.turnout,row.turnout);
});

test('2007 Taoyuan minutes scope the two original rosters and official partial turnout',()=>{
 const old='by:township:2007-04-22:桃園县:蘆竹鄉';
 assert.ok(!manifest.contests.some(c=>c.id===old),'wrong date must not create a duplicate contest');
 const cases=[
   ['2007-02-10:桃園县:觀音鄉',41134,53.24,[8328,467,2632,10189],4,'11430'],
   ['2007-04-21:桃園县:蘆竹鄉',86772,34.27,[7504,10973,10934],2,'11448']
 ];
 const report=core.completeness(manifest),source=require('../sources/history-by-election-gazette-returns.json');
 for(const [id,electorate,rate,votes,winner,number] of cases){
   const c=manifest.contests.find(x=>x.id==='by:township:'+id);
   assert.equal(c.status,'district-results');assert.equal(c.turnout,null);
   assert.deepEqual(c.candidates.map(x=>x.votes),votes);
   assert.equal(c.candidates.find(x=>x.elected).number,winner);
   assert.equal(c.result_source,'https://web.cec.gov.tw/tyec/article/'+number);
   assert.deepEqual([c.partial_turnout.electorate,c.partial_turnout.reportedTurnoutPercent],[electorate,rate]);
   assert.deepEqual([c.partial_turnout.ballots,c.partial_turnout.valid,c.partial_turnout.invalid],[null,votes.reduce((n,x)=>n+x,0),null]);
   assert.deepEqual(c.candidates,source[c.id].candidates);
   assert.deepEqual(c.partial_turnout,source[c.id].partial_turnout);
   assert.equal(report.records.find(r=>r.id===c.id).tickets,'verified');
   assert.equal(report.records.find(r=>r.id===c.id).turnout,'pending');
   const bad=structuredClone(manifest);const p=bad.contests.find(r=>r.id===c.id).partial_turnout;
   p.sourceSections.rate=p.sourceSections.electorate;
   assert.ok(core.validate(bad).some(x=>x.includes(c.id)&&x.includes('官方部分统计')));
 }
 const l=manifest.contests.find(x=>x.id.endsWith('2007-04-21:桃園县:蘆竹鄉'));
 assert.equal(l.date_correction.priorDate,'2007-04-22');
 assert.equal(l.candidates.find(c=>c.elected).party,'中國國民黨');
 assert.deepEqual(l.candidates.map(c=>c.gender),['男','女','男']);
});

test('Taipei County meeting 271 supplies only two by-election winners and their official ballots',()=>{
 const a=core.completeness(manifest);
 const copy=require('../sources/history-by-election-gazette-returns.json');
 for(const [sub,name,votes] of [['2007-07-08:台北县:鶯歌鎮','蘇有仁',13663],['2007-07-22:台北县:林口鄉','蔡宗一',8844]]){
  const id='by:township:'+sub,c=manifest.contests.find(x=>x.id===id);
  assert.equal(c.status,'catalog-only');
  assert.equal(c.turnout,null);
  const p=c.partial_candidate_returns;
  assert.ok(p.rosterComplete);
  assert.equal(p.rows.length,3);
  const w=p.rows.find(x=>x.elected===true);
  assert.deepEqual([w.name,w.votes],[name,votes]);
  assert.ok(p.rows.filter(x=>x!==w).every(x=>x.elected===false));
  for(const r of p.rows.filter(x=>x!==w)){if(id.includes('鶯歌')&&r.name==='游盛政'){assert.equal(r.votes,9355);assert.deepEqual(r.voteDerivation,{winnerVotes:13663,reportedMargin:4308});assert.match(r.voteSourceStatus,/derived-official-return-pending/);}else assert.equal(r.votes,null);}
  assert.match(w.voteSource,/0793a8a9-.+#page=3$/);
  assert.deepEqual(p,copy[id].catalog.partial_candidate_returns);
  assert.ok(a.tasks.some(x=>x.id===id&&x.field==='tickets'));
 }
});

test('Changhua mentions two distinct by-election offices, and only winner votes are verified',()=>{
 const ids=['by:council:2007-04-15:彰化县:9','by:township:2007-04-15:彰化县:線西鄉'];
 const expected=[[5,'陳榮妹',283,60.79],[2,'蔡麗娟',4520,57.46]],a=core.completeness(manifest);
 const raw=require('../sources/history-by-election-gazette-returns.json');
 for(let i=0;i<ids.length;i++){
  const c=manifest.contests.find(x=>x.id===ids[i]),p=c.partial_candidate_returns,w=p.rows.find(x=>x.elected);
  assert.equal(c.status,'catalog-only');assert.equal(c.turnout,null);assert.ok(p.rosterComplete);
  assert.deepEqual([p.expectedCandidates,w.name,w.votes,p.verifiedWinnerVoteEvidence.recordedTurnoutPercent],expected[i]);
  assert.ok(p.rows.filter(r=>!r.elected).every(r=>r.votes===null&&r.number===null));
  assert.deepEqual(p,raw[ids[i]].catalog.partial_candidate_returns);
  assert.ok(a.tasks.some(t=>t.id===ids[i]&&t.field==='tickets'));
 }
});

test('Xizhou 2008 actually voted and the proven winner is partial data, not a complete table',()=>{
 const id='by:township:2008-01-19:彰化县:溪州鄉';
 const c=manifest.contests.find(x=>x.id===id);
 const source=require('../sources/history-by-election-gazette-returns.json')[id].catalog;
 assert.equal(c.date,'2008-01-19');assert.equal(c.term,15);assert.equal(c.status,'catalog-only');
 assert.equal(c.scheduledSeats,1);assert.equal(c.candidates,null);assert.equal(c.turnout,null);
 assert.equal(c.partial_candidate_returns.rosterComplete,false);
 assert.equal(c.partial_candidate_returns.expectedCandidates,3);
 assert.deepEqual(c.partial_candidate_returns.rows.map(x=>[x.name,x.number,x.votes,x.elected]),[['呂炉山',null,5331,true],['林連堂',null,null,false],['江淑芬',null,null,null]]);
 assert.deepEqual(c.partial_candidate_returns,source.partial_candidate_returns);
 assert.equal(c.partial_candidate_returns.verifiedWinnerVoteEvidence.meeting,254);
});


test('1997 Taoyuan and 2007 Keelung official PDF returns reconcile all towns',()=>{
 const proof=require('../sources/history-by-election-mayor-1997-2007-official-returns.json'),source=require('../sources/history-by-election-gazette-returns.json'),report=core.completeness(manifest);
 for(const [id,e] of Object.entries(proof.records)){
  const c=manifest.contests.find(x=>x.id===id);
  assert.deepEqual(c.turnout,e.turnout);
  assert.deepEqual(c.candidates.map(r=>[r.number,r.name,r.gender,r.party,r.votes,r.elected]),e.rawCandidateRows.map(([n,name,sex,party,v,w])=>[n,name,sex,party||'無黨籍',v,w]));
  assert.deepEqual(c.town_results.map(t=>[t.name,...t.candidates.map(r=>r.votes),t.turnout.valid,t.turnout.invalid,t.turnout.ballots,t.turnout.electorate]),e.townRows);
  assert.deepEqual(c.town_results,source[id].town_results);assert.deepEqual(c.original_core_audit,source[id].original_core_audit);
  assert.equal(report.records.find(r=>r.id===id).town,'verified');assert.ok(!report.tasks.some(t=>t.id===id));
 }
 const official=report.records.filter(r=>r.catalogSourceType==='official-index');
 assert.equal(official.length,47);assert.ok(official.every(r=>r.status==='core'));
 assert.deepEqual(official.filter(r=>r.town==='pending').map(r=>r.id),['by:council:2024-04-13:台中市:15']);
});

test('Niaosong 2007 roster enumerates three official numbers without inventing ballots or recommendation',()=>{
 const id='by:township:2007-11-10:高雄县:鳥松鄉',c=manifest.contests.find(x=>x.id===id),p=c.partial_candidate_returns;
 const original=require('../sources/history-by-election-gazette-returns.json')[id].catalog;
 assert.equal(c.status,'catalog-only');
 assert.equal(c.candidates,null);
 assert.equal(c.turnout,null);
 assert.equal(p.rosterComplete,true);
 assert.equal(p.expectedCandidates,3);
 assert.deepEqual(p.rows.map(r=>[r.number,r.name,r.party,r.votes,r.elected]),[[1,'張美瑤','中國國民黨',5219,true],[2,'王慧玲',null,null,false],[3,'陳金川',null,null,false]]);
 assert.ok(p.rows.every(r=>r.source===p.rosterEvidence.source));
 assert.notEqual(p.rows[0].voteSource,p.rosterEvidence.source);
 assert.deepEqual(p,original.partial_candidate_returns);
 const audit=core.completeness(manifest),record=audit.records.find(r=>r.id===id);
 assert.equal(record.partialRoster.complete,true);
 assert.ok(audit.tasks.some(t=>t.id===id&&t.field==='tickets'));
});

test('Wulai 2008 official single-seat outcome verifies a registered candidate did not win without inventing votes',()=>{
 const id='by:township:2008-05-11:台北县:烏來鄉',c=manifest.contests.find(r=>r.id===id),p=c.partial_candidate_returns;
 assert.equal(c.status,'catalog-only');
 assert.equal(c.scheduledSeats,1);
 assert.equal(p.rosterComplete,false);
 assert.equal(p.expectedCandidates,4);
 assert.deepEqual(p.rows.map(r=>[r.name,r.votes,r.elected]),[['張金榮',1443,true],['陳金明',null,false]]);
 assert.match(p.rows[1].source,/5a5a2412-.+#page=2$/);
 assert.match(p.rows[1].winnerSource,/5a5a2412-.+#page=3$/);
 assert.equal(c.turnout,null);
 assert.ok(core.completeness(manifest).tasks.some(r=>r.id===id&&r.field==='tickets'));
});

test('The 2008 Douliu dispatch is attributed without claiming an official return',()=>{
 const id='by:township:2008-01-26:云林县:斗六市',c=manifest.contests.find(r=>r.id===id),p=c.partial_candidate_returns;
 assert.equal(c.status,'catalog-only');assert.equal(c.candidates,null);assert.equal(c.turnout,null);assert.equal(c.partial_turnout,undefined);
 assert.equal(p.rosterComplete,false);assert.equal(p.expectedCandidates,4);
 assert.deepEqual(p.rows.map(r=>[r.number,r.name,r.votes,r.party,r.elected]),[[null,'張和平',10392,'中國國民黨',true],[null,'高孟定',6407,'民主進步黨',false],[null,'周秀月',3971,'中國國民黨',false],[null,'陳慶興',2959,'無黨籍',false]]);
 assert.equal(p.reportedResults.reportedElectorate,76886);
 assert.equal(p.rows.reduce((n,r)=>n+r.votes,0),p.reportedResults.reportedVoteSum);
 assert.deepEqual(p,require('../sources/history-by-election-gazette-returns.json')[id].catalog.partial_candidate_returns);
 const a=core.completeness(manifest),record=a.records.find(r=>r.id===id);
 assert.equal(record.tickets,'pending');assert.equal(record.turnout,'pending');
 assert.ok(a.tasks.some(t=>t.id===id&&t.field==='tickets'));
 const bad=structuredClone(c);bad.partial_candidate_returns.rows[1].source='https://example.org/';
 assert.ok(core.validate({...manifest,contests:[bad]}).length);
 const wrongSum=structuredClone(c);wrongSum.partial_candidate_returns.reportedResults.reportedVoteSum+=1;
 assert.ok(core.validate({...manifest,contests:[wrongSum]}).length);
});

test('2000 Linxi council and court evidence adds a contest without inventing tickets',()=>{
 const key='by:township:2000-03-18:彰化县:線西鄉';
 const c=manifest.contests.find(row=>row.id===key),p=c.partial_candidate_returns;
 assert.equal(c.term,13);assert.equal(c.status,'catalog-only');assert.equal(c.candidates,null);assert.equal(c.turnout,null);
 assert.equal(p.rosterComplete,false);assert.equal(p.expectedCandidates,null);
 assert.deepEqual(p.rows.map(r=>[r.name,r.elected,r.number,r.votes,r.party,r.gender]),[['黃漢鉛',true,null,null,null,'男']]);
 const evidence=require('../sources/history-by-election-gazette-returns.json')[key].catalog;
 assert.deepEqual(evidence.catalogVerification,c.catalogVerification);
 assert.deepEqual(core.validate({...manifest,contests:[c]}),[]);
 assert.ok(core.validate({...manifest,contests:[{...c,id:'unrelated',source_url:c.source_url}]}).some(e=>e.includes('缺少官方来源')));
 assert.ok(core.completeness(manifest).tasks.some(t=>t.id===key&&t.priority===1));
});

test('Parallel candidate identity evidence survives rebuilding all four 2007 rounds',()=>{
 const source=require('../sources/history-by-election-gazette-returns.json');
 const expected=new Set(['林丕章','潘坤福','洪木貴','葉益男','吳宗憲','陳奕欽']);
 for(const contest of manifest.contests){
  for(const row of contest.candidates||[]){
   if(!expected.has(row.name)||row.gender_source_status!=='cross-election-identity')continue;
   assert.equal(row.gender,'男');
   assert.ok(row.gender_sources.length>=2&&row.gender_sources.every(url=>url.startsWith('https://')));
   assert.deepEqual(source[contest.id].candidates.find(c=>c.number===row.number),row);
   expected.delete(row.name);
  }
 }
 assert.deepEqual([...expected],[]);
});

test('1982 incorporation supplementary elections retain city aggregates, not substitute district or candidate results',()=>{
 const h=manifest.contests.find(c=>c.id==='by:council:1982-09-18:新竹市:city-summary'),j=manifest.contests.find(c=>c.id==='by:council:1982-09-18:嘉义市:city-summary');
 const report=core.completeness(manifest),rebuild=require('../sources/history-by-election-gazette-returns.json');
 assert.deepEqual(report.offices.council.citywideSummaries,{complete:1,partial:1});
 for(const [c,want] of [[h,[165315,87046,85434,1612,52.65,7]],[j,[145607,null,null,null,65.5,8]]]){
  const s=c.citywide_summary;
  assert.deepEqual([s.electorate,s.ballots,s.valid,s.invalid,s.reportedTurnoutPercent,c.scheduledSeats],want);
  assert.deepEqual(s,rebuild[c.id].catalog.citywide_summary);
  assert.equal(core.candidateRows(c),null);assert.equal(c.geometry,null);assert.equal(c.turnout,null);assert.equal(c.electorate,'unknown');
  const r=report.records.find(r=>r.id===c.id);assert.equal(r.partialRoster.knownWinners,c.scheduledSeats);assert.equal(r.partialRoster.winnerListVerified,true);assert.equal(r.partialRoster.complete,false);
  assert.deepEqual(c.winner_roster_evidence,rebuild[c.id].catalog.winner_roster_evidence);
  const bad=structuredClone(c);bad.partial_candidate_returns.rows[0].votes=10;assert.match(core.validate({...manifest,contests:[bad]}).join(),/部分候选人字段或官方来源无效/);
  assert.deepEqual(report.tasks.filter(r=>r.id===c.id).map(t=>t.field),['tickets']);
 }
 const scope=require('../history-coverage.js').byElectionMatrix(report,manifest,'council').results.find(x=>x.counties.some(c=>c.byRecords.some(r=>r.id===h.id)));
 assert.equal(scope.counties.find(c=>c.byRecords.some(r=>r.id===h.id)).status,'partial');
 assert.deepEqual(scope.counties.find(c=>c.byRecords.some(r=>r.id===j.id)).metrics.find(x=>x.label.startsWith('全市四项')).complete,0);
 for(const [c,field,value] of [[h,'valid',85435],[j,'ballots',95373],[h,'scope','district']]){
  const copy=structuredClone(c);copy.citywide_summary[field]=value;
  assert.match(core.validate({...manifest,contests:[copy]}).join(),/全市统计无法对账/);
 }
});

test('derived valid ballots preserve unknown totals and reject altered evidence',()=>{
 const rebuilt=require('../sources/history-by-election-gazette-returns.json'),rows=manifest.contests.filter(c=>c.partial_turnout?.status==='partial-derived-valid-from-candidate-totals');assert.ok(rows.length>=4);
 for(const c of rows){assert.deepEqual(c.partial_turnout,rebuilt[c.id].partial_turnout);assert.equal(c.partial_turnout.valid,c.candidates.reduce((sum,r)=>sum+r.votes,0));assert.equal(c.partial_turnout.ballots,null);assert.equal(c.partial_turnout.invalid,null);
 for(const mutate of [p=>p.valid++,p=>p.ballots=p.valid,p=>p.validSource.values[0]++,p=>p.validSource.source='https://example.com/']){const bad=structuredClone(manifest);mutate(bad.contests.find(r=>r.id===c.id).partial_turnout);assert.ok(core.validate(bad).some(e=>e.startsWith(c.id+':')));}}
 });

test('1983 Hualien district-eight oath records only the directly proven winner and sex',()=>{
 const id='by:council:1983-03-26:花莲县:8',c=manifest.contests.find(x=>x.id===id),g=require('../sources/history-by-election-gazette-returns.json')[id].catalog;
 assert.deepEqual(c.official_induction_evidence,g.official_induction_evidence);
 assert.equal(c.official_induction_evidence.oathDate,'1983-05-06');
 assert.equal(c.date,'1983-03-26');
 assert.equal(c.geometry,null);assert.equal(c.turnout,null);assert.equal(core.candidateRows(c),null);
 assert.deepEqual(c.partial_candidate_returns.rows.map(r=>[r.name,r.gender,r.elected,r.number,r.party,r.votes]),[['田定芳','男',true,null,null,null]]);
 assert.deepEqual(core.completeness(manifest).tasks.filter(t=>t.id===id).map(t=>t.field),['tickets']);
 for(const alter of [x=>x.partial_candidate_returns.rows[0].votes=1,x=>x.official_induction_evidence.oathDate='1983-03-26',x=>x.official_induction_evidence.scans[0].sha256='unverified']){
  const x=structuredClone(c);alter(x);assert.match(core.validate({...manifest,contests:[x]}).join(),/当届宣誓记录无法对账/);
 }
});
test('Keelung cross-checked secondary nominations survive rebuilding but do not count as verified recommendations',()=>{
 const id='by:legislative:1998-01-24:基隆市:all',c=manifest.contests.find(x=>x.id===id),g=require('../sources/history-by-election-gazette-returns.json')[id];
 assert.deepEqual(c.candidates,g.candidates);
 const pending=c.candidates.filter(r=>r.party_source_status==='secondary-by-election-nomination-crosschecked-primary-pending');
 assert.deepEqual(pending.map(r=>[r.name,r.party,r.votes]),[['程惠卿','民主進步黨',45179],['李彌','新黨',33573]]);
 assert.equal(core.completeness(manifest).records.find(r=>r.id===id).party.checked,1);
});

// Derived valid votes may be known independently of electorate and turnout rate.
test('historical derived-only turnout accepts explicit unknown electorate and rate, rejects false totals',()=>{
 for(const id of ["by:legislative:1998-01-24:基隆市:all","by:legislative:1998-01-24:新竹县:all"]){
  const c=manifest.contests.find(x=>x.id===id),p=c.partial_turnout;
  assert.equal(p.electorate,null);assert.equal(p.reportedTurnoutPercent,null);
  assert.equal(p.valid,c.candidates.reduce((sum,r)=>sum+r.votes,0));
  assert.deepEqual(core.validate({...manifest,contests:[c]}),[]);
  for(const changed of [{...p,valid:p.valid+1},{...p,reportedTurnoutPercent:101},{...p,electorate:1},{...p,validSource:{...p.validSource,scope:'wrong'}},{...p,ballots:p.valid}])assert.ok(core.validate({...manifest,contests:[{...c,partial_turnout:changed}]}).length);
 }
});

test('public scope includes cutoff and excludes earlier contests and tasks without altering archive',()=>{
 const active=core.activeManifest(manifest);
 assert.equal(core.scopeStart,'1987-07-15');
 assert.equal(core.inScope({date:'1987-07-14'}),false);
 assert.equal(core.inScope({date:'1987-07-15'}),true);
 assert.equal(core.inScope({date:'1987-07-16'}),true);
 assert.ok(manifest.contests.some(c=>!core.inScope(c)));
 assert.ok(active.contests.every(core.inScope));
 const report=core.completeness(active);
 assert.ok(report.records.every(core.inScope));assert.ok(report.tasks.every(core.inScope));
 assert.equal(report.total.known,active.contests.length);
});

test('Taichung 2024 station 21 belongs to North, not Beitun, without promoting unknown turnout',()=>{
 const archive=require('../assets/history-by-elections.json');
 const evidence=require('../sources/history-by-election-partial-2024-taichung-15.json');
 const c=archive.contests.find(c=>c.id===evidence.contestId), p=c.partial_town_results;
 const source=require('../sources/history-by-election-gazette-returns.json')[c.id];
 assert.deepEqual(source.partial_town_results,p);
 assert.equal(evidence.geographyRepair.pollingStation,21);
 assert.equal(new Set(evidence.geographyRepair.villages).size,36);
 assert.deepEqual(p.filter(r=>['北區','北屯區'].includes(r.name)).map(r=>[r.name,r.turnout.electorate,r.turnout.valid,...r.candidates.map(c=>c.votes)]),
   [['北屯區',1008,139,5,10,47,30,47],['北區',434,52,0,0,11,11,30]]);
 assert.equal(p.length,29);
 assert.ok(p.every(r=>r.candidates.length===5&&r.turnout.ballots===null&&r.turnout.invalid===null));
 assert.deepEqual(c.candidates.map(r=>p.reduce((n,t)=>n+t.candidates.find(x=>x.number===r.number).votes,0)),c.candidates.map(r=>r.votes));
 assert.equal(c.town_results,undefined);
 const audit=require('../history-by-election-core.js').completeness(archive);
 assert.equal(audit.records.find(r=>r.id===c.id).town,'pending');
});
