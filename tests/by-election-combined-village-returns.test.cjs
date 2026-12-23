const t=require('node:test'),a=require('node:assert/strict');
const C=require('../history-by-election-core.js'),pack=require('../assets/by-election-combined-village-returns.json'),manifest=require('../assets/history-by-elections.json');
const F='by:legislative:2010-02-27:花蓮县:all',M='by:legislative:2015-02-07:苗栗县:2',P='by:legislative:2015-02-07:屏东县:3';
const N='by:legislative:2009-12-05:南投县:1';
const get=id=>manifest.contests.find(x=>x.id===id);
t('the original four audited elections get separately labelled original combined returns',()=>{
 const v=[F,M,P,N].map(id=>C.combinedVillageCase(pack,get(id)));
 a.deepEqual(v.map(c=>c.groups.length),[3,1,6,1]);
 a.equal(v.flatMap(c=>c.groups).reduce((n,g)=>n+g.ballotVotes.length,0),38);
 a.equal(v.flatMap(c=>c.groups).reduce((n,g)=>n+Object.keys(g.turnout).length,0),44);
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
 a.deepEqual(rows.map(x=>[x.units,x.voteCells,x.statisticsFields,x.mapRenderable]),[[3,9,12,true],[1,3,4,true],[6,24,24,true],[1,2,4,true],[9,45,36,true],[6,18,24,true]]);
});

t('Nantou station 326 stays one official multi-village group separate from 117 partial village returns',()=>{
 const g=C.combinedVillageCase(pack,get(N))?.groups[0];
 a.deepEqual([g?.printedGroup,g?.stations,g?.ballotVotes,g?.turnout],['共和村、新城村',['326'],[194,160],{valid:354,invalid:15,ballots:369,electorate:536}]);
 const ref=C.villageReference(N);
 a.deepEqual([ref.count,ref.combinedOnlyTown,ref.combinedOnlyVillages,ref.combinedOnlyIds],[117,'魚池鄉',['共和村','新城村'],['10008090007','10008090004']]);
 const d=require('../assets/historical-by-election-returns/2009-nantou-d1-village-results.json');
 a.equal(d.units.length,117);
 const shapes=require('../'+ref.file), visual=C.villageReferenceRows(d,shapes);
 a.equal(visual.length,117);
 a.equal(visual.filter(v=>v.shape.town==='魚池鄉').length,11);
 a.ok(visual.every(v=>!ref.combinedOnlyIds.includes(v.shape.id)));
 a.equal(visual.reduce((s,v)=>s+v.unit.turnout.valid,0),117801);
 a.ok(d.units.every(r=>r.originalRowReferences.every(s=>s.id!=='326')));
});
