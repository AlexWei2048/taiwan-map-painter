'use strict';
// Import independently transcribed returns. Never copy expected fields from the live snapshot.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js'),C=require('../history-coverage.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=s=>convert(String(s??'').normalize('NFKC')).replaceAll('臺','台');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
const aliases={'吴参宝':'吴叁宝','庄干槿':'庄乾槿'}; // Explicitly retained in the original Taipei transcription report.
const identity=s=>aliases[norm(s)]||norm(s);
const party=s=>!s||s==='無'||norm(s).startsWith('无党籍')?'无党籍':norm(s);
async function importChecks(){
 const evidence=read('reports/coverage-evidence-v2.json'),snapshot=await L.loadCycle(1994,'council',fetcher);
 const reports=['reports/1994-taipei-council-official-results-crosscheck-20261201.json','reports/1994-kaohsiung-council-official-results-crosscheck-20261201.json','reports/1994-hsinchu-council-gazette-crosscheck-20261201.json'];
 let records=0;
 for(const file of reports){
  const source=read(file),county=norm(source.county),ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
  const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
  assert.equal(ds.length,source.totals.contests);assert.equal(cs.length,source.totals.candidates);
  const matched=[],checks=[];
  for(const district of source.records){
   const d=ds.find(d=>d.district_number===district.district);assert.ok(d);
   const candidates=cs.filter(c=>c.contest_id===d.contest_id);assert.equal(candidates.length,district.candidates.length);
   for(const [number,name,votes,p,gender,elected] of district.candidates){
    const c=candidates.find(c=>Number(c.ballot_number)===number);assert.ok(c);
    assert.equal(identity(source.nameVariants?.[name]||name),c.candidate_name,county+' '+district.district+' '+number);
    const expected=[party(p),gender,votes,elected];
    assert.deepEqual([c.party_name,c.gender,c.votes,c.elected_official],expected);
    matched.push(c.candidacy_id);
    checks.push({year:1994,office:'council',county,kind:'candidate_record:'+c.candidate_name,
     label:'第'+district.district+'区 '+number+'号 '+norm(name)+'：'+(source.sourceLabel||'原始清册')+'党籍／性别／得票／当选',
     expected,source:source.sourceUrl+'#page='+(district.candidatePdfPages?.[String(number)]||district.pdfPages[0]),report:file,
     originalName:name,ballotNumber:number,contest_id:d.contest_id,
     note:(source.sourceLabel||'独立原件转录')+'，按县市、选区、号次和姓名匹配；现任身份、乡镇明细和历史边界另行核验。'+(source.nameVariants?.[name]||identity(name)!==norm(name)?'姓名异文按原报告保留，未改原档。':'')});
   }
  }
  assert.equal(new Set(matched).size,source.totals.candidates);
  assert.equal(source.records.flatMap(d=>d.candidates).filter(c=>c[5]).length,source.totals.elected);
  assert.equal(source.records.flatMap(d=>d.candidates).reduce((n,c)=>n+c[2],0),source.totals.votes);
  const key=e=>e.year===1994&&e.office==='council'&&C.countyKey(norm(e.county),1994)===C.countyKey(county,1994);
  const old=evidence.entries.find(key)||{};
  const entry={...old,year:1994,office:'council',county,expectedContests:source.totals.contests,expectedCandidates:source.totals.candidates,
   contestIds:ds.map(d=>d.contest_id),candidateIds:matched,rosterVerified:true,referenceOnly:false,sourceVerified:true,
   source:source.sourceUrl,rosterVerificationReport:file,
   note:(source.sourceLabel||'当届官方原始清册')+'已按选区、号次、姓名匹配全部'+matched.length+'人；党籍、性别、得票及当选逐项核对。原表无现任栏；乡镇票表和历史边界仍独立检查。'};
  evidence.entries=evidence.entries.filter(e=>!key(e));evidence.entries.push(entry);
  // Re-running replaces only this report's checks; all other evidence survives.
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==file);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 // This court record establishes the original proclamation and later recount
 // versions, not a complete amended return. Do not silently replace one version.
 const disputeFile='sources/history-1994-yunlin-district6-recount-20261202.json';
 if(fs.existsSync(path.join(root,disputeFile))){
  const src=read(disputeFile),county='云林县';
  const ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county&&d.district_number===6);
  assert.equal(ds.length,1);const d=ds[0],cs=snapshot.candidacies.filter(c=>c.contest_id===d.contest_id);
  assert.equal(cs.length,src.original.candidateCount);assert.equal(d.seats,src.original.seats);
  assert.equal(cs.filter(c=>c.elected_official).length,src.original.seats);
  assert.equal(cs.reduce((n,c)=>n+c.votes,0),d.valid_votes);
  const final=src.finalReproclamation;
  assert.equal(final.electionYear,src.year);assert.equal(final.office,'council');assert.equal(final.contestId,d.contest_id);
  assert.equal(final.basis,'court-tie-followed-by-drawing');
  assert.equal(final.winner.recountVotes,final.other.recountVotes);
  assert.equal(final.completeAmendedReturnObtained,false);
  for(const [row,initiallyWon] of [[final.winner,false],[final.other,true]]){
   const original=src.original.candidates.find(c=>c.number===row.number);
   assert.ok(original);assert.equal(row.name,original.name);assert.equal(original.elected,initiallyWon);
  }
  assert.deepEqual(src.events.find(e=>e.type==='final_judgment_second_litigation').votes,[final.winner.recountVotes,final.other.recountVotes]);
  assert.equal(src.events.at(-1).date,final.proclaimed);
  assert.equal(src.events.at(-1).sourceIndex,final.winnerSourceIndex);
  const resultNote='后续司法重验两人均为'+final.winner.recountVotes+'票；'+norm(final.winner.name)+'抽签取得末席，'+final.proclaimed+'由省选委会重新公告当选。全区修订票表和票券统计仍未取得。';
  const checks=[];
  for(const row of src.original.candidates){
   const matches=cs.filter(c=>Number(c.ballot_number)===row.number&&norm(c.candidate_name)===norm(row.name));
   assert.equal(matches.length,1);const c=matches[0];
   assert.equal(c.votes,row.votes);assert.equal(c.elected_official,row.elected);
   assert.equal(snapshot.candidacies.filter(x=>norm(x.candidate_name)===norm(row.name)&&snapshot.contests.some(t=>t.contest_id===x.contest_id&&t.county_name===county&&t.election_id==='1994-council-counties')).length,1);
   checks.push({year:1994,office:'council',county,kind:'candidate_votes:'+c.candidate_name,expected:row.votes,
    electorate:'regional',label:'第6选区 '+row.number+'号 '+c.candidate_name+'：1994年初次公告得票（非最终重验值）',
    source:src.sources[0].url,report:disputeFile,contest_id:d.contest_id,ballotNumber:row.number,
    note:'法院判决引述初次公告。'+resultNote});
  }
  const key=e=>e.year===1994&&e.office==='council'&&C.countyKey(norm(e.county),1994)===county;
  const prior=evidence.entries.find(key)||{};
  const superseded='1994年云林县议员第6选区：现存4号许振明6448票未当选、10号徐忠彻6449票当选，为初次公告。1994年底法院确认许6450票、徐6449票；1995年4月21日重行公告许当选。1997年4月30日后案确定二人均6448票，许当选无效。中选会第231、233次会议要求依法重行审定并在末席同票时抽签。尚缺最终抽签及重行公告、全区修订票表；原始结果保留，不冒充最终结果。';
  const conflictNote='1994年云林县议员第6选区：表格是初次开票公告，并非最终结果。'+resultNote+'中选会第278次会议确认当选人与重行公告日；公告原张与抽签日仍待取得。';
  const priorNotes=(prior.conflictNote||'').replace(superseded,'').split('；').filter(Boolean);
  // Preserve any unrelated conflict notes while explicitly retiring the obsolete version.
  const note=prior.conflictNote?.includes(conflictNote)?prior.conflictNote:[...new Set([...priorNotes,conflictNote])].join('；');
  evidence.entries=evidence.entries.filter(e=>!key(e));
  evidence.entries.push({...prior,year:1994,office:'council',county,sourceConflict:true,
   source:[...new Set([...(prior.source||'').split('；'),...src.sources.map(x=>x.url)].filter(Boolean))].join('；'),
   conflictNote:note,
   recountEvidence:disputeFile,rosterVerified:prior.rosterVerified===true});
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==disputeFile);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 // The city council term roster lists the chair and deputy separately from
 // the other members. This verifies the winning names, not the entire
 // candidate register or each member's vote, party, or date of incumbency.
 const chiayiFile='sources/history-1994-chiayi-city-council-winners-20261202.json';
 if(fs.existsSync(path.join(root,chiayiFile))){
  const src=read(chiayiFile),county='嘉义市';
  const ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
  const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
  const official=[src.chair,src.deputy,...src.members].map(norm),wins=cs.filter(c=>c.elected_official===true);
  assert.equal(ds.length,2);assert.equal(cs.length,35);
  assert.equal(new Set(official).size,src.seats);assert.equal(wins.length,src.seats);
  assert.deepEqual(wins.map(c=>norm(c.candidate_name)).sort(),[...official].sort());
  assert.equal(wins.filter(c=>c.gender==='女').length,src.femaleMembers);
  const checks=official.map(name=>{
   const matches=cs.filter(c=>norm(c.candidate_name)===name);assert.equal(matches.length,1);
   const c=matches[0];return {year:1994,office:'council',county,kind:'candidate_elected:'+c.candidate_name,
    electorate:'regional',expected:true,label:c.candidate_name+'：第四届议会成员名录与当选标记一致',
    source:src.sourceUrl,report:chiayiFile,contest_id:c.contest_id,ballotNumber:Number(c.ballot_number),
    note:'议会历届成员页（含单列正副议长）与现档全部22个当选姓名一致；不是完整参选登记册，不单独确认票数或党籍。'};
  });
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==chiayiFile);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 const taichungFile='sources/history-1994-taichung-council-winners-20261202.json';
 if(fs.existsSync(path.join(root,taichungFile))){
  const src=read(taichungFile),checks=[];
  for(const row of src.counties){
   const county=norm(row.county),ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
   const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
   const official=row.members.map(norm),wins=cs.filter(c=>c.elected_official===true);
   assert.equal(ds.length,row.districts);assert.equal(cs.length,row.candidates);
   assert.equal(new Set(official).size,row.seats);assert.equal(wins.length,row.seats);
   assert.deepEqual(wins.map(c=>norm(c.candidate_name)).sort(),[...official].sort());
   for(const name of official){
    const matches=cs.filter(c=>norm(c.candidate_name)===name);assert.equal(matches.length,1);
    const c=matches[0],d=ds.find(d=>d.contest_id===c.contest_id);
    checks.push({year:1994,office:'council',county,kind:'candidate_elected:'+c.candidate_name,
     electorate:d.electorate,expected:true,label:c.candidate_name+'：第十三届议会成员名录与当选标记一致',
     source:row.sourceUrl,report:taichungFile,contest_id:d.contest_id,ballotNumber:Number(c.ballot_number),
     note:'议会历届成员页与现档当选姓名一致；不是完整参选登记册，不独立确认票数、党籍或当届现任身份。'});
   }
  }
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==taichungFile);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 // Official Changhua term list, with two explicitly documented name variants.
 // Verify elected names only; the original full candidate register is still missing.
 const changhuaReport='assets/history-local-1994-council.json#changhua-1994-winner-roster';
 const changhua=read('assets/history-local-1994-council.json').independent_source_checks?.find(x=>x.county==='彰化縣'&&x.status==='official_term_winner_roster_crosscheck');
 if(changhua){
  const county='彰化县',ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
  const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id)),p=changhua.verified;
  assert.equal(ds.length,8);assert.equal(cs.length,109);
  assert.equal(p.official_names.length,54);assert.equal(p.name_variant.official_roster,'張良烱');
  const expected=p.official_names.map(n=>norm(n==='張良烱'?p.name_variant.retained:n));
  assert.equal(new Set(expected).size,54);
  assert.deepEqual(cs.filter(c=>c.elected_official===true).map(c=>norm(c.candidate_name)).sort(),[...expected].sort());
  for(const v of [p.name_correction,p.name_variant]){
   const d=ds.find(d=>d.district_number===v.district),c=cs.find(c=>c.contest_id===d?.contest_id&&Number(c.ballot_number)===v.ballot);
   assert.ok(c);assert.equal(norm(c.candidate_name),norm(v.accepted||v.retained));assert.equal(c.votes,v.votes);assert.equal(c.elected_official,true);
  }
  const checks=expected.map(name=>{
   const matches=cs.filter(c=>norm(c.candidate_name)===name);assert.equal(matches.length,1);
   const c=matches[0],d=ds.find(d=>d.contest_id===c.contest_id);
   return {year:1994,office:'council',county,kind:'candidate_elected:'+c.candidate_name,
    electorate:d.electorate,expected:true,label:c.candidate_name+'：彰化县第13届议员任期名录',
    source:changhua.source_url,report:changhuaReport,contest_id:d.contest_id,ballotNumber:Number(c.ballot_number),
    note:'54名当选姓名匹配，两个姓名异文有后续官方选举公报佐证；未独立核实全部候选人得票、党籍或现任身份。'};
  });
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==changhuaReport);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 // Independently match exact names from official term lists; do not treat
 // unresolved spelling/identity differences as confirmed matches.
 const extraWinnerFile='sources/history-1994-miaoli-chiayi-winners-20261202.json';
 if(fs.existsSync(path.join(root,extraWinnerFile))){
  const src=read(extraWinnerFile),checks=[];
  for(const row of src.counties){
   const county=norm(row.county),ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
   const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id)),wins=cs.filter(c=>c.elected_official===true);
   assert.equal(ds.length,row.districts);assert.equal(cs.length,row.candidates);assert.equal(wins.length,row.seats);
   const official=row.members.map(norm);assert.equal(new Set(official).size,row.seats);
   const exact=official.filter(n=>!row.unresolved.some(u=>norm(u.official)===n));
   const retained=row.unresolved.map(u=>norm(u.local));
   assert.deepEqual(wins.map(c=>norm(c.candidate_name)).sort(),[...exact,...retained].sort());
   for(const u of row.unresolved){
    const d=ds.find(d=>d.district_number===u.district),c=cs.find(c=>c.contest_id===d?.contest_id&&Number(c.ballot_number)===u.ballot);
    assert.ok(c);assert.equal(norm(c.candidate_name),norm(u.local));assert.equal(c.votes,u.votes);assert.equal(c.elected_official,true);
   }
   for(const name of exact){
    const matches=cs.filter(c=>norm(c.candidate_name)===name);assert.equal(matches.length,1);
    const c=matches[0],d=ds.find(d=>d.contest_id===c.contest_id);assert.equal(c.elected_official,true);
    checks.push({year:1994,office:'council',county,kind:'candidate_elected:'+c.candidate_name,electorate:d.electorate,expected:true,label:c.candidate_name+'：第十三届议会任期名录姓名一致',source:row.sourceUrl,report:extraWinnerFile,contest_id:c.contest_id,ballotNumber:Number(c.ballot_number),note:'只核验当选姓名；非完整候选清册，不证明票数、推荐政党或现任。异文另存待核。'});
   }
  }
  assert.equal(checks.length,72);
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==extraWinnerFile);evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 // Source-limited Penghu checks and confirmation of blank Yilan party cells.
 const sourceLimitedFile='sources/history-1994-penghu-yilan-evidence-20261202.json';
 if(fs.existsSync(path.join(root,sourceLimitedFile))){
  const src=read(sourceLimitedFile),p=src.penghu,county=norm(p.county);
  const ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
  const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
  assert.deepEqual([...ds].sort((a,b)=>a.district_number-b.district_number).map(d=>d.seats),p.district_seats);
  assert.equal(cs.length,p.candidate_count);assert.equal(cs.filter(c=>c.elected_official===true).length,p.seats);
  const checks=[
   {year:1994,office:'council',county,kind:'council_candidates',expected:p.candidate_count,label:'县志：第十三届参选人数',source:p.source_url,report:sourceLimitedFile,note:p.limitation},
   {year:1994,office:'council',county,kind:'council_elected',expected:p.seats,label:'县志：第十三届应选席次与现档当选数',source:p.source_url,report:sourceLimitedFile,note:p.limitation}
  ];
  for(const row of p.elected_officeholders){
   const d=ds.find(d=>d.district_number===row.district);assert.ok(d);
   const matches=cs.filter(c=>norm(c.candidate_name)===norm(row.name));
   assert.equal(matches.length,1);const c=matches[0];assert.equal(c.contest_id,d.contest_id);assert.equal(c.elected_official,true);
   checks.push({year:1994,office:'council',county,kind:'candidate_elected:'+c.candidate_name,electorate:d.electorate,expected:true,label:c.candidate_name+'：县志记载第十三届'+row.role+'连任',source:p.source_url,report:sourceLimitedFile,contest_id:d.contest_id,ballotNumber:Number(c.ballot_number),note:'县志已用于现任核验；此项只核对当选身份，不是新增独立原始票表。'});
  }
  for(const [i,names] of p.secondary_winner_roster.districts.entries()){
   const d=ds.find(d=>d.district_number===i+1);assert.ok(d);
   assert.deepEqual(cs.filter(c=>c.contest_id===d.contest_id&&c.elected_official===true).map(c=>norm(c.candidate_name)).sort(),names.map(norm).sort());
  }
  const prior=evidence.entries.find(e=>e.year===1994&&e.office==='council'&&C.countyKey(norm(e.county),1994)===county);assert.ok(prior);
  prior.expectedContests=p.district_seats.length;prior.expectedCandidates=p.candidate_count;
  prior.aggregateCoverageEvidence=sourceLimitedFile; // leave rosterVerified/sourceConflict untouched
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==sourceLimitedFile);evidence.verifiedChecks.push(...checks);records+=checks.length;
  // The six original mixed-page blank fields have been adjudicated as no recommendation; preserve the literal blanks in the evidence.
  const y=src.yilan,a=read('sources/history-1994-township.json').counties.find(c=>c.county===y.county);assert.ok(a);assert.equal(a.results_url,y.source_url);
  const blanks=a.districts.flatMap(d=>d.candidates.filter(c=>d.party_recommendation_evidence?.[String(c[0])]?.interpretation==='official_mixed_page_blank_means_no_party_recommendation'&&c[2]==='無黨籍').map(c=>[d.town,c[0],c[1],c[4],c[5]]));
  assert.deepEqual(blanks,y.rows);
 }
 const result=C.analyze(snapshot,'council',norm,{evidence});
 if(fs.existsSync(path.join(root,sourceLimitedFile))){const checks=result.all.verificationChecks.filter(c=>c.report===sourceLimitedFile);assert.equal(checks.length,4);assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));}
 if(fs.existsSync(path.join(root,extraWinnerFile))){const checks=result.all.verificationChecks.filter(c=>c.report===extraWinnerFile);assert.equal(checks.length,72);assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));}

 for(const file of reports){
  const checks=result.all.verificationChecks.filter(c=>c.report===file);
  assert.equal(checks.length,read(file).totals.candidates);
  assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));
 }
 if(fs.existsSync(path.join(root,disputeFile))){
  const checks=result.all.verificationChecks.filter(c=>c.report===disputeFile);
  assert.equal(checks.length,2);assert.ok(checks.every(c=>c.passed));
 }
 if(fs.existsSync(path.join(root,chiayiFile))){
  const checks=result.all.verificationChecks.filter(c=>c.report===chiayiFile);
  assert.equal(checks.length,22);assert.ok(checks.every(c=>c.passed));
 }
 if(fs.existsSync(path.join(root,taichungFile))){
  const checks=result.all.verificationChecks.filter(c=>c.report===taichungFile);
  assert.equal(checks.length,102);assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));
 }
 if(changhua){
  const checks=result.all.verificationChecks.filter(c=>c.report===changhuaReport);
  assert.equal(checks.length,54);assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));
 }
 evidence.verificationUpdated='2026-12-02';
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(JSON.stringify({sourceTables:reports.length,independentlyMatchedCandidates:records}));
}
if(require.main===module)importChecks().catch(e=>{console.error(e);process.exitCode=1});
module.exports={importChecks};
