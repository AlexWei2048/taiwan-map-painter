'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict'),c=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const fromRoot=p=>path.join(__dirname,'..',p);
const read=p=>JSON.parse(fs.readFileSync(fromRoot(p),'utf8'));
const sha=p=>c.createHash('sha256').update(fs.readFileSync(fromRoot(p))).digest('hex');
const d=read('assets/village-precincts/2026-pingtung-wanluan-0444-notice.json');
const manifest=read('assets/village-precincts/2026-council-intake.json');
test('0444 signed notice is a scope correction for two indigenous ballots only',()=>{
 const official=read('sources/history-expansion/research/2026-pingtung-wanluan-0444-indigenous-correction/scope-correction.json');
 a.deepEqual([d.date,d.noticeDate,d.countyCode,d.scope,d.ordinaryScopeUnchanged],['2026-11-28','2026-11-03','10013','nominal_only_no_ballot_allocation',true]);
 a.equal(sha(d.source.path),d.source.sha256);
 a.deepEqual(d.rows.map(x=>[x.ballot,x.contestId]),[['plains','council:10013:08'],['mountain','council:10013:11']]);
 for(const x of d.rows){
  a.deepEqual([x.station,x.town,x.wholeVillage,x.exactBoundary,x.sourcePage],['0444','萬巒鄉',false,false,1]);
  a.deepEqual(x.before,official.before);a.deepEqual(x.after,official.after);
  a.ok(!('votes'in x)&&!('statistics'in x)&&!('geometry'in x)&&!('unitId'in x));
 }
});
test('published precinct values are still the original raw controls, not village results',()=>{
 const key=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const [i,x] of d.rows.entries()){
  const m=manifest.files.find(y=>y.ballot===x.ballot);
  a.equal(x.stationResultsFile,m.file);a.equal(sha(m.file),m.sha256);
  const r=read(m.file).stations.filter(y=>y.countyCode===d.countyCode&&y.station===x.station&&y.contestId===x.contestId);
  a.equal(r.length,1);a.equal(r[0].originalVillageLabel,x.after.village);
  a.equal(r[0].unitId,null);a.equal(r[0].scopeStatus,'raw_scope_only_no_village_allocation');
  a.deepEqual(key.map(k=>r[0].statistics[k]),i===0?[11,7,7,0]:[76,51,51,0]);
  a.deepEqual(r[0].votes.map(k=>[k[1],k[2]]),i===0?[[1,7]]:[[1,30],[2,21]]);
 }
});
