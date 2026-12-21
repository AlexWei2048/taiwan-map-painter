'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),L=require('../history-local.js');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),fetcher=async p=>({ok:true,json:()=>read(p)});
test('1994 Hsinchu four positive incumbent decisions and five legal descriptions preserve old whole-town scopes',async()=>{const raw=await read('assets/history-local-1994-council.json'),o=L.applyHsinchu1994CouncilEvidence(raw),ds=o.districts.filter(d=>d.county==='新竹市');a.equal(ds.length,5);a.deepEqual(ds.map(d=>d.scope_names),[[],[],[],[],['香山區']]);a.deepEqual(ds.map(d=>d.scope_evidence.unit_count),[33,14,12,27,23]);for(const [n,b] of [[2,3],[2,5],[4,2],[5,3]]){a.equal(raw.districts.find(d=>d.county==='新竹市'&&d.number===n).incumbent_sources[b],undefined);a.equal(ds.find(d=>d.number===n).incumbent_sources[b].value,true)}a.equal(ds.reduce((n,d)=>n+d.candidates.filter(c=>d.incumbent_sources[c[0]]==null).length,0),6);a.deepEqual(ds.map(d=>d.candidates),raw.districts.filter(d=>d.county==='新竹市').map(d=>d.candidates));});
test('1994 Hsinchu runtime snapshot has corrected identities but no whole-district geometry inference',async()=>{const o=await L.loadCycle(1994,'council',fetcher),ds=o.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name==='新竹市');a.equal(ds.length,5);a.equal(ds.filter(d=>d.scope_evidence?.kind==='verified-historical-legal-text').length,5);a.ok(ds.filter(d=>d.district_number<5).every(d=>!d.scope_names.length));for(const [n,b] of [[2,3],[2,5],[4,2],[5,3]]){const d=ds.find(d=>d.district_number===n),c=o.candidacies.find(c=>c.contest_id===d.contest_id&&Number(c.ballot_number)===b);a.equal(c.incumbent_at_election,true);a.equal(o.rows.find(r=>r.type==='council'&&r.county==='新竹市'&&r.district===d.district_name&&Number(r.number)===b).incumbent,true)}});
test('1994 Hsinchu changed candidate vote rejects stale proof',async()=>{const raw=await read('assets/history-local-1994-council.json');raw.districts.find(d=>d.county==='新竹市'&&d.number===2).candidates.find(c=>c[0]===3)[2]++;a.throws(()=>L.applyHsinchu1994CouncilEvidence(raw),/1994新竹市议员历史范围或现任原件对账失败/);});
test('1994 printed scope is separate from unverified geometry',async()=>{
 const s=await L.loadCycle(1994,'council',fetcher),proof=await read('sources/history-expansion/research/1994-hsinchu-city-council-scope-incumbents/scope-and-checks.json');
 const ds=s.contests.filter(x=>x.county_name==='新竹市'&&x.printed_villages);
 a.equal(ds.length,5);a.equal(new Set(ds.flatMap(d=>d.printed_villages)).size,109);
 for(const d of ds){
  a.deepEqual(d.printed_villages,proof.districts[d.district_number-1].legal_scope_village_names_as_printed);
  a.equal(d.scope_label.split('、').length,d.printed_villages.length);
 }
 const issues=require('../scripts/audit_data_completeness_core.cjs').scan(s,1994,'local','archive').issues.filter(x=>x.county==='新竹市'&&x.office==='council');
 a.equal(issues.filter(x=>x.fields==='historical_boundary').length,4);
 a.equal(issues.filter(x=>x.fields==='district_scope').length,0);
});
