const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const get=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const proof=get('sources/history-expansion/research/1994-pingtung-township-yearbook/evidence.json');
const asset=get('assets/history-local-1994.json');
const rows=[
  [
    "屏東市",
    138840,
    103379,
    101718,
    1661,
    4,
    4,
    0
  ],
  [
    "潮州鎮",
    36289,
    27598,
    27112,
    486,
    3,
    2,
    1
  ],
  [
    "東港鎮",
    29798,
    25318,
    24733,
    585,
    2,
    2,
    0
  ],
  [
    "恆春鎮",
    21913,
    15686,
    15407,
    279,
    5,
    5,
    0
  ],
  [
    "萬丹鄉",
    33357,
    28902,
    28441,
    461,
    2,
    2,
    0
  ],
  [
    "長治鄉",
    19074,
    14706,
    14422,
    284,
    4,
    4,
    0
  ],
  [
    "麟洛鄉",
    7814,
    6509,
    6429,
    80,
    2,
    2,
    0
  ],
  [
    "九如鄉",
    14363,
    12353,
    12189,
    164,
    2,
    2,
    0
  ],
  [
    "里港鄉",
    18206,
    15376,
    15107,
    269,
    2,
    2,
    0
  ],
  [
    "鹽埔鄉",
    18636,
    16471,
    16177,
    294,
    3,
    3,
    0
  ],
  [
    "高樹鄉",
    22297,
    16838,
    16580,
    258,
    3,
    3,
    0
  ],
  [
    "萬巒鄉",
    17399,
    13264,
    13054,
    210,
    2,
    2,
    0
  ],
  [
    "內埔鄉",
    42432,
    31587,
    31052,
    535,
    4,
    4,
    0
  ],
  [
    "竹田鄉",
    13725,
    11363,
    11197,
    166,
    3,
    3,
    0
  ],
  [
    "新埤鄉",
    8975,
    6844,
    6764,
    80,
    2,
    2,
    0
  ],
  [
    "枋寮鄉",
    21058,
    16216,
    15973,
    243,
    2,
    2,
    0
  ],
  [
    "新園鄉",
    26692,
    23064,
    22693,
    371,
    2,
    2,
    0
  ],
  [
    "崁頂鄉",
    9331,
    7882,
    7741,
    141,
    2,
    2,
    0
  ],
  [
    "林邊鄉",
    15879,
    13491,
    13269,
    222,
    2,
    2,
    0
  ],
  [
    "南州鄉",
    9601,
    8066,
    7975,
    91,
    3,
    3,
    0
  ],
  [
    "佳冬鄉",
    17167,
    13675,
    13494,
    181,
    3,
    3,
    0
  ],
  [
    "琉球鄉",
    8649,
    6823,
    6684,
    139,
    2,
    2,
    0
  ],
  [
    "車城鄉",
    8560,
    6023,
    5908,
    115,
    6,
    6,
    0
  ],
  [
    "滿州鄉",
    6719,
    5372,
    5260,
    112,
    2,
    2,
    0
  ],
  [
    "枋山鄉",
    5031,
    3980,
    3907,
    73,
    2,
    2,
    0
  ],
  [
    "三地門鄉",
    4658,
    3737,
    3661,
    76,
    2,
    2,
    0
  ],
  [
    "霧臺鄉",
    2196,
    1779,
    1632,
    147,
    1,
    1,
    0
  ],
  [
    "瑪家鄉",
    4098,
    3153,
    2819,
    334,
    1,
    1,
    0
  ],
  [
    "泰武鄉",
    3061,
    2479,
    2398,
    81,
    5,
    4,
    1
  ],
  [
    "來義鄉",
    5054,
    4116,
    4013,
    103,
    2,
    2,
    0
  ],
  [
    "春日鄉",
    3390,
    2563,
    2361,
    202,
    1,
    1,
    0
  ],
  [
    "獅子鄉",
    3543,
    2112,
    2066,
    46,
    1,
    1,
    0
  ],
  [
    "牡丹鄉",
    3708,
    2727,
    2664,
    63,
    2,
    2,
    0
  ]
];
const derived=[['霧臺鄉','柯啟川',1632],['瑪家鄉','馮寶成',2819],['春日鄉','李清標',2361],['獅子鄉','簡東明',2066]];
const records=asset.partialTownshipReturns.filter(r=>r.county==='屏東縣'&&r.election_date==='1994-01-29');
const profile=records.find(r=>r.evidence_report==='sources/history-expansion/research/1994-pingtung-township-yearbook/evidence.json');
test('original yearbook page bytes and fixed identity',()=>{
 assert.deepEqual(proof.sources.map(s=>s.sha256),['2822b4bdd09a92a1527ef1ca9d25862c03e8e479ceb60dce528d90f6c01c5a81','151f734c2b7f24a91ea87a30319f61114a21361c49b0747b9978bbb5e9c742fc']);
 for(const s of proof.sources) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,s.path))).digest('hex'),s.sha256);
 assert.equal(proof.electionDate,'1994-01-29');assert.equal(profile.source_sha256,proof.sources[1].sha256);assert.equal(profile.electorate_source_sha256,proof.sources[0].sha256);
});
test('33 original township profiles, all 132 fields reconcile; preserve county printed conflict',()=>{
 assert.deepEqual(profile.profiles.map(p=>[p.town,p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,p.candidate_count,p.male_candidates,p.female_candidates]),rows);
 assert.deepEqual(proof.profiles,profile.profiles);assert.equal(new Set(rows.map(r=>r[0])).size,33);
 for(const r of rows){assert.equal(r[2],r[3]+r[4]);assert.equal(r[5],r[6]+r[7]);assert.ok(r[1]>=r[2]);}
 const sum=rows.reduce((a,r)=>a.map((v,i)=>v+r[i+1]),[0,0,0,0,0,0,0]);assert.deepEqual(sum,[601513,473452,464900,8552,84,82,2]);assert.deepEqual(profile.profile_totals,sum.slice(0,4));assert.equal(proof.originalCountyPrinted.valid_votes,461900);assert.equal(sum[2]-proof.originalCountyPrinted.valid_votes,3000);assert.equal(proof.addedStats,132);
});
test('four sole candidate derived votes only, no invented ballot numbers, nominations, or other candidates',()=>{
 const winners=records.flatMap(r=>r.winners||[]);assert.equal(winners.length,33);assert.equal(new Set(winners.map(w=>w.town)).size,33);
 assert.deepEqual(winners.filter(w=>w.votes!==null).map(w=>[w.town,w.name,w.votes]).sort(),derived.slice().sort());
 for(const [town,name,votes] of derived){const w=winners.find(w=>w.town===town);const p=profile.profiles.find(p=>p.town===town);assert.equal(w.name,name);assert.equal(w.votes,votes);assert.equal(p.candidate_count,1);assert.equal(p.valid_votes,votes);assert.equal(p.winner_name,name);assert.equal(w.votes_method,'derivedSingleCandidate');assert.equal(w.ballot_number,null);assert.equal(w.party_recommendation,null);assert.equal(w.votes_source_sha256,proof.sources[1].sha256);assert.ok(proof.derivedSingleCandidates.find(x=>x.town===town).independent_identity_source);}
 assert.equal(asset.contests.filter(c=>c.county_name==='屏东县'&&c.election_id==='1994-township').length,0);assert.equal(proof.relatedStableCandidateTasks.length,4);
});


