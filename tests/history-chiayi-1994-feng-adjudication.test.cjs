'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Local=require('../history-local.js'),raw=require('../assets/history-local-1994-council.json');
const fetcher=async url=>{const p=path.join(__dirname,'..',url.split('?')[0]);return{ok:fs.existsSync(p),status:fs.existsSync(p)?200:404,json:async()=>JSON.parse(fs.readFileSync(p,'utf8'))};};
test('1994 Chiayi East Feng identity uses original book and preserves the old spelling, votes and West disagreement',async()=>{
 const source='reports/research-handoffs/20261218-638-feng-original-name-candidate.json';
 const east=raw.districts.find(d=>d.county==='嘉義市'&&d.number===1),west=raw.districts.find(d=>d.county==='嘉義市'&&d.number===2);
 a.deepEqual(east.candidates.find(c=>c[0]===5),[5,'馮百舒',1776,'中國國民黨','男',false]);
 a.equal(east.name_sources['5'].variant,'馮日舒');a.equal(east.name_sources['5'].source_report,source);
 a.equal(east.valid_votes,56965);a.equal(west.valid_votes,61029);a.equal(west.candidates.find(c=>c[0]===17)[2],5129);
 const loaded=await Local.loadCycle(1994,'council',fetcher),id='1994-council-counties:嘉义市:regional:第1选举区:5';
 const candidates=loaded.candidacies.filter(c=>c.candidacy_id===id);a.equal(candidates.length,1);
 const [c]=candidates;a.equal(c.candidate_name_official,'馮百舒');a.equal(c.candidate_name,'冯百舒');a.equal(c.incumbent_at_election,true);a.equal(c.incumbent_source.source_report,source);a.equal(c.votes,1776);a.equal(c.elected_official,false);
 const row=loaded.rows.find(r=>r.type==='council'&&r.county==='嘉义市'&&r.district==='第1选举区'&&String(r.number)==='5');
 a.equal(row?.name,'冯百舒');a.equal(row?.incumbent,true);a.equal(row?.votes,1776);
});
