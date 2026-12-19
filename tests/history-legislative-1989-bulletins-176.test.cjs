const {test}=require('node:test'),a=require('node:assert/strict');
const archive=require('../history-candidate-archive.js');
const exp=require('../history-export-core.js');
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json');
const evidence=require('../assets/legislative-1989-bulletin-metadata-176.json');
test('reviewed bulletin metadata is bounded to 71 rows and 25 expressly recommended candidates',()=>{
 const base=archive.stagedRecords(raw,'legislative',1989);
 const rows=archive.annotateLegislative1989Bulletins(base,evidence,raw);
 a.equal(rows.length,302);
 a.equal(rows.filter(x=>x.bulletinGender).length,71);
 a.equal(rows.filter(x=>x.bulletinRecommendation).length,25);
 const zh=rows.find(x=>x.district==='商業團體'&&x.number===5);
 a.equal(zh.gender,'男');a.equal(zh.bulletinRecommendation,'中國青年黨');a.equal(zh.votes,300);
 a.equal(zh.listedParty,true);a.equal(zh.elected,null);a.equal(zh.incumbent,null);
 a.equal(rows.find(x=>x.district==='勞工團體'&&x.number===2).bulletinRecommendation,null);
 for(let i=0;i<rows.length;i++)for(const f of ['party','listedParty','votes','share','elected','reportedElected','incumbent'])a.equal(rows[i][f],base[i][f]);
 const csv=exp.archiveCsv([zh]);a.ok(csv.includes('"公报明确推荐"'));a.ok(csv.includes('"中國青年黨"'));a.ok(csv.includes('"男"'));
});
test('a wrong name or recommendation rejects the entire overlay',()=>{
 const base=archive.stagedRecords(raw,'legislative',1989);
 for(const patch of [{name:'非该候选人'},{nomination:'非原印'}]){
  const bad=structuredClone(evidence);Object.assign(bad.rows[0],patch);
  a.throws(()=>archive.annotateLegislative1989Bulletins(base,bad,raw),/公报/);
  a.equal(base.filter(x=>x.gender!==null).length,0);
 }
});

test('actual archive entry point shows metadata, or gracefully keeps the old archive if proof cannot load',async()=>{
 const fetch=global.fetch;
 const yilan=require('../sources/history-expansion/legislative-1989-yilan-official-text.json');
 try{
  global.fetch=async url=>url.includes('secondary-staging')?{ok:true,json:async()=>raw}:url.includes('yilan-official')?{ok:true,json:async()=>yilan}:{ok:true,json:async()=>evidence};
  const rows=await archive.records('legislative',1989);
  a.equal(rows.filter(x=>x.bulletinGender).length,71);a.equal(rows.filter(x=>x.bulletinRecommendation).length,25);
  global.fetch=async url=>url.includes('secondary-staging')?{ok:true,json:async()=>raw}:url.includes('yilan-official')?{ok:true,json:async()=>yilan}:{ok:false};
  const noProof=await archive.records('legislative',1989);
  a.equal(noProof.length,rows.length);a.equal(noProof.filter(x=>x.bulletinGender).length,0);
 }finally{global.fetch=fetch}
});
