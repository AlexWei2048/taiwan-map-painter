'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ui=fs.readFileSync('history-villages.js','utf8'),source=s=>new Function('loaded',ui.slice(ui.indexOf('function sourceInfo(u)'),ui.indexOf('function sourceFor(u)'))+';return sourceInfo')({shards:[s]});
test('2026 council source rows are same-source, exact member locators and existing links retain priority',()=>{
 const manifest=read('assets/village-elections/manifest.json');let shards=0,units=0,cells=0,rowRefs=0;const counties=new Set();
 for(const d of manifest.datasets.filter(d=>d.year===2026&&d.office==='council'&&['plains','mountain'].includes(d.ballot)))for(const e of d.counties){
  const s=read(e.file),fn=source(s),x=s.councilWorkbook2026;A.ok(s.units.every(u=>fn(u)?.url));
  if(!x)continue;
  shards++;counties.add(s.countyCode);const seen=new Set(),by=new Map(s.units.map(u=>[u.id,u]));
  for(const[k,lines]of Object.entries(x.rows)){
   const u=by.get(k),r=fn(u);A.ok(u);A.equal(r.delivery,'verified_council_workbook');A.equal(r.url,'https://vote.cec.gov.tw/home/assets/all.zip');A.equal(r.sha256,x.sha256);A.equal(r.file,x.file);A.match(r.locator,new RegExp('第'+lines.join('、')+'行'));
   for(const n of lines){const k=u.districtCode+':'+n;A.ok(!seen.has(k));seen.add(k);rowRefs++;}
   units++;cells+=u.votes.length;
  }
  const id=Object.keys(x.rows)[0],u=by.get(id);
  for(const [field,value]of [['sha256','0'.repeat(64)],['file','/wrong/縣表3-2-'+s.countyCode+'(.xls']]){
   const bad=structuredClone(s);bad.councilWorkbook2026[field]=value;A.notEqual(source(bad)(u)?.delivery,'verified_council_workbook');
  }
  const invalid=structuredClone(s);invalid.councilWorkbook2026.rows[id]=[1];A.notEqual(source(invalid)(u)?.delivery,'verified_council_workbook');
  A.notEqual(fn({...u,districtCode:'00'})?.delivery,'verified_council_workbook');
  const prior=structuredClone(s);prior.provenance.push({id:'prior-direct',url:'https://example.invalid/old-original'});A.equal(source(prior)({...u,sourceId:'prior-direct'}).url,'https://example.invalid/old-original');
 }
 A.deepEqual([shards,counties.size,units,cells,4*units,rowRefs],[27,14,6316,20717,25264,8681]);
});
