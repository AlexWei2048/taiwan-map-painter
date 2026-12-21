'use strict';
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const stage=process.argv[2];
if(!stage) throw Error('Usage: node apply-tested-overlay.cjs PATH_TO_STAGE_LAST_FOUR_OUTPUT (from latest main checkout)');
const name='assets/village-elections/manifest.json';
const m=JSON.parse(fs.readFileSync(name));
const d=m.datasets.find(x=>x.id==='2018-mayor-regional');
if(d.unitCount!==6695||d.candidateVoteCells!==26614||d.counties.length!==18)throw Error('Unexpected main baseline; replay/review before applying');
const fixed=[
 ['10009','云林县',391,4,20,'6ee34cde1a4e8b60754b8000480ceda14759cf393607dcfc6b0a47b09500ffff',[6163,163325,11261,210770],[565078,404447,391519,12928]],
 ['10010','嘉义县',357,4,18,'4894f8ddebac3e4e598cd706f28189348113fed340121a7f6f1f28fa10fb5bef',[145288,51020,4596,84243],[428649,303269,285147,18122]],
 ['10014','台东县',147,5,16,'0301daff35c258d8089c76e1a5d138e64bedc43496a6f0bbb96dfe9f1461b6cb',[3049,44264,640,988,70577],[179706,122786,119518,3268]],
 ['10017','基隆市',157,2,7,'95464d87626c7393118795fc483eaeeb24c64a827d70dcb4b0c6355b36d9b439',[86529,102167],[309428,193251,188696,4555]]];
const updates=[];
for(const [code,county,count,ballots,towns,hash] of fixed){
 const file='assets/village-elections/2018-mayor-regional/'+code+'.json';
 const raw=fs.readFileSync(path.join(stage,code+'.proposed.json')),s=JSON.parse(raw);
 if(crypto.createHash('sha256').update(raw).digest('hex')!==hash||s.county!==county||s.countyCode!==code||s.units.length!==count||s.candidates.length!==ballots||s.units.some(u=>u.votes.length!==ballots||u.boundaryStatus!=='missing')||new Set(s.units.map(u=>u.townCode)).size!==towns||d.counties.some(u=>u.code===code)||fs.existsSync(file)) throw Error('Original candidate mismatch '+code);
 d.counties.push({code,name:county,file,units:count,villages:count,towns,expectedVillageCount:null});updates.push([file,raw]);d.unitCount+=count;d.candidateVoteCells+=count*ballots;
}
if(d.unitCount!==7747||d.candidateVoteCells!==30655)throw Error('Unreconciled aggregate');
updates.push([name,JSON.stringify(m)+'\n']);
function replace(p,a,b){
 const old=fs.readFileSync(p,'utf8');
 if(typeof a==='string'&&old.split(a).length!==2)throw Error('Unexpected version of '+p);
 const result=old.replace(a,b);if(result===old)throw Error('Missing needle '+p);return result;
}
function patch(p,a,b){updates.push([p,replace(p,a,b)]);}
patch('scripts/village-reconciliation.cjs',"'10018','10007'].includes(s.countyCode)","'10018','10007','10009','10010','10014','10017'].includes(s.countyCode)");
patch('tests/history-2018-island-mayor-villages.test.cjs',"['10007',589]]);","['10007',589],['10009',391],['10010',357],['10014',147],['10017',157]]);");
patch('tests/history-2018-lienchiang-mayor-villages.test.cjs','[6695,26614]','[7747,30655]');
for(const p of ['history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']) patch(p,'20261222-hsinchu-changhua-villages1','20261222-last-four-2018-mayor-v1');
const u='tests/history-2018-hsinchu-changhua-mayor-villages.test.cjs';
updates.push(['tests/history-2018-last-four-mayor-villages.test.cjs',replace(u,/of \[\["10018".*\]\)test\(/,'of '+JSON.stringify(fixed.map(([code,n,count,k,t,_,v,w])=>[code,n,count,k,t,v,w]))+')test(')]);
const b1='tests/hsinchu-changhua-2018-mayor-intake-browser.mjs',b2='tests/hsinchu-changhua-2018-village-provenance-browser.mjs';
updates.push(['tests/last-four-2018-mayor-intake-browser.mjs',replace(b1,/const cases=.*;/,'const cases='+JSON.stringify(fixed.map(([code,n,count,k])=>[n,code,count,count*k]))+';')]);
updates.push(['tests/last-four-2018-village-provenance-browser.mjs',replace(b2,/of \[\[.*\]\]\)/,'of '+JSON.stringify(fixed.map(([code,n])=>[n,code]))+')')]);
for(const [file,content] of updates)fs.writeFileSync(file,content);
console.log(JSON.stringify({files:updates.map(([f])=>f),units:d.unitCount,votes:d.candidateVoteCells,coverage:d.coverage,boundariesAdded:0}));
