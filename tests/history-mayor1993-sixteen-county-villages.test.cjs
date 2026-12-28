'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core'),{reconcile}=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),path=require('node:path');
test('1993 sixteen counties exact direct village and parent checks, preserved missing and historical reference',()=>{
 const rows=[['10018',110,0],['10020',110,0],['10017',144,29],['10016',97,41],['09020',22,0],['10004',175,80],['10002',235,174],['10015',171,115],['10014',147,72],['10008',258,122],['10003',356,0],['10006',372,167],['10019',196,0],['10009',383,172],['10010',354,211],['10013',457,246]];
 let n=0,v=0,checks=0,map=0,derived=0;
 for(const [c,count,maps] of rows){
  const s=require('../assets/village-elections/1993-mayor-regional/'+c+'.json');A.deepEqual(V.validate(s),[]);const r=reconcile(s);A.deepEqual(r.issues,[]);checks+=r.checks;
  A.equal(s.units.length,count);const p=V.shardGeometrySelection(reg,s);if(maps){A.equal(p.status,'historical_reference');A.equal(p.exactElectionDayBoundary,false);const got=V.shardReferenceMatches(s,p.files.flatMap(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f)))));A.equal(got.size,maps);if(s.mayor1993HistoricalGlyphReference){const old={...s};delete old.mayor1993HistoricalGlyphReference;const prior=V.shardGeometrySelection(reg,old),oldMatches=V.shardReferenceMatches(old,prior.files.flatMap(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f)))));A.deepEqual([...got].filter(([id])=>oldMatches.has(id)),[...oldMatches]);A.deepEqual(Object.fromEntries([...got].filter(([id])=>!oldMatches.has(id)).map(([id,g])=>[id,g.id])),s.mayor1993HistoricalGlyphReference.unitCodes);}map+=got.size;}else A.equal(p.status,'boundary_pending');
  n+=s.units.length;v+=s.units.reduce((a,u)=>a+u.votes.length,0);derived+=s.units.filter(u=>u.invalidVotesBasis!=='printed').length;
  if(c==='09020')A.deepEqual(s.coverage.remainingTowns,['金宁乡','金沙镇']);else A.equal(s.coverage.status,'complete');
  const bad=structuredClone(s);bad.units[0].votes[0][1]++;A.ok(reconcile(bad).issues.length);
 }
 A.deepEqual([n,v,map,derived,checks],[3587,11583,1429,37,27494]);
 const w=require('../assets/village-elections/1993-mayor-regional/10004.json').units.find(u=>u.name==='水磜村');A.equal(w.nameOfficial,'水祭村');A.equal(w.sourceNameAdjudication.taiwanVotes,'水際村');A.equal(w.historicalHouseholdVillageCode,undefined);
});

test('1993 old county and city scopes belong to exact 1993/94 cycle only',()=>{const V=require('../scripts/village-evaluation.cjs');const R=[{id:'1993-mayor-regional:10006',office:'mayor',ballot:'regional',year:1993,date:'1993-11-27',county:'台中县',countyCode:'10006',file:'assets/village-elections/1993-mayor-regional/10006.json',units:372},{id:'1993-mayor-regional:10019',office:'mayor',ballot:'regional',year:1993,date:'1993-11-27',county:'台中市',countyCode:'10019',file:'assets/village-elections/1993-mayor-regional/10019.json',units:196}];const m={offices:{mayor:{rows:[{county:'原台中县',years:[{year:1994,status:'core'}]},{county:'原台中市',years:[{year:1994,status:'core'}]},{county:'台中市',years:[{year:1994,status:'na'}]}]}}};const a=V.catalog(m,{contests:[]},R);A.equal(a.regular.filter(x=>x.cycle===1994).length,2);A.equal(a.regular.find(x=>x.id==='village-scope:mayor:1994:台中市').state,'na');A.equal(a.discovery.length,0);});
