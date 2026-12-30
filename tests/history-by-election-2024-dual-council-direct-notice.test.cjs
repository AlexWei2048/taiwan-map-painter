'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const core=require('../history-by-election-core.js');
const proof=require('../reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json');
const sha=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const ids=["by:council:2024-06-01:新竹县:7","by:council:2024-06-01:台东县:16"];
const next={
  "reviewedAt": "2026-12-30",
  "source": "https://web.cec.gov.tw/api/file/a7d9d13c-0642-4f65-8cbd-3c81e15087b1.pdf#page=1",
  "sha256": "ab0cb797c328eea833c80e8764a5f1958b2c7f776b31b79eceebe93fa59b04c8",
  "page": 1,
  "visualReview": true,
  "originalStoredBytesMatch": false,
  "evidenceReport": "reports/research-handoffs/20261230-closed593-dual-council-link-repair-proof.json",
  "notes": "原留档行政院公报同号PDF本轮HTTP403；同次CEC正式公告直取HTTP200，逐栏视觉与文字核实两当选人、性别、推荐及票数，原公报URL、指纹、刊日保持，不视为独立选举数据源。"
};
const rows=[
  {
    "contestId": "by:council:2024-06-01:新竹县:7",
    "name": "陳星宏",
    "gender": "男",
    "party_recommendation": "中國國民黨",
    "votes": 4480
  },
  {
    "contestId": "by:council:2024-06-01:台东县:16",
    "name": "董昌華",
    "gender": "男",
    "party_recommendation": "無",
    "votes": 374
  }
];
const oldLink=proof.originalGazette.source;
const f=fs.readFileSync('assets/history-by-elections.json','utf8');
const m=fs.readFileSync('sources/history-by-election-gazette-returns.json','utf8');
const p=JSON.parse(f),mirror=JSON.parse(m);
function get(o,id,asset){return asset?o.contests.find(x=>x.id===id):o[id]}
test('Two official 2024 council results retain original evidence while using same-doc alternate direct source',()=>{
  for (let i=0;i<ids.length;i++) {const id=ids[i],c=get(p,id,true),g=get(mirror,id,false),a=c.winnerAnnouncement,w=core.candidateRows(c).filter(x=>x.elected);
    assert.deepEqual(a,g.winnerAnnouncement);assert.equal(a.source,oldLink);assert.equal(a.sourceSha256,proof.originalGazette.sha256);assert.equal(a.gazettePublicationDate,proof.originalGazette.publicationDate);assert.equal(a.documentNumber,proof.directOriginal.documentNumber);assert.equal(a.date,proof.directOriginal.date);assert.deepEqual(a.independentReview,next);
    assert.deepEqual(a.winnerAsPrinted,{name:rows[i].name,gender:rows[i].gender,party_recommendation:rows[i].party_recommendation,votes:rows[i].votes});assert.equal(w.length,1);assert.equal(w[0].name,rows[i].name);assert.equal(w[0].votes,rows[i].votes);assert.deepEqual(core.winnerAnnouncementLink(c),{label:'当选公告',source:next.source});
    const clone=structuredClone(c);delete clone.winnerAnnouncement.independentReview;assert.deepEqual(core.winnerAnnouncementLink(clone),{label:'当选公告',source:oldLink});
    for(const bad of [{sha256:'invalid'},{source:'http://example.com/'},{visualReview:false}]){clone.winnerAnnouncement.independentReview={...next,...bad};assert.equal(core.winnerAnnouncementLink(clone).source,oldLink);}
  }
  // Exact two additions in both mirrored files: remove only these verified objects on a fresh clone.
  const project=(o,asset)=>{const c=structuredClone(o);for(const id of ids){const a=get(c,id,asset).winnerAnnouncement;assert.deepEqual(a.independentReview,next);delete a.independentReview;}return JSON.stringify(c,null,2)+'\n';};
  const {prior,source}=require('./helpers/prior-dual-council-links.cjs').stripLaterLanyu(p,mirror);
  assert.equal(sha(project(prior,true)),proof.productionChanges[0].beforeBlob);assert.equal(sha(project(source,false)),proof.productionChanges[1].beforeBlob);
});

test('strict dual-source inverse rejects altered review, winner, mirror and any unrelated asset content',()=>{const prior=require('./helpers/prior-dual-council-links.cjs');prior(p,mirror);for(const id of ids){for(const change of [{sha256:'invalid'},{source:'https://example.invalid/'},{visualReview:false}]){const x=structuredClone(p);Object.assign(get(x,id,true).winnerAnnouncement.independentReview,change);assert.throws(()=>prior(x,mirror));}const y=structuredClone(mirror);delete get(y,id,false).winnerAnnouncement.independentReview;assert.throws(()=>prior(p,y));}const x=structuredClone(p);x.contests[0].status='tampered';assert.throws(()=>prior(x,mirror));const lanyu='by:township:2025-02-15:台东县:兰嶼鄉';for(const change of [{date:'2025-02-21'},{sourceSha256:'tampered'},{previousEvidence:{date:'2025-02-20'}},{winnerAsPrinted:{name:'错误',votes:623}}]){const v=structuredClone(p);Object.assign(get(v,lanyu,true).winnerAnnouncement,change);assert.throws(()=>prior(v,mirror));}const l=structuredClone(mirror);l[lanyu].winner_source='https://example.invalid/';assert.throws(()=>prior(p,l));});
