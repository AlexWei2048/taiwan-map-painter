'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const report='reports/1994-taiping-gazette-candidate-evidence-20261202.json';
const files=['sources/history-1994-township.json','assets/history-local-1994.json','reports/1994-township-backfill-queue.json','reports/coverage-evidence-v2.json'];
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
function apply(archive,runtime,queue,evidence,proof,council){
 assert.equal(proof.source_sha256,'cfb3dabf7f308d29fb8399a3a4f67ecbfc377b4a4fc08a8ac80f28144cddfd74');
 assert.equal(proof.election_date,'1994-01-29');
 assert.deepEqual(archive.partial_counties,runtime.partialTownshipReturns);
 const [a,r,q,e]=structuredClone([archive,runtime,queue,evidence]);
 const matches=a.partial_counties.map((x,i)=>({x,i})).filter(({x})=>x.county===proof.county&&x.winners?.some(w=>w.town===proof.town&&w.name==='余振瑩'));
 assert.equal(matches.length,1);const {x,i}=matches[0];
 const finalEntry=proof.yearbook_after_entry??proof.subsequent_after_entry??proof.after_entry;
 assert.ok([proof.before_entry,proof.after_entry,proof.subsequent_after_entry,finalEntry].filter(Boolean).some(entry=>JSON.stringify(x)===JSON.stringify(entry)),'refuse later conflicting candidate evidence');
 assert(!a.counties.some(c=>c.county===proof.county&&c.districts.some(d=>d.town===proof.town)));
 a.partial_counties[i]=structuredClone(finalEntry);r.partialTownshipReturns=structuredClone(a.partial_counties);
 const ts=q.tasks.filter(t=>t.county===proof.county&&t.town===proof.town);assert.equal(ts.length,1);const task=ts[0];
 assert(task.partial_archive_indices.includes(i));assert.equal(task.status,'missing_complete_candidate_returns');
 if(!task.known.includes('other_candidate_record'))task.known.push('other_candidate_record');
 task.reviewed_named_candidate_source=report;
 q.evidence_coverage.other_candidate_record=q.tasks.filter(t=>t.known.includes('other_candidate_record')).length;
 const district=council.districts.find(d=>d.county===proof.county&&d.number===7&&d.electorate==='regional');assert.ok(district);
 const checks=proof.council_winner_checks.map(row=>{
  const cs=district.candidates.filter(c=>c[0]===row.number&&c[1]===row.name);assert.equal(cs.length,1);assert.equal(cs[0][5],true);
  return {year:1994,office:'council',county:'台中县',electorate:'regional',kind:'candidate_elected:'+norm(row.name),expected:true,
   contest_id:'1994-council-counties:台中县:regional:第7选举区',ballotNumber:row.number,originalName:row.name,
   label:norm(row.name)+'：太平市志表4-2-24当选姓名一致',source:proof.source_url+'#page='+row.page,report,
   note:'后修地方志只核本地四名当选人，不是第7区全部候选人或全部当选人，不核票数、推荐政党、完整名录或投票日现任。'};
 });
 assert.equal(checks.length,4);const pending=new Map(checks.map(c=>[c.kind,c]));
 e.verifiedChecks=e.verifiedChecks.map(c=>{if(c.report!==report)return c;assert(pending.has(c.kind),'duplicate reviewed check');const value=pending.get(c.kind);pending.delete(c.kind);return value});e.verifiedChecks.push(...pending.values());
 assert.deepEqual(a.counties,archive.counties);
 assert.deepEqual(e.entries,evidence.entries); // Do not promote roster verification.
 for(const k of Object.keys(r).filter(k=>k!=='partialTownshipReturns'))assert.deepEqual(r[k],runtime[k]);
 assert.equal(q.with_candidate_returns,queue.with_candidate_returns);assert.equal(q.missing_complete_candidate_returns,queue.missing_complete_candidate_returns);
 return {archive:a,runtime:r,queue:q,evidence:e};
}
if(require.main===module){
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const inputs=files.map(read),proof=read(report),out=apply(...inputs,proof,read('assets/history-local-1994-council.json'));
 const before=inputs[0].partial_counties.find(x=>x.county===proof.county&&x.winners?.some(w=>w.town===proof.town));
 const oldNames=new Set((before.other_candidates||[]).map(c=>c.name));
 const added=proof.after_entry.other_candidates.filter(c=>!oldNames.has(c.name)).length;
 for(const [index,key] of ['archive','runtime','queue','evidence'].entries()){
  if(key==='queue'){
   const blob=p=>{const b=fs.readFileSync(p);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
   out.queue.base_archive_blob=blob(files[0]);out.queue.runtime_asset_blob=blob(files[1]);
  }
  const s=JSON.stringify(out[key],null,2)+'\n';if(fs.readFileSync(files[index],'utf8')!==s)fs.writeFileSync(files[index],s);
 }
 console.log('TAIPING_GAZETTE '+JSON.stringify({namedCandidates:3,newNames:added,newGender:before.winners[0].gender===null?1:0,newNonIncumbencies:added,newLosingFlags:added,newVotes:0,completeReturnsAdded:0,newCouncilWinnerChecks:4-inputs[3].verifiedChecks.filter(c=>c.report===report).length}));
}
module.exports={apply};
