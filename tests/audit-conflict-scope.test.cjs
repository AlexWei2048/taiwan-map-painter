'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {classifyConflict,render}=require('../scripts/audit_data_completeness_core.cjs');
const {buildTaskLibrary}=require('../scripts/build_backfill_task_library.cjs');
const issue=(fields,status='conflict',extra={})=>({year:1996,office:'national-assembly',level:'county',county:'新竹市',district:'',id:fields,name:'',electorate:'',status,fields,source:'fixture',note:'',...extra});
test('candidate outcome conflicts are distinct from ancillary fields and unresolved mixtures',()=>{
 assert.equal(classifyConflict(issue('votes')),'core');
 assert.equal(classifyConflict(issue('elected')),'core');
 assert.equal(classifyConflict(issue('gender')),'ancillary');
 assert.equal(classifyConflict(issue('incumbent_at_election')),'ancillary');
 assert.equal(classifyConflict(issue('gender;votes')),'core');
 assert.equal(classifyConflict(issue('source_conflict')),'core');
 assert.equal(classifyConflict(issue('incumbent_at_election','unverified')),'');
});
test('audit output and task library preserve scopes without inventing closures',()=>{
 const {json}=render([{issues:[issue('votes'),issue('gender'),issue('incumbent_at_election','unverified')],coverage:[],errors:[]}],'fixture');
 const a=JSON.parse(json);
 assert.deepEqual(a.conflictBreakdown,{core:1,ancillary:1});
 assert.equal(a.counts.conflict,2);
 const t=buildTaskLibrary(a,{revision:'fixture',offices:{}},{});
 assert.deepEqual(t.conflictBreakdown,{core:1,ancillary:1});
 assert.equal(t.records.find(r=>r.field==='votes').priority,'P0');
 assert.equal(t.records.find(r=>r.field==='gender').priority,'P4');
 assert.equal(t.records.find(r=>r.field==='incumbent_at_election').auditStatus,'unverified');
});

const fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('early local archive conflicts are represented by field-level tasks without resurrecting resolved variants',async()=>{
 const cases=[['mayor',1989,['1989-mayor:nantou-gender-total']],['council',1989,[]],['council',1990,['1990-kaohsiung-county-council:3:7','1990-kaohsiung-county-council:3:8']]];
 for(const [office,year,expected] of cases){
  const r=await C.loadEarlyLocalCoverage(office,year,norm,fetcher);
  const rows=r.counties.flatMap(c=>(c.earlyAuditGaps||[]).filter(g=>g.status==='conflict'&&/^19(89|90)-/.test(g.id||'')).map(g=>({...g,office,year,county:c.county,level:'county',fields:g.field})));
  assert.deepEqual(rows.map(x=>x.id).sort(),expected.slice().sort());
  assert.equal(new Set(rows.map(x=>x.id)).size,expected.length);
  if(office==='mayor')assert.deepEqual(rows.map(g=>[g.county,g.field]),[['南投县','gender']]);
  if(office==='mayor')assert.ok(r.all.earlyMayor1989.some(x=>x.county==='臺南縣'&&x.candidates.some(c=>c.name==='李宗藩'&&c.votes===234237)));
  if(office==='council'&&year===1989){const e=require('../history-early-local-archive.js').records(r);for(const [name,votes] of [['賈先德',11836],['陳田錨',19622]]){const row=e.find(x=>x.county==='高雄市'&&x.name===name);assert.ok(row);assert.equal(row.votes,votes);assert.equal(row.votesVerified,true);}}
  if(year===1990)assert.ok(rows.every(x=>x.field==='elected'&&x.district==='第3选区'&&classifyConflict(x)==='core'));
 }
});
