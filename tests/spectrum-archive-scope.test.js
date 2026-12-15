'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const H=require('../history-core.js'),C=require('../history-observation-core.js'),D=require('../history-discovery.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const presets=vm.runInNewContext(read('assets/parties.js')+'; PARTY_PRESETS');
let checks=0;
function eq(a,b,label){assert.deepEqual(a,b,label);checks++}
eq(C.overviewScopeLabel(['A','B','C'],['A','B','C']),'所有县市','full');
eq(C.overviewScopeLabel(['A','C'],['A','B','C']),'除B外所有县市','majority');
eq(C.overviewScopeLabel(['A','C'],['A','B','C','D']),'A、C','equal');
eq(C.overviewScopeLabel(['Z','A'],['A','B','C']),'Z、A','unknown membership');
eq(C.overviewScopeLabel([],['A','B','C']),'','empty');
const universe=[...new Set(C.overviewCounties.flatMap(x=>C.overviewHistoricalCounties(x,1994)))];
eq(universe.length,25,'1994 historical universe');
eq(universe.includes('台北县')&&!universe.includes('新北市'),true,'historical names');
eq(C.overviewScopeLabel(universe.filter(x=>x!=='台北县'),universe),'除台北县外所有县市','historical complement');
for(const [a,b] of [['“保护台湾大联盟”','保护台湾大联盟'],['台联党','台湾团结联盟'],['绿党','台湾绿党'],['台湾双语无法党','台湾SoR无法党'],['基进党','台湾基进'],['民众党','台湾民众党'],['制宪联盟','大爱宪改'],['司法正义党','司法正义党']])eq(D.archivePartyIdentity(a,H,presets),b,'party '+a);
const m={votes:100,seats:4,parties:[{party:'台联党',votes:10,seats:1,candidates:2},{party:'台湾团结联盟',votes:20,seats:1,candidates:2},{party:'其他党',votes:70,seats:2,candidates:3}]};
const q=D.partyArchiveRecord(m,'台湾团结联盟',String,presets);
eq([q.votes,q.share,q.seats,q.candidates],[30,30,2,4],'alias totals');
for(const [file,office,year,count] of [['assets/history-local-2018.json','council',2018,6],['assets/history-legislative-2024.json','legislative',2024,8]]){
 const s=JSON.parse(read(file)),records=C.candidateRecords(s,office),districts=D.archiveDistrictContests(s,office,'regional','台北市');
 eq(districts.length,count,year+' districts');
 for(const c of districts){
  const g=D.regionDetailGroups({...s,contests:[c]},office,'regional','台北市','',null,records);
  eq(g.length,1,year+' single district '+c.contest_id);
  eq(g[0].rows.reduce((a,r)=>a+r.votes,0),c.valid_votes,year+' vote reconciliation '+c.contest_id);
 }
}
console.log('Spectrum archive scope: '+checks+' checks passed.');
