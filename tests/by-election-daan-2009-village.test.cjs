'use strict';
const t=require('node:test'),a=require('node:assert/strict'),v=require('../scripts/by-election-daan-2009-village-audit.cjs');
const read=p=>require('../'+p),by=read('assets/history-by-elections.json'),c=by.contests.find(x=>x.id===v.id),d=read(v.file),m=read(v.manifest),x=read(v.candidate),vr=read(v.villageArchive),pr=read(v.precinctArchive);
t('direct official Daan village totals close to the archived source and official parents',()=>{
 const s=v.verify(c,d,m,x,vr,pr);a.deepEqual([s.units,s.voteCells,s.statisticsFields,s.mapRenderable],[53,371,212,false]);
 const q={id:'village:'+v.id,status:{}};v.apply(read,by,[q]);a.equal(q.state,'partial');a.deepEqual([...q.verifiedActualScope.fields,...q.verifiedElectionRoster.fields,...q.verifiedVillageReturns.fields].sort(),['actual_scope','election_date_roster','original_returns','statistics']);
});
t('refuses wrong codes, inserted historic extra village, bad source association and map claims',()=>{
 for(const alter of [z=>z.units[0].historicalVillageCode='63000030999',z=>z.units[0].ballotVotes[0]++,z=>z.units[0].villageNameAsPrinted='龍飛里',z=>z.units[0].originalRowReferences[0].id=10,z=>z.mapRenderable=true]){
  const z=structuredClone(d);alter(z);a.throws(()=>v.verify(c,z,m,x,vr,pr));
 }
 const y=structuredClone(pr);y[0][2]++;a.throws(()=>v.verify(c,d,m,x,vr,y));
});
