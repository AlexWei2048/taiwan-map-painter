'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {compare}=require('../scripts/village-reconciliation.cjs');
const {evaluate}=require('../scripts/village-evaluation.cjs');
const index=require('../reports/village-evaluation.json'),queue=require('../reports/village-backfill-queue.json');
const manifest=require('../assets/village-elections/manifest.json');
test('Independent village coverage keeps each original source and separates scopes and dates',()=>{
 const stored=index.regular.filter(r=>r.file);
 assert.equal(stored.length,manifest.datasets.reduce((n,d)=>n+d.counties.length,0));
 assert.equal(stored.reduce((n,r)=>n+r.units,0),manifest.datasets.reduce((n,d)=>n+d.unitCount,0));
 assert.equal(index.summary.errors,0);
 assert.equal(index.parentCoreUnchanged,true);
 assert.ok(stored.every(r=>r.expectedVillages!==null||r.state!=='recorded'));
 assert.equal(stored.find(r=>r.county==='嘉义市'&&r.year===2022).date,'2022-12-18');
 assert.ok(queue.discovery.every(t=>!stored.some(r=>r.office===t.office&&r.year===t.cycle&&t.countyScope.split('／').includes(r.county))));
 assert.equal(new Set(index.byElection.map(r=>r.id)).size,index.byElection.length);
 assert.ok(index.byElection.every(r=>r.date>='1987-07-15'));
 assert.ok(index.byElection.some(r=>r.office==='provincial-council'));
 assert.ok(index.byElection.some(r=>r.office==='national-assembly'));
});
test('Explicit station evidence is checked for repeated allocation, never inferred from geography',()=>{
 const shard=structuredClone(require('../assets/village-elections/2026-mayor-regional/09020.json'));
 const result=()=>evaluate(shard,{issues:[]},[],[]);
 assert.equal(result().status.mapping,'partial_verified');
 shard.units[1].stationIds.push(shard.units[0].stationIds[0]);
 assert.equal(result().status.mapping,'conflict');
 assert.equal(result().state,'conflict');
});
test('Missing parent fields remain unknown and zero is tested against actual subtotals',()=>{
 const unit={statistics:{valid_votes:0,invalid_votes:0,ballots_cast:0,registered_voters:0},votes:[['c',0]]};
 const r=compare([unit],new Map([['c','2']]),{valid_votes:0,invalid_votes:1},{2:0,3:0});
 assert.equal(r.checks,2);assert.equal(r.issues.filter(i=>i.state==='unknown').length,2);
 assert.equal(r.issues.filter(i=>i.state==='conflict').length,2);
});
test('A roster alone cannot certify references, missing codes or unreviewed parent sources',()=>{
 const live=structuredClone(require('../assets/village-elections/2026-mayor-regional/09020.json'));
 const fs=require('node:fs'),crypto=require('node:crypto'),proofPath='sources/history-expansion/research/2026-kinmen-ordinary-ris-cec-official-code-111/evidence.json',P=require('../'+proofPath),q=P.ballots.mayor;
 const fingerprint=b=>({bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex'),gitBlob:crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')});
 assert.equal(q.path,'assets/village-elections/2026-mayor-regional/09020.json');
 assert.deepEqual(fingerprint(fs.readFileSync(q.path)),q.new);
 assert.deepEqual([live.units.length,q.acceptedRows.length,q.heldRows.length],[37,37,0]);
 const accepted=new Map(q.acceptedRows.map(r=>[r[0],r]));assert.equal(accepted.size,37);
 const identity={kind:'official_ris_cec_election_period',proofFile:proofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'};
 const s={...live,units:live.units.map(u=>{
  const r=accepted.get(u.id);assert.ok(r);assert.deepEqual([u.id,u.sourceCode,u.sourceCodeStatus,u.stationIds,u.sourceCodeEvidence],[r[0],r[1],'official_ris_election_period_corroborated',r[3],identity]);assert.match(u.sourceCode,/^09020[0-9]{6}$/);
  const old={...u,sourceCode:null,sourceCodeStatus:r[2]};delete old.sourceCodeEvidence;return old;
 })};
 assert.deepEqual(fingerprint(Buffer.from(JSON.stringify(s,null,q.space)+'\n')),q.prior);
 const ids=s.units.map(u=>u.id);
 const review={unitIds:ids,date:s.electionDate,accepted:true,rosterEvidence:['dated roster'],dimensions:{}};
 for(const key of Object.keys(index.dimensions))review.dimensions[key]={state:'na',evidence:['test'],reason:'not reported'};
 const result=()=>evaluate(s,{issues:[]},[],[],review);
 assert.equal(result().expectedVillages,ids.length);
 assert.notEqual(result().state,'recorded');
 assert.notEqual(result().status.mapping,'na');
 for(const p of Object.values(review.dimensions)){p.state='recorded';p.verifiedIds=ids}
 assert.notEqual(result().status.boundary,'recorded');
 assert.notEqual(result().status.roster,'recorded');
 s.office='council';
 assert.notEqual(result().status.parents,'recorded');
 review.date='2022-11-26';
 assert.equal(result().expectedVillages,null);

 // The newly evidenced complete 37-code roster may be admitted, but the same
 // roster-only review cannot certify a legal boundary or an unreviewed parent.
 const rosterReview={unitIds:ids,date:live.electionDate,accepted:true,rosterEvidence:[proofPath],dimensions:{roster:{state:'recorded',verifiedIds:ids,evidence:[proofPath]}}};
 const good=evaluate(live,{issues:[]},[],[],rosterReview);
 assert.equal(good.expectedVillages,37);assert.equal(good.missingCodes,0);assert.equal(good.status.roster,'recorded');
 assert.notEqual(good.status.boundary,'recorded');assert.notEqual(good.status.parents,'recorded');assert.notEqual(good.state,'recorded');
 const missing=structuredClone(live);missing.units[0].sourceCode=null;missing.units[0].sourceCodeStatus=accepted.get(missing.units[0].id)[2];delete missing.units[0].sourceCodeEvidence;
 const withheld=evaluate(missing,{issues:[]},[],[],rosterReview);
 assert.equal(withheld.missingCodes,1);assert.notEqual(withheld.status.roster,'recorded');assert.notEqual(withheld.status.boundary,'recorded');assert.notEqual(withheld.status.parents,'recorded');
});
test('Public wording normalization leaves archived village candidate names unchanged',()=>{
 const {normalize}=require('../news-wording.js');
 for(const r of index.regular.filter(r=>r.file&&r.ballot!=='party')){
  for(const c of require('../'+r.file).candidates)assert.equal(normalize(c.name),c.name,r.id);
 }
});

