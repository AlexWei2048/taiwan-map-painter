const t=require('node:test'),a=require('node:assert/strict');
const C=require('../history-by-election-core.js'),pack=require('../assets/by-election-combined-village-returns.json'),manifest=require('../assets/history-by-elections.json');
const F='by:legislative:2010-02-27:花蓮县:all',M='by:legislative:2015-02-07:苗栗县:2',P='by:legislative:2015-02-07:屏东县:3';
const get=id=>manifest.contests.find(x=>x.id===id);
t('only the three audited elections get separately labelled original combined returns',()=>{
 const v=[F,M,P].map(id=>C.combinedVillageCase(pack,get(id)));
 a.deepEqual(v.map(c=>c.groups.length),[3,1,6]);
 a.equal(v.flatMap(c=>c.groups).reduce((n,g)=>n+g.ballotVotes.length,0),36);
 a.equal(v.flatMap(c=>c.groups).reduce((n,g)=>n+Object.keys(g.turnout).length,0),40);
 a.equal(v[0].groups[0].printedGroup,'民主里、民治里');
 a.equal(C.combinedVillageCase(pack,get('by:legislative:2015-02-07:彰化县:4')),null);
 a.equal(C.combinedVillageCase(pack,{...get(M),date:'2015-02-08'}),null);
});
t('reject duplicate station IDs, fabricated individual labels, fake turnout arithmetic and cross-town rows',()=>{
 const c=get(P);
 for(const edit of [b=>{b.groups[0].stations=b.groups[1].stations},b=>{b.groups[0].printedGroup='來義村'},b=>{b.groups[0].turnout.ballots++},b=>{b.groups[0].town='未列鄉'},b=>{b.groups[0].sourceKey=b.groups[1].sourceKey}]){
  const copy=structuredClone(pack);edit(copy.cases[P]);
  a.equal(C.combinedVillageCase(copy,c),null);
 }
});
t('combined results replay against formal Form 8 archives, without overlapping already published single villages',()=>{
 const {audit}=require('../scripts/by-election-combined-village-audit.cjs');
 const read=f=>require('../'+f);
 const rows=audit(read,manifest);
 a.deepEqual(rows.map(x=>[x.units,x.voteCells,x.statisticsFields,x.mapRenderable]),[[3,9,12,false],[1,3,4,false],[6,24,24,false]]);
});
