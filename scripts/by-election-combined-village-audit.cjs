'use strict';
const C=require('../history-by-election-core.js');
const crypto=require('node:crypto');
const file='assets/by-election-combined-village-returns.json';
const F='by:legislative:2010-02-27:花蓮县:all',M='by:legislative:2015-02-07:苗栗县:2',P='by:legislative:2015-02-07:屏东县:3';
const slugs={[F]:'2010-hualien',[M]:'2015-miaoli-d2',[P]:'2015-pingtung-d3','by:legislative:2009-12-05:南投县:1':'2009-nantou-d1'};
const fingerprint='43ce4d99eb3ea478f02f6f2344daa014146cbf10749f07628e0dd9055244a33f';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), check=(v,why)=>{if(!v)throw new Error('补选原表合报：'+why)};
function audit(read, by){
 const pack=read(file);
 check(Object.keys(pack.cases).length===Object.keys(slugs).length,'场次数');
 check(crypto.createHash('sha256').update(JSON.stringify(pack)).digest('hex')===fingerprint,'固定中选会合报原值指纹');
 return Object.entries(slugs).map(([id,slug])=>{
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
}
module.exports={audit};
