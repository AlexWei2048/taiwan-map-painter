const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const load=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const proof=load('sources/history-expansion/research/1994-hsinchu-county-township-yearbook/evidence.json');
const archive=load('assets/history-local-1994.json');
const expected=[
  [
    "1994-township:新竹县:regional:竹北市",
    43461,
    33192,
    30281,
    2911,
    5,
    [
      [
        "陳煙標",
        30281,
        true
      ]
    ],
    {
      "invalid_votes": "34aed04940c67b6500f85f10",
      "ballots_cast": "7fb936e154fa5d26c4bc98f7",
      "registered_voters": "99ed61596c052f39173de9ec"
    }
  ],
  [
    "1994-township:新竹县:regional:竹东镇",
    50643,
    36694,
    32726,
    3968,
    21,
    [
      [
        "羅善光",
        32726,
        true
      ]
    ],
    {
      "ballots_cast": "0a0fa7e765aaf8d2122715a6",
      "registered_voters": "5988f947fc161a1c36ad4976",
      "invalid_votes": "77751d448d3f828ea7d1ea50"
    }
  ],
  [
    "1994-township:新竹县:regional:新埔镇",
    23786,
    18583,
    16407,
    2176,
    2,
    [
      [
        "蔡文正",
        16407,
        true
      ]
    ],
    {
      "registered_voters": "5d3122dbc5337e85061472f9",
      "invalid_votes": "6713072ec6ac933f78146b48",
      "ballots_cast": "eda8d14f62fd1864cf4a4cb8"
    }
  ],
  [
    "1994-township:新竹县:regional:关西镇",
    22285,
    18263,
    17924,
    339,
    0,
    [
      [
        "李勝隆",
        6608,
        false
      ],
      [
        "黃國憲",
        11316,
        true
      ]
    ],
    {
      "ballots_cast": "1a19e371ce20c18d1ede6df2",
      "registered_voters": "366164b13a503579a73606e5",
      "invalid_votes": "b49392646e8e3ab9f7bb1845"
    }
  ],
  [
    "1994-township:新竹县:regional:湖口乡",
    35973,
    30290,
    29592,
    698,
    2,
    [
      [
        "范錦標",
        15702,
        true
      ],
      [
        "黃德共",
        13890,
        false
      ]
    ],
    {
      "invalid_votes": "0ea4bfb367cedddb2c9967f5",
      "ballots_cast": "3199c7208b3ba129f059798f",
      "registered_voters": "3f70ce88654fadda78e116e2"
    }
  ],
  [
    "1994-township:新竹县:regional:新丰乡",
    24073,
    20284,
    19884,
    400,
    1,
    [
      [
        "李錦復",
        8767,
        true
      ],
      [
        "盧朝杭",
        4578,
        false
      ],
      [
        "徐進財",
        6539,
        false
      ]
    ],
    {
      "ballots_cast": "63f8faf52b27a0481cb3010c",
      "registered_voters": "d80af0677a1cab1b5b0d8116",
      "invalid_votes": "f7a04fe961598388a85db1a6"
    }
  ],
  [
    "1994-township:新竹县:regional:芎林乡",
    12109,
    9968,
    9764,
    204,
    0,
    [
      [
        "鄭安治",
        5131,
        true
      ],
      [
        "陳達村",
        4633,
        false
      ]
    ],
    {
      "invalid_votes": "44df13f34d852eb01c531b6d",
      "registered_voters": "8993edc0de30eae663d90fd9",
      "ballots_cast": "eeb38652b2d6a17670fa6e4b"
    }
  ],
  [
    "1994-township:新竹县:regional:横山乡",
    10997,
    8687,
    7904,
    783,
    1,
    [
      [
        "古榮耀",
        7904,
        true
      ]
    ],
    {
      "invalid_votes": "571b92145be3f7b957cd3dc9",
      "ballots_cast": "6cdf61d3bc9ba9ab944dde33",
      "registered_voters": "a8fd581b688f4d1134d64280"
    }
  ],
  [
    "1994-township:新竹县:regional:北埔乡",
    7729,
    6675,
    6523,
    152,
    0,
    [
      [
        "溫振瑩",
        2803,
        false
      ],
      [
        "陳正順",
        3720,
        true
      ]
    ],
    {
      "registered_voters": "66d588a895e6e2faf355a907",
      "invalid_votes": "93efffb2990b6d3f0bcfe759",
      "ballots_cast": "eb294eb912c1e283fc1f575c"
    }
  ],
  [
    "1994-township:新竹县:regional:宝山乡",
    7353,
    6281,
    6164,
    117,
    0,
    [
      [
        "李文榜",
        3134,
        true
      ],
      [
        "呂豐孝",
        3030,
        false
      ]
    ],
    {
      "registered_voters": "00df9be4d96fe766810c7d10",
      "ballots_cast": "ab6f49d5aaf00e1b4f461dc6",
      "invalid_votes": "dafedf908cbeaf5f5978af23"
    }
  ],
  [
    "1994-township:新竹县:regional:峨眉乡",
    5079,
    3842,
    3706,
    136,
    0,
    [
      [
        "溫宏隆",
        2166,
        true
      ],
      [
        "莊秀堂",
        1540,
        false
      ]
    ],
    {
      "invalid_votes": "252302446a2c1d0a907fe072",
      "registered_voters": "97fc8cf0b43dc51512cdb440",
      "ballots_cast": "f5d7ec4aa6fdb3b1945755df"
    }
  ],
  [
    "1994-township:新竹县:regional:尖石乡",
    5093,
    3959,
    3887,
    72,
    1,
    [
      [
        "田錦福",
        238,
        false
      ],
      [
        "陳添水",
        299,
        false
      ],
      [
        "黃照發",
        732,
        false
      ],
      [
        "葉家春",
        817,
        false
      ],
      [
        "邱德臣",
        727,
        false
      ],
      [
        "江瑞乾",
        1074,
        true
      ]
    ],
    {
      "registered_voters": "25d510be9c19a4fffbdd9acc",
      "ballots_cast": "5f7b38b339cc374b7f54c8bd",
      "invalid_votes": "88ed468f051abd182634c646"
    }
  ],
  [
    "1994-township:新竹县:regional:五峰乡",
    3222,
    2745,
    2692,
    53,
    0,
    [
      [
        "秋振昌",
        1282,
        false
      ],
      [
        "楊世傑",
        1410,
        true
      ]
    ],
    {
      "invalid_votes": "046a9ae5c0f6f942236d2336",
      "ballots_cast": "cea7fc42a7a4f7b1b3dd8d85",
      "registered_voters": "f444f6e64d0fa1e7f0369986"
    }
  ]
];
test('two archived original yearbook PDFs replay SHA256',()=>{
 assert.deepEqual(proof.source.pages.map(x=>[x.page,x.sha256]),[[116,'fe9c94d346507505054429e21be37ea67c89404cbbd83a97c4429a1d509bfa30'],[117,'e089d00e89112f34f5f8e3735dcaec5c6c5599ca98962e3e3d4dfd2b1dc7fc43']]);
 for(const p of proof.source.pages)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p.file))).digest('hex'),p.sha256);
});
test('all 13 Hsinchu township original fields and 27 actual candidates reconcile',()=>{
 const totals=[0,0,0,0,0,0];
 assert.equal(expected.length,13);assert.equal(proof.records.length,13);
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
  [registered,ballots,valid,invalid,issued,votes.length].forEach((v,i)=>totals[i]+=v);
 }
 assert.deepEqual(totals,[251803,199463,187454,12009,33,27]);
});
test('exact 39 old-null stable task keys filled, with independent original-page provenance',()=>{
 assert.equal(proof.adopted_task_ids.length,39);assert.equal(new Set(proof.adopted_task_ids).size,39);
 for(const [id,,,,,,,tasks] of expected){
  const c=archive.contests.find(x=>x.contest_id===id);
  for(const field of ['registered_voters','ballots_cast','invalid_votes']){
   const evidence=c[field+'_evidence'];assert.equal(evidence.task_id,tasks[field]);
   assert.ok(proof.adopted_task_ids.includes(tasks[field]));
   assert.equal(evidence.value,c[field]);
   assert.equal(evidence.source_sha256,proof.source.pages[field==='registered_voters'?0:1].sha256);
  }
 }
 const horizontal=proof.records.find(x=>x.geography==='橫山鄉');
 assert.equal(horizontal.elected_name_as_printed,'古榮曜');
 assert.equal(horizontal.elected_name_existing,'古榮耀');
});
test('runtime and loaders use the exact versioned 1994 cache suffix',()=>{
 for(const p of ['history-local.js','history-loader.js','index.html','map-v60.html'])assert.match(fs.readFileSync(path.join(root,p),'utf8'),/penghu1994-v1-hsinchu1994-township-v1/,p);
});
