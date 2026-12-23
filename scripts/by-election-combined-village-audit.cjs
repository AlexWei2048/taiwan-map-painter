'use strict';
const C=require('../history-by-election-core.js');
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const file='assets/by-election-combined-village-returns.json';
const F='by:legislative:2010-02-27:花蓮县:all',M='by:legislative:2015-02-07:苗栗县:2',P='by:legislative:2015-02-07:屏东县:3';
const slugs={[F]:'2010-hualien',[M]:'2015-miaoli-d2',[P]:'2015-pingtung-d3','by:legislative:2009-12-05:南投县:1':'2009-nantou-d1'};
const fingerprint='43ce4d99eb3ea478f02f6f2344daa014146cbf10749f07628e0dd9055244a33f';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), check=(v,why)=>{if(!v)throw new Error('补选原表合报：'+why)};
function audit(read, by){
 const pack=read(file),id='by:council:2024-04-13:台中市:15',old={...pack,cases:{...pack.cases}};delete old.cases[id];
 check(Object.keys(pack.cases).length===Object.keys(slugs).length+1,'场次数');
 check(crypto.createHash('sha256').update(JSON.stringify(old)).digest('hex')===fingerprint,'固定中选会历史合报原值指纹');
 const prior=Object.entries(slugs).map(([id,slug])=>{
  const c=by.contests.find(r=>r.id===id),v=C.combinedVillageCase(pack,c);
  check(v,'同届候选与原印统计结构 '+id);
  const prefix='assets/historical-by-election-returns/'+slug;
  const raw=read(prefix+'-legislative.json'), single=read(prefix+'-village-results.json');
  check(raw.contestId===id&&single.contestId===id&&same(raw.ballotOrder,v.ballotOrder)&&same(single.ballotOrder,v.ballotOrder)&&raw.source.url===v.form8&&raw.source.sha256===v.form8SHA256,'原表出处及候选次序 '+id);
  const station=new Map(raw.rows.map(r=>[r.station,r]));check(station.size===raw.rows.length,'所控制台无重复');
  const independentlyPublished=new Set(single.units.flatMap(r=>r.originalRowReferences.map(r=>r.id)));
  for(const g of v.groups){
   const rows=g.stations.map(k=>station.get(k));
   check(g.stations.every(k=>!independentlyPublished.has(k)),'合报未计入单村里 '+g.printedGroup);
   check(rows.every(x=>x?.townAsPrinted===g.town),'对应乡镇 '+g.printedGroup);
   check(same(g.ballotVotes,v.ballotOrder.map((_,i)=>rows.reduce((n,r)=>n+r.ballotVotes[i],0))),'候选票格原表 '+g.printedGroup);
   for(const f of ['electorate','ballots','valid','invalid'])check(g.turnout[f]===rows.reduce((n,r)=>n+r[f],0),'四项统计原表 '+g.printedGroup);
  }
  return {contestId:id,date:c.date,file,units:v.groups.length,voteCells:v.groups.length*v.ballotOrder.length,statisticsFields:v.groups.length*4,grain:'original_combined_village_units_not_individual',mapRenderable:false};
 });
 const c=by.contests.find(r=>r.id===id),v=C.combinedVillageCase(pack,c),p=read('reports/research-handoffs/20261221-taichung-d15-original-scope-and-statistics.json'),single=read('assets/historical-by-election-returns/2024-04-13-taichung-verified-village-results.json');
 check(v&&p.contest===id&&single.contestId===id&&same(single.ballotOrder,v.ballotOrder),'台中补选同届原件及候选次序');
 check(v.archiveSHA256===p.sources.archive.sha256&&v.memberSha256===p.sources.archive.memberSha256&&v.scopeNoticeSHA256===p.sources.notice.sha256,'台中原件指纹');
 const station=new Map(p.rows.map(r=>[r.station,r])),independent=new Set(single.units.flatMap(r=>r.originalRowReferences.map(r=>r.id)));
 check(station.size===35&&independent.size===2,'台中35原印所和2独立村');
 for(const g of v.groups){const row=station.get(g.sourceRow);check(row&&!independent.has(g.sourceRow)&&same([g.town,g.printedGroup,g.rawCombinedLabels,g.ballotVotes,g.turnout],[row.adoptedDistrict,row.scopeNotice,row.rawCombinedLabels,row.votes,row.turnout]),'台中整组票表原件 '+g.sourceRow);}
 const ref=v.groupReference,m=read(ref.file),geo=C.combinedVillageReferenceRows(v,m),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
 check(hash(ref.file)===ref.sha256&&hash(ref.sourceMap)===ref.sourceSHA256&&hash(ref.comparisonMap)===ref.comparisonSHA256,'台中同版原始图资和整组合并图固定指纹');
 const dated=read(ref.sourceMap),older=read(ref.comparisonMap),byCode=new Map(dated.map(f=>[f.id,f])),byOldCode=new Map(older.map(f=>[f.id,f]));
 check(geo&&geo.length===9&&geo.flatMap(x=>x.memberIds).length===112&&new Set(geo.flatMap(x=>x.memberIds)).size===112,'9合报112个不同历史参考成员');
 for(const z of m.groups){for(const [code,name] of z.members){const f=byCode.get(code),old=byOldCode.get(code);check(f&&old&&f.nameOfficial===name&&old.nameOfficial===name&&f.townId===z.shape.townId&&old.townId===f.townId,'同名同码同乡两版 '+code);}}
 return [...prior,{contestId:id,date:c.date,file,units:9,voteCells:45,statisticsFields:36,grain:'original_combined_village_units_not_individual',mapRenderable:true,referenceGroups:9,referenceMemberCount:112,referenceFile:ref.file,exactElectionDayBoundary:false}];
}
module.exports={audit};