test('source-mirror and evidence queue retain all incomplete scopes, source-derived indices and known fields',()=>{
 const archive=get('sources/history-1994-township.json'),queue=get('reports/1994-township-backfill-queue.json');
 assert.deepEqual(archive.partial_counties,asset.partialTownshipReturns);
 assert.equal(queue.with_candidate_returns,105);
 assert.equal(queue.missing_complete_candidate_returns,214);
 assert.equal(queue.tasks.length,214);
 const scoped=queue.tasks.filter(t=>t.county==='屏東縣');assert.equal(scoped.length,33);
 const knownVotes=[];
 for(const t of scoped){
  assert.equal(t.status,'missing_complete_candidate_returns');
  assert.equal(t.required.includes('complete_candidate_roster'),true);
  const selected=t.partial_archive_indices.map(i=>archive.partial_counties[i]);
  assert.equal(selected.length,2);
  const profiles=selected.flatMap(x=>x.profiles||[]).filter(p=>p.town===t.town);
  const winners=selected.flatMap(x=>x.winners||[]).filter(w=>w.town===t.town);
  assert.equal(profiles.length,1);assert.equal(winners.length,1);
  assert.equal(profiles[0].valid_votes+profiles[0].invalid_votes,profiles[0].ballots_cast);
  assert.ok(['winner_record','profile_record','complete_turnout_profile','candidate_count'].every(k=>t.known.includes(k)));
  if(t.known.includes('winner_vote_record')){assert.equal(winners[0].votes_method,'derivedSingleCandidate');assert.equal(winners[0].votes,profiles[0].valid_votes);knownVotes.push(t.town);}
  else assert.equal(winners[0].votes,null);
 }
 assert.deepEqual(knownVotes.sort(),derived.map(x=>x[0]).sort());
 const counts={};for(const t of queue.tasks)for(const f of t.known)counts[f]=(counts[f]||0)+1;
 assert.deepEqual(queue.evidence_coverage,counts);
 assert.equal(counts.profile_record,190);assert.equal(counts.complete_turnout_profile,190);assert.equal(counts.candidate_count,190);assert.equal(counts.winner_vote_record,30);
 assert.equal(queue.pingtung_yearbook_partial_review.complete_candidate_returns_added,0);
});


test('1995 reference-year later edition explicitly corrects original 3,000 county valid-vote misprint and preserves all township values',()=>{
 const e=proof.laterEdition;assert.equal(e.catalogUrl,'https://stat.ncl.edu.tw/detail.jsp?d=T1301347');
 assert.deepEqual(e.sources.map(s=>s.sha256),["22b73682f55825381b43bdf459e0d156992b5f6a749693cea7e96c297eaf9fb5","8cf4e911aa3b794ac64819199915788ed263a074c08d3a11abe1d576f011925d"]);
 for(const s of e.sources)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,s.path))).digest('hex'),s.sha256);
 assert.equal(proof.originalCountyPrinted.valid_votes,461900);assert.equal(e.countyPrinted.valid_votes,464900);
 assert.deepEqual([e.countyPrinted.registered_voters,e.countyPrinted.ballots_cast,e.countyPrinted.valid_votes,e.countyPrinted.invalid_votes],profile.profile_totals);
 assert.equal(e.countyPrinted.ballots_cast,e.countyPrinted.valid_votes+e.countyPrinted.invalid_votes);
 assert.equal(profile.later_county_profile.original_valid_votes_as_printed,461900);assert.equal(profile.later_county_profile.valid_votes,464900);
 assert.equal(profile.later_county_profile.source_sha256,e.sources[1].sha256);
 assert.equal(proof.countyValidVotesConflictResolution,'corrected_by_later_official_print');assert.equal(e.all33CoreStatsAndCandidateCountSame,true);
 const q=get('reports/1994-township-backfill-queue.json');assert.equal(q.pingtung_yearbook_partial_review.corrected_county_valid_votes,464900);assert.equal(q.missing_complete_candidate_returns,214);
 assert.ok(!records.some(r=>r.summary_scope==='county')); // no duplicate formal aggregate scope added
});