test('Town view preserves core grades and does not assume a complete town return from a parent total',()=>{
 const {townCoverage}=require('../history-coverage.js');
 const e={status:'recorded',metrics:[{key:'town_split',complete:1,total:1},{key:'town_statistics',complete:0,total:1}]};
 assert.equal(townCoverage(e,'president').status,'partial');
 assert.equal(e.status,'recorded');
 assert.equal(townCoverage({...e,metrics:[]},'president').status,'unknown');
 assert.equal(townCoverage({...e,geographicCorrespondence:{status:'conflict'}},'president').status,'conflict');
 assert.equal(townCoverage({status:'na'},'president').status,'na');
 assert.equal(townCoverage(e,'township'),e);
 const matsu=index.regular.find(r=>r.id==='2024-president-regional:09007');
 assert.deepEqual([matsu.units,matsu.matched,matsu.combinedReferences,matsu.exactBoundaries],[9,1,8,0]);
 assert.equal(queue.tasks.filter(t=>t.dataFile===matsu.file).flatMap(t=>t.combinedReferenceUnits||[]).length,8);
});

test('Precinct profiles, per-number tallies and row references reconcile independently of coverage labels',()=>{
 const {attachPrecincts}=require('../scripts/village-precinct-audit.cjs');
 const d=manifest.datasets.find(x=>x.id==='2024-legislative-party');
 const layer=require('../'+d.precinctFile),s=require('../assets/village-elections/2024-legislative-party/10016.json');
 const report=require('../reports/village-precinct-intake.json'),info=report.datasets.find(x=>x.id===d.id).counties['10016'];
 assert.equal(report.totals.stations,139239);
 assert.equal(info.stations,120);
 const sub={...layer,byUnit:Object.fromEntries(s.units.map(u=>[u.id,structuredClone(layer.byUnit[u.id])]))};
 const verify=()=>attachPrecincts(d,structuredClone(s),sub,info);
 verify();
 const row=sub.byUnit[s.units[0].id][0];
 row[7][0]++;assert.throws(verify);row[7][0]--;
 row[1]=0;assert.throws(verify);
 const chiayi=index.regular.find(x=>x.year===2022&&x.county==='嘉义市');
 assert.equal(chiayi.date,'2022-12-18');assert.equal(chiayi.stations,193);assert.ok(!chiayi.precinctFile);
});
test('Penghu keeps 0105 notice, printed reporting scope and shared returns apart',()=>{
 const n=require('../assets/village-precincts/2024-penghu-notice.json');
 assert.equal(n.rows.length,120);
 assert.equal(n.rows.find(r=>r.station==='0105').village,'東安村');
 for(const b of ['plains','mountain']){
  const s=require('../assets/village-elections/2024-legislative-'+b+'/10016.json');
  const u=s.units.find(u=>u.scopeReason==='published_station_scope_differs');
  assert.equal(u.nameOfficial,'水垵村');assert.equal(u.unitType,'unresolved');
  assert.equal(s.units.filter(u=>u.unitType==='combined').length,8);
  assert.equal(s.units.filter(u=>u.scopeReason==='single_line_also_in_merged_scope').length,69);
 }
});

