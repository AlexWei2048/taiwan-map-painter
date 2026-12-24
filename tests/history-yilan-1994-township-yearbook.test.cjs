const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const proof=load('sources/history-expansion/research/1994-yilan-township-yearbook/evidence.json');
const archive=load('assets/history-local-1994.json');
const expected=[
  [
    "1994-township:宜兰县:regional:宜兰市",
    57101,
    41196,
    40382,
    814,
    4,
    [
      [
        "林建榮",
        21128,
        true
      ],
      [
        "郭時南",
        19254,
        false
      ]
    ],
    {
      "registered_voters": "0863e82e364fffd81488923e",
      "invalid_votes": "2ddd7e4adee75bdddcad3558",
      "ballots_cast": "f4928f7f630717b6515b53b9"
    }
  ],
  [
    "1994-township:宜兰县:regional:罗东镇",
    41426,
    27905,
    27289,
    616,
    0,
    [
      [
        "游榮華",
        14071,
        true
      ],
      [
        "陳國賢",
        13218,
        false
      ]
    ],
    {}
  ],
  [
    "1994-township:宜兰县:regional:苏澳镇",
    33459,
    24511,
    23900,
    611,
    1,
    [
      [
        "李德發",
        8563,
        false
      ],
      [
        "林棋山",
        15337,
        true
      ]
    ],
    {
      "registered_voters": "4f6d271ca48901085a7525a9",
      "ballots_cast": "637b1b03d4197b45bfa578fe",
      "invalid_votes": "a94c93ff70562d5521b9b1fc"
    }
  ],
  [
    "1994-township:宜兰县:regional:头城镇",
    22798,
    18255,
    18069,
    186,
    0,
    [
      [
        "陳忠茂",
        8339,
        true
      ],
      [
        "賴義村",
        6591,
        false
      ],
      [
        "林正泰",
        3139,
        false
      ]
    ],
    {
      "invalid_votes": "5082f3af6df776350e5778cd",
      "registered_voters": "c4f60f46bfe67f1b1b9b3548",
      "ballots_cast": "e82f7d4c87460b3831843065"
    }
  ],
  [
    "1994-township:宜兰县:regional:礁溪乡",
    25184,
    19931,
    19673,
    258,
    4,
    [
      [
        "吳正連",
        10560,
        true
      ],
      [
        "黃太平",
        9113,
        false
      ]
    ],
    {}
  ],
  [
    "1994-township:宜兰县:regional:壮围乡",
    16860,
    13696,
    12861,
    835,
    10,
    [
      [
        "張樟琳",
        12861,
        true
      ]
    ],
    {
      "registered_voters": "4947af261bf613e43365ff7e",
      "ballots_cast": "533b62f443690d495b748f57",
      "invalid_votes": "a0bb79558e835eae64fb91a7"
    }
  ],
  [
    "1994-township:宜兰县:regional:员山乡",
    21760,
    15525,
    15250,
    275,
    2,
    [
      [
        "黃松壽",
        7143,
        false
      ],
      [
        "廖明灶",
        8107,
        true
      ]
    ],
    {
      "ballots_cast": "3feac0a0215e2b082acd3459",
      "registered_voters": "63bb3dcc4b4f827c9a2aaf84",
      "invalid_votes": "a370d4f2338c4729fd29e0d1"
    }
  ],
  [
    "1994-township:宜兰县:regional:冬山乡",
    33534,
    22144,
    19784,
    2360,
    3,
    [
      [
        "林定國",
        19784,
        true
      ]
    ],
    {
      "registered_voters": "4133d13e8d18cb5b9eb9b477",
      "ballots_cast": "80aec9d43accd7d848d93b0b",
      "invalid_votes": "d6575552dde84e3d55019428"
    }
  ],
  [
    "1994-township:宜兰县:regional:五结乡",
    25054,
    17525,
    17237,
    288,
    2,
    [
      [
        "林慶郎",
        7122,
        false
      ],
      [
        "沈德茂",
        10115,
        true
      ]
    ],
    {
      "invalid_votes": "8589c6ce65f80099fb2cfc36",
      "ballots_cast": "94011b38cad9e76dcb039a82",
      "registered_voters": "9d86b2f1ee35407266e7f9fb"
    }
  ],
  [
    "1994-township:宜兰县:regional:三星乡",
    16624,
    11499,
    11199,
    300,
    2,
    [
      [
        "林永爍",
        5963,
        true
      ],
      [
        "魏榮勝",
        5236,
        false
      ]
    ],
    {
      "registered_voters": "56d01570b562a10d6cac344f",
      "ballots_cast": "ef07c436563a4688557e716a",
      "invalid_votes": "f828667a39aa1680cc2c9f75"
    }
  ],
  [
    "1994-township:宜兰县:regional:大同乡",
    3519,
    2624,
    2577,
    47,
    0,
    [
      [
        "李文達",
        1084,
        false
      ],
      [
        "陳政聰",
        1493,
        true
      ]
    ],
    {
      "invalid_votes": "ac0f232b60b286b6fcf62992",
      "registered_voters": "ba5ea448629dc1a2c374fbc2",
      "ballots_cast": "c3ed78280f92c54f33c11182"
    }
  ],
  [
    "1994-township:宜兰县:regional:南澳乡",
    3631,
    2767,
    2726,
    41,
    0,
    [
      [
        "李聰明",
        457,
        false
      ],
      [
        "游成義",
        303,
        false
      ],
      [
        "平朝福",
        912,
        false
      ],
      [
        "白天斌",
        1054,
        true
      ]
    ],
    {
      "registered_voters": "8939dedc6476dd5795267ce7",
      "ballots_cast": "ee77043ed68d460afe92afb2",
      "invalid_votes": "f96c30746ea244288dc10868"
    }
  ]
];
test('four archived original PDFs replay SHA256 in both editions',()=>{
 const sources=[...proof.source.pages,...proof.crosscheck_source.pages];
 assert.deepEqual(sources.map(x=>[x.page,x.sha256]),[[136,'e620812c7935b36ed8f0b305c21685ac6fba332e172597f5c17cb53f3cae6de1'],[137,'34d462e06f128eb5d486cd9b02bcb31f29574e000f9e4efdb44410739e535a74'],[124,'485f39c9de1d397eabe129966c7707d9a64887e1c9d829b05710f72afbefaa91'],[125,'724fd0839947a6b635871c633344e8c129627b43f440d4ed0a639ec5a4d2a4c5']]);
 for(const p of sources)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p.file))).digest('hex'),p.sha256);
});
test('all 12 Yilan township original fields and 25 actual candidates reconcile county control',()=>{
 const totals=[0,0,0,0,0,0];assert.equal(expected.length,12);assert.equal(proof.records.length,12);
 for(const [id,registered,ballots,valid,invalid,issued,votes] of expected){
  const c=archive.contests.find(x=>x.contest_id===id);
  assert.ok(c,id);assert.equal(c.election_date,'1994-01-29');
  assert.deepEqual([c.registered_voters,c.ballots_cast,c.valid_votes,c.invalid_votes],[registered,ballots,valid,invalid],id);
  assert.equal(ballots,valid+invalid);assert.ok(ballots<=registered);
  const rows=archive.candidacies.filter(x=>x.contest_id===id);
  assert.deepEqual(rows.map(x=>[x.candidate_name_official,x.votes,x.elected_official]),votes);
  assert.equal(rows.reduce((s,x)=>s+x.votes,0),valid);
  assert.ok(rows.every(x=>x.gender==='男'));
  assert.equal(rows.filter(x=>x.elected_official).length,1);
  const p=proof.records.find(x=>x.contest_id===id);
  assert.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,p.issued_not_cast],[registered,ballots,valid,invalid,issued]);
  assert.deepEqual([p.crosscheck_ballots_cast,p.crosscheck_valid_votes,p.crosscheck_invalid_votes],[ballots,valid,invalid]);
  [registered,ballots,valid,invalid,issued,votes.length].forEach((v,i)=>totals[i]+=v);
 }
 assert.deepEqual(totals,[300950,217578,210947,6631,28,25]);
 assert.deepEqual(totals,Object.values(proof.county_totals_printed).slice(0,6));
});
test('exact 30 old-null stable tasks filled, earlier complete Luodong/Jiaoxi fields unchanged',()=>{
 assert.equal(proof.adopted_task_ids.length,30);assert.equal(new Set(proof.adopted_task_ids).size,30);
 for(const [id,,,,,,,tasks] of expected){
  const c=archive.contests.find(x=>x.contest_id===id);
  if(id.endsWith('罗东镇')||id.endsWith('礁溪乡')){assert.deepEqual(tasks,{});continue;}
  for(const field of ['registered_voters','ballots_cast','invalid_votes']){
   const evidence=c[field+'_evidence'];assert.equal(evidence.task_id,tasks[field]);
   assert.ok(proof.adopted_task_ids.includes(tasks[field]));assert.equal(evidence.value,c[field]);
   assert.equal(evidence.source_sha256,proof.source.pages[field==='registered_voters'?0:1].sha256);
   assert.equal(evidence.secondary_source_sha256,proof.crosscheck_source.pages[field==='registered_voters'?0:1].sha256);
  }
 }
 const p=proof.records.find(x=>x.geography==='頭城鎮');
 assert.equal(p.valid_votes_as_printed,18669);
 assert.equal(p.valid_votes,18069);assert.equal(p.crosscheck_valid_votes,18069);
 assert.equal(p.valid_votes_adjudication.corrected_later_print,18069);
 assert.equal(p.valid_votes_adjudication.later_source_sha256,proof.crosscheck_source.pages[1].sha256);
 assert.equal(p.valid_votes,18255-186);assert.equal(p.valid_votes,8339+6591+3139);
});
test('runtime and loaders share versioned cache chain',()=>{
 for(const p of ['history-local.js','history-loader.js','index.html','map-v60.html'])assert.match(fs.readFileSync(path.join(root,p),'utf8'),/penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1/,p);
});
