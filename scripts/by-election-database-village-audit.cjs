'use strict';
const hash=require('node:crypto').createHash;
const specs={
  "by:legislative:2009-03-14:苗栗县:1": {
  "file": "assets/historical-by-election-returns/2009-miaoli-d1-village-results.json",
  "date": "2009-03-14",
  "counts": {
    "竹南鎮": 23,
    "造橋鄉": 9,
    "後龍鎮": 23,
    "西湖鄉": 9,
    "通霄鎮": 24,
    "銅鑼鄉": 10,
    "苑裡鎮": 25,
    "三義鄉": 7
  },
  "candidates": [
    {
      "number": 1,
      "name": "康世儒"
    },
    {
      "number": 2,
      "name": "陳鑾英"
    }
  ],
  "memberSHA": [
    "1654515c69ed72d34a1acc04ff2fd59d4687b8c4b8462df68ee306cadbfaeeb0",
    "7b9113b67d8ef75581b3b7908494d10c6823dcabff6a562a8ab48977f506bf02",
    "568fa21894c1f92f157ed07f1f148c3e170af67c1f2a9d29270dbc377f3a7fcc",
    "23a5616421e3c7f747b0f14b3364f246e711bd602c15bf935da5dc9299110cd0"
  ],
  "evidenceSHA": "2bcb4c7e52131f461120ceea9477fc652a7b02c6c668b72f1c2fd295d26bb8b6",
  "unitsFingerprint": "0d623a5db88c2c7ae700051e12e129bc828e25b6dd6140f570c9fcf46d3b6be7",
  "typedCorrections": []
},
  "by:legislative:2011-03-05:台南市:4": {
    "file": "assets/historical-by-election-returns/2011-tainan-d4-village-results.json",
    "counts": {
      "安平區": 15,
      "南區": 39,
      "東區": 45
    },
    "candidates": [
      {
        "number": 1,
        "name": "陳源奇"
      },
      {
        "number": 2,
        "name": "許添財"
      },
      {
        "number": 3,
        "name": "陳淑慧"
      }
    ],
    "memberSHA": [
      "aca98dc2721923de73a8f0a7e3536c07b476ae9e4737d76cd83c2460adc588ab",
      "cfd4d04d550209add59baaec3173fb50c0c338ce671941e931623e6f24b84512",
      "424f5c65cc9d5e08f5f6b8a8383c872d3567890376da1f6473c52b7c618391d9",
      "d8b62b2aded021fd138fcb31ae649087fdb0af31a65df5a17985e1731273adf9"
    ],
    "evidenceSHA": "38946cc8e8f7f21006c0b9af8813522185a7e15c84ba49bbabfa99ba26291473",
    "unitsFingerprint": "13e7cffaf763e76f11699c08afdbf93e774f14d5cf80fe711440081f6292d940"
  },
  "by:legislative:2011-03-05:高雄市:4": {
    "file": "assets/historical-by-election-returns/2011-kaohsiung-d4-village-results.json",
    "counts": {
      "仁武區": 16,
      "鳥松區": 7,
      "大寮區": 25,
      "林園區": 24
    },
    "candidates": [
      {
        "number": 1,
        "name": "徐慶煌"
      },
      {
        "number": 2,
        "name": "林岱樺"
      }
    ],
    "memberSHA": [
      "b356507fd97bed6dfb98cf134183841d083febfa8ae7a4ce6c10a6bef933260b",
      "8e4ee3207ca9a9caf8c68cd6b9e8eeb8b4e7fee25b80802b5047ed492e82bdcc",
      "9025707e4b1e06643df353f8d3e054145e582637bf08ca9688aa0ef054d09fda",
      "4339be63297f0c70eea687fcb2b9121e4938629d6eeb2939887892a487005935"
    ],
    "evidenceSHA": "f677ed538f7828f4e8c31e981f3fb39866da8fbb4581329e35171bab03724b9d",
    "unitsFingerprint": "e02ade1d1b9b9b3fb12cbf88707b0de60ce06e8662c3cb5fd177899924d37e3e"
  }
};
const sourceHash='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a';
const fields=['electorate','ballots','valid','invalid'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const nn=n=>Number.isSafeInteger(n)&&n>=0;
function check(value,msg){if(!value)throw Error('补选村里验收: '+msg)}
function verify(c,d){
 const s=specs[c?.id], units=d?.units;
 check(s&&c.office==='legislative'&&c.date===(s.date||'2011-03-05')&&c.nature==='by-election'&&c.electorate==='regional','正式场次');
 check(d?.schemaVersion===1&&d.contestId===c.id&&d.date===c.date&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.scope==='official-cec-database-village-results'&&d.publicationStatus==='official-cec-database-village-results'&&d.mapRenderable===false,'范围与尺度');
 check(d.source?.sha256===sourceHash&&d.source?.catalog==='https://data.gov.tw/dataset/13119'&&eq(d.source?.members?.map(x=>x.sha256),s.memberSHA)&&d.correctionEvidence?.sha256===s.evidenceSHA,'源 ZIP / 成员 / 同届纠错证据指纹');
 check(eq(d.ballotOrder,s.candidates)&&eq(s.candidates,c.candidates.map(x=>({number:x.number,name:x.name}))),'候选人次序');
 check(Array.isArray(units)&&units.length===Object.values(s.counts).reduce((x,y)=>x+y,0),'官方村里行数');
 const used=new Set(),sourceKeys=new Set(),changes=[];
 for(const r of units){
  const k=r.townNameAsPrinted+'|'+r.villageNameAsPrinted,rt=r.turnout;
  check(Object.hasOwn(s.counts,r.townNameAsPrinted)&&/^\p{Script=Han}+[村里]$/u.test(r.villageNameAsPrinted)&&!used.has(k)&&Array.isArray(r.sourceKey)&&r.sourceKey.length===5&&r.sourceKey[4]!=='0000'&&!sourceKeys.has(r.sourceKey.join('|')),'唯一原表村里主键');
  used.add(k);sourceKeys.add(r.sourceKey.join('|'));
  check(Array.isArray(r.ballotVotes)&&r.ballotVotes.length===s.candidates.length&&r.ballotVotes.every(nn)&&rt&&Object.keys(rt).length===4&&fields.every(k=>nn(rt[k]))&&r.ballotVotes.reduce((x,y)=>x+y,0)===rt.valid&&rt.valid+rt.invalid===rt.ballots&&rt.ballots<=rt.electorate,'逐行票数闭合');
  if(r.rawTownName!==r.townNameAsPrinted||r.rawVillageName!==r.villageNameAsPrinted)changes.push([r.rawTownName,r.rawVillageName,r.townNameAsPrinted,r.villageNameAsPrinted]);
 }
 const e=s.typedCorrections??(c.county==='台南市'?['港仔里','華平里','漁光里','億載里'].map(v=>['南區',v,'安平區',v]):[['鳥松區','埔里','鳥松區','坔埔里']]);
 check(eq(changes,e),'仅允许当届实录已证明的属区及造字变更');
 check(s.unitsFingerprint&&hash('sha256').update(JSON.stringify(units)).digest('hex')===s.unitsFingerprint,'固定原表逐行结果');
 const match=(u,parent)=>fields.every(k=>u.reduce((n,r)=>n+r.turnout[k],0)===parent.turnout[k])&&parent.candidates.every((x,i)=>u.reduce((n,r)=>n+r.ballotVotes[i],0)===x.votes);
 check(c.town_results.length===Object.keys(s.counts).length&&match(units,c),'选区合计');
 for(const [town,n] of Object.entries(s.counts)){
  const rs=units.filter(x=>x.townNameAsPrinted===town), parent=c.town_results.find(x=>x.name===town);
  check(rs.length===n&&parent&&match(rs,parent),'乡镇级独立对账');
 }
 return {file:s.file,units:units.length,voteCells:units.length*s.candidates.length,statisticsFields:units.length*4,fields:['original_returns','statistics'],grain:'official_cec_database_village',mapRenderable:false};
}
function applyAll(read, by, special){
 return Object.entries(specs).map(([id,s])=>{
  const c=by.contests.find(x=>x.id===id),r=special.find(x=>x.id==='village:'+id);check(c&&r,'稳定任务键');
  const proof=verify(c,read(s.file));r.state='partial';r.verifiedVillageReturns=proof;r.status.votes=r.status.statistics='recorded';return proof;
 });
}
module.exports={verify,applyAll,specs};