test('Nominal precinct announcements are scoped by date and do not create any votes',()=>{
 const early=index.regular.filter(r=>r.year===2012&&r.county==='连江县'&&r.noticeFile);
 assert.equal(early.length,5);
 for(const r of early){
  // Real 2012 original aggregate returns were added independently of the nominal notice.
  assert.equal(r.noticeStations,8);assert.equal(r.status.votes,'partial');
  assert.equal(r.status.mapping,'unknown');assert.ok(r.file);
  const s=require('../'+r.file);
  assert.equal(s.units.length,8);assert.equal(s.units.filter(u=>u.unitType==='combined').length,7);
  assert.equal(s.units.filter(u=>u.unitType==='village').length,1);
  assert.ok(s.units.every(u=>u.sourceGrain==='official_aggregate_village_record'&&!u.stationIds));
 }
 const old=require('../assets/village-precincts/2012-lienchiang-notice.json');
 const now=require('../assets/village-precincts/2024-lienchiang-notice.json');
 assert.equal(old.rows.find(r=>r.scopeAsPrinted.includes('橋仔村')).number,'0004');
 assert.equal(now.rows.find(r=>r.villages.includes('橋仔村')).station,'0007');
 assert.equal(now.rows[5].villages.includes('橋仔村'),false);
 const km=require('../assets/village-precincts/2024-kinmen-notice.json');
 assert.equal(km.rows[3].ordinaryVillage,'東門里');
 assert.equal(km.rows.filter(r=>r.indigenousTownwide).length,6);
 assert.equal(index.summary.noticeStations,233);
});

test('Yunlin station archive preserves three ballot denominators and exposes distinct download links',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
 const a=require('../scripts/yunlin-precinct-audit.cjs').audit(read);
 assert.deepEqual([a.stationRows,a.voteCells,a.statisticsFields,a.differentRegisteredStationCount],[1914,11270,7656,335]);
 for(const office of ['mayor','township','council']){const r=index.regular.find(x=>x.year===2026&&x.countyCode==='10009'&&x.ballot==='regional'&&x.office===office);assert.equal(r.precinctFile,a.groups[office].file);assert.equal(r.precinctVoteCells,a.groups[office].voteCells);assert.equal(r.precinctStationRows,638);assert.equal(r.precinctGrain,'station_ballot_not_village');}
 for(const r of index.regular.filter(x=>x.year===2026&&x.countyCode==='10009'&&x.ballot!=='regional'))assert.ok(!String(r.precinctFile).includes('regional-yunlin'));
});

test('Five-county indigenous station archives remain separate from village and printed reporting grains',()=>{
 const fs=require('node:fs'),path=require('node:path'),read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
 const a=require('../scripts/indigenous-station-intake.cjs').audit(read);
 assert.deepEqual([a.stationRows,a.voteCells,a.statisticsFields,a.districts,a.compositeRows],[4368,11884,17472,11,228]);
 assert.deepEqual([a.newVillageVoteCells,a.newVillageMappings,a.newExactBoundaries],[0,0,0]);
 for(const [key,g] of Object.entries(a.groups)){
  const [countyCode,ballot]=key.split(':');const r=index.regular.find(x=>x.year===2026&&x.office==='council'&&x.countyCode===countyCode&&x.ballot===ballot);
  assert.ok(r,key);assert.equal(r.precinctFile,g.file);assert.equal(r.precinctVoteCells,g.voteCells);assert.equal(r.precinctGrain,'station_ballot_not_village');assert.equal(r.precinctStationRows,g.stationRows);
  assert.ok(read(g.file).stations.every(s=>s.unitId===null));
 }
 assert.equal(index.summary.indigenous2026PrecinctVoteCells,11884);
});
