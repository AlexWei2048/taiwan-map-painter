const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const audit=require('../sources/history-1994-party-audit.json'),archive=require('../assets/history-local-1994-council.json');
test('1994 party corrections preserve candidate names, votes and recorded evidence; unresolved records are explicit',()=>{
 const rows=archive.districts.flatMap(d=>d.candidates.map(c=>({county:d.county,district:d.number,electorate:d.electorate,number:c[0],name:c[1],votes:c[2],party:c[3],elected:c[5]})));
 for(const e of audit.updated){const r=rows.find(r=>r.county===e.county&&r.district===e.district&&r.number===e.number);assert.equal(r.name,e.name);assert.equal(r.votes,e.votes);assert.equal(r.party,e.party);assert.match(e.source,/^https:/)}
 const identity=({county,district,electorate,number,name,votes,elected})=>({county,district,electorate,number,name,votes,elected});
 assert.deepEqual(rows.filter(r=>!r.party).map(identity),audit.unresolved.map(identity));
 const resolved=audit.updated.find(r=>r.name==='陳鳳儀'&&r.county==='連江縣');assert.equal(resolved.party,'中國國民黨');assert.equal(resolved.previous_unresolved.supplemental_evidence.length,2);assert.ok(resolved.previous_unresolved.supplemental_evidence.every(e=>e.source.startsWith('https://')&&e.locator&&e.finding));
 for(const d of archive.districts){assert.equal(d.candidates.reduce((n,c)=>n+c[2],0),d.valid_votes);assert.equal(d.candidates.filter(c=>c[5]).length,d.seats)}
});
test('Inventory missing party values across all historical snapshot files',()=>{
 const dir=path.join(__dirname,'../assets'),unknown=p=>!String(p??'').trim()||/资料缺失|資料缺失|不詳|不详|未知/.test(String(p));
 const summary=[];
 for(const file of fs.readdirSync(dir).filter(f=>/^history-(?:2022|local-\d{4}|president-\d{4}|legislative-\d{4})\.json$/.test(f))){
  const s=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8')),missing=(s.candidacies||[]).filter(c=>unknown(c.party_name)),rows=(s.rows||[]).filter(r=>unknown(r.party));
  if(missing.length||rows.length)summary.push({file,candidates:missing.map(c=>[c.contest_id,c.candidate_name,c.ballot_number,c.party_name]),rowCount:rows.length});
 }
 console.log('PARTY_COVERAGE_AUDIT '+JSON.stringify(summary));assert.ok(Array.isArray(summary));
});
test('Kinmen partial results preserve reported non-winner facts separately from complete vote and seat counts',()=>{
 const kinmen=archive.partial_returns[0];
 const nonWinners=kinmen.other_candidates;
 assert.equal(nonWinners.length,19);
 assert.equal(new Set(nonWinners.map(c=>c.name)).size,19);
 const jinhu=nonWinners.filter(c=>c.source_url===kinmen.other_candidate_sources.jinhu_1994_roster);
 assert.deepEqual(jinhu.map(c=>c.name),['陳森照','陳汶河','蔡顯清','李和平','蔡水游','莊其副','陳應龍','呂炳丁','翁伸金','陳河彬']);
 assert.ok(jinhu.every(c=>c.district_number===2&&c.source_locator&&!Object.hasOwn(c,'votes')&&!Object.hasOwn(c,'ballot_number')&&!Object.hasOwn(c,'membership')));
 assert.equal(jinhu.length+kinmen.districts.find(d=>d.number===2).winners.length,14);
 assert.ok(nonWinners.every(c=>kinmen.districts.every(d=>!d.winners.some(w=>w[0]===c.name))));
 const chen=nonWinners.find(c=>c.name==='陳滄江'),huang=nonWinners.find(c=>c.name==='黃積軍');
 assert.deepEqual([chen.name,chen.district_number,chen.votes,chen.membership],['陳滄江',4,371,'中國國民黨']);
 assert.deepEqual([huang.name,huang.district_number,huang.votes],['黃積軍',1,93]);
 for(const c of [chen,huang]){assert.equal(c.gender,'男');assert.equal(c.elected,false);assert.match(c.gender_source_url,/^https:/);assert.match(c.elected_source_url,/^https:/);assert.ok(c.gender_source_locator);assert.ok(c.elected_source_note);}
 assert.equal(nonWinners.filter(c=>Number.isFinite(c.votes)).length,2);
 assert.equal(nonWinners.find(c=>c.name==='李增城').ballot_number,1);
 assert.match(kinmen.other_candidate_sources.reported_returns,/^https:/);
});
test('Local council biographies resolve two Lienchiang gender fields retain verified gender and separately verified party coverage',()=>{
 for(const [district,ballot,name] of [[2,3,'陳兆鎮'],[3,2,'劉美官']]){
  const contest=archive.districts.find(d=>d.county==='連江縣'&&d.number===district);
  const candidate=contest.candidates.find(c=>c[0]===ballot);
  assert.deepEqual([candidate[1],candidate[3],candidate[4]],[name,'中國國民黨','男']);
  assert.match(contest.gender_sources[ballot].source_url,/^https:\/\/www\.mtcc\.gov\.tw\//);
 }
});
 test('Kinmen 1994 winner votes and membership match the separately documented partial return',()=>{const k=archive.partial_returns[0];assert.deepEqual(k,require('../sources/history-1994-kinmen-partial.json'));const winners=k.districts.flatMap(d=>d.winners);assert.equal(winners.length,16);assert.ok(winners.every(w=>Number.isInteger(w[2])&&w[2]>0&&w[3]==='中國國民黨'));assert.equal(winners.reduce((n,w)=>n+w[2],0),9991);assert.equal(k.valid_votes,null);assert.match(k.winner_detail_source_url,/^https:/);});

 test('Gender backfill needs two unique, consistent same-district matches and never fills party',()=>{const Local=require('../history-local.js');const a={districts:[{county:'臺南市',number:1,electorate:'regional',candidates:[[1,'測試甲',100,'',null,true],[2,'測試乙',50,'',null,false]]}]};const ref=(year,g)=>({year,elections:[{office:'council',election_id:'e'}],contests:[{election_id:'e',contest_id:'d',county_name:'台南市',district_number:1,electorate:'regional'}],candidacies:[{contest_id:'d',candidacy_id:'a'+year,candidate_name:'測試甲',gender:g}]});const result=Local.enrichLegacyGender(a,[ref(1998,'女'),ref(2002,'女')]);assert.equal(result.districts[0].candidates[0][4],'女');assert.equal(result.districts[0].candidates[0][3],'');assert.equal(result.districts[0].candidates[1][4],null);assert.equal(a.districts[0].candidates[0][4],null);assert.equal(Local.enrichLegacyGender(a,[ref(1998,'女'),ref(2002,'男')]).districts[0].candidates[0][4],null);});
 test('Report gender recovery from historical official snapshots',()=>{const Local=require('../history-local.js');const result=Local.enrichLegacyGender(archive,[require('../assets/history-local-1998.json'),require('../assets/history-local-2002.json')]);const recovered=result.districts.reduce((n,d)=>n+Object.keys(d.gender_sources||{}).length,0);console.log('1994_GENDER_RECOVERED '+recovered);assert.equal(result.districts.length,archive.districts.length);for(let i=0;i<archive.districts.length;i++){const original=archive.districts[i],updated=result.districts[i];assert.deepEqual(updated.candidates.map(c=>[c[0],c[1],c[2],c[3],c[5]]),original.candidates.map(c=>[c[0],c[1],c[2],c[3],c[5]]));}});

test('Additional 1994 archival evidence fills only verified fields',()=>{const k=archive.partial_returns[0],w=k.other_candidates.find(c=>c.name==='翁明志');assert.equal(w.district_number,1);assert.equal(w.votes,undefined);assert.match(k.other_candidate_sources.weng_district,/^https:/);assert.equal(k.candidate_count-k.elected_count-k.other_candidates.length,27);const d=archive.districts.find(d=>d.county==='連江縣'&&d.number===2);assert.deepEqual(d.candidates.find(c=>c[0]===1),[1,'陳鵬舉',108,'中國國民黨','男',false]);assert.match(d.gender_sources[1].source_url,/^https:/);});

test('Additional Kinmen partial candidate has provenance and no invented vote count',()=>{const k=archive.partial_returns[0],r=k.other_candidates.find(c=>c.name==='石兆瑉');assert.ok(r);assert.equal(r.elected,false);assert.equal(r.votes,null);assert.equal(r.ballot_number,null);assert.match(r.source_url,/^https:/);});

test('1994 Changhua roster correction preserves original vote records and documents name variant',()=>{
 const ds=archive.districts.filter(d=>d.county==='彰化縣');
 const proof=archive.independent_source_checks.find(x=>x.county==='彰化縣'&&x.status==='official_term_winner_roster_crosscheck');
 assert.ok(proof);assert.equal(proof.verified.official_names.length,54);
 const a=ds.find(d=>d.number===3),b=ds.find(d=>d.number===4);
 assert.deepEqual(a.candidates.find(c=>c[0]===3),[3,'曾煥彰',8848,'中國國民黨','男',true]);
 assert.equal(a.name_sources['3'].previous_name,'曾煥章');
 assert.deepEqual(b.candidates.find(c=>c[0]===10),[10,'張良烟',7691,'中國國民黨','男',true]);
 assert.equal(b.name_sources['10'].roster_variant,'張良烱');
 const names=ds.flatMap(d=>d.candidates.filter(c=>c[5]===true).map(c=>c[1])).sort();
 assert.deepEqual(names,proof.verified.official_names.map(n=>n==='張良烱'?'張良烟':n).sort());
 assert.equal(ds.reduce((n,d)=>n+d.candidates.length,0),109);
 for(const d of ds){assert.equal(d.candidates.reduce((n,c)=>n+c[2],0),d.valid_votes);assert.equal(d.candidates.filter(c=>c[5]).length,d.seats);}
});
