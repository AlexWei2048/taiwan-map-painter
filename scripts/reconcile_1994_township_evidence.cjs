'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const paths={archive:'sources/history-1994-township.json',runtime:'assets/history-local-1994.json',queue:'reports/1994-township-backfill-queue.json',report:'reports/1994-township-evidence-reconciliation-20261202.json'};
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=p=>{const b=fs.readFileSync(p);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const target={county:'苗栗縣',town:'獅潭鄉',name:'黃國光'};
const keys=['winners','unverified_winners','profiles','other_candidates'];
const matches=(r,k,t)=>(r[k]||[]).filter(w=>w.town===t.town);
const profileComplete=p=>['registered_voters','ballots_cast','valid_votes','invalid_votes'].every(k=>Number.isSafeInteger(p[k])&&p[k]>=0)&&p.registered_voters>=p.ballots_cast&&p.ballots_cast===p.valid_votes+p.invalid_votes;
function reconcile(archive,runtime,queue){
 assert.deepEqual(archive.partial_counties,runtime.partialTownshipReturns);
 const n=structuredClone({archive,runtime,queue}),records=n.archive.partial_counties;
 const leads=records.flatMap((r,i)=>r.county===target.county&&matches(r,'unverified_winners',target).some(w=>w.name===target.name)?[i]:[]);
 const duplicates=records.flatMap((r,i)=>r.county===target.county&&matches(r,'winners',target).some(w=>w.name===target.name)?[i]:[]);
 assert.equal(leads.length,1);
 let originalRecords=null;
 if(duplicates.length){
  assert.equal(duplicates.length,1);
  const a=records[leads[0]],b=records[duplicates[0]];
  assert.equal(a.supplement_type,'unverified_roster_lead');
  assert.equal(b.evidence_tier,'secondary_term_roster_only');
  assert.equal(decodeURI(a.source_url),decodeURI(b.source_url));
  assert.equal(b.winners.length,1);assert.equal(b.winners[0].incumbent_at_election,true);
  assert.equal(b.winners[0].incumbent_method,'historical_successive_term_roster_inference');
  assert.equal(b.winners[0].votes,null);assert.equal(b.winners[0].party_recommendation,null);assert.equal(b.winners[0].ballot_number,null);
  assert(!b.profiles&&!b.other_candidates&&!b.county_summary);
  originalRecords=[{index:leads[0],record:structuredClone(a)},{index:duplicates[0],record:structuredClone(b)}];
  a.source_locator+=' 同一維基名錄重複記錄已合併；相鄰任期推定不作投票日現任證據。';
  a.superseded_duplicate_evidence={source:'reports/1994-township-evidence-reconciliation-20261202.json',original_index:duplicates[0],reason:'同一來源，不是獨立核驗'};
  records.splice(duplicates[0],1);
 }else assert(records[leads[0]].superseded_duplicate_evidence,'missing original duplicate and reconciliation marker');
 n.runtime.partialTownshipReturns=structuredClone(records);
 const changes=[];let semanticIndexChanges=0;
 // Compare record identities rather than shifted array offsets alone.
 const oldRecords=archive.partial_counties;
 for(const t of n.queue.tasks){
  const old=queue.tasks.find(q=>q.county===t.county&&q.town===t.town);
  assert(old);
  const selected=records.flatMap((r,i)=>r.county===t.county&&keys.some(k=>matches(r,k,t).length)?[i]:[]);
  const superseded=records.flatMap((r,i)=>r.county===t.county&&matches(r,'superseded_winner_records',t).length?[i]:[]);
  const evidence=selected.map(i=>records[i]);
  const get=k=>evidence.flatMap(r=>matches(r,k,t));
  const w=get('winners'),p=get('profiles');
  const flags={winner_record:w.length>0,unverified_winner_lead:get('unverified_winners').length>0,profile_record:p.length>0,complete_turnout_profile:p.some(profileComplete),candidate_count:p.some(p=>Number.isSafeInteger(p.candidate_count)&&p.candidate_count>0),winner_vote_record:w.some(w=>Number.isSafeInteger(w.votes)&&w.votes>=0),other_candidate_record:get('other_candidates').length>0};
  // These flags describe evidence present, not independently certified complete returns.
  const known=t.known.filter(k=>!(k in flags)||flags[k]);
  for(const [k,v] of Object.entries(flags))if(v&&!known.includes(k))known.push(k);
  t.known=known;t.partial_archive_indices=selected;
  if(superseded.length)t.superseded_archive_indices=superseded;
  const oldEvidence=(old.partial_archive_indices||[]).map(i=>oldRecords[i]);
  const same=JSON.stringify(oldEvidence)===JSON.stringify(evidence);
  // Pure reindexing after removal does not count as a new evidence-link repair.
  if(!same)semanticIndexChanges++;
  const added=known.filter(k=>!old.known.includes(k)),removed=old.known.filter(k=>!known.includes(k));
  if(added.length||removed.length||!same)changes.push({county:t.county,town:t.town,added,removed,old_indices:old.partial_archive_indices,new_indices:selected,superseded_indices:superseded});
 }
 n.queue.evidence_coverage={};for(const t of n.queue.tasks)for(const k of t.known)n.queue.evidence_coverage[k]=(n.queue.evidence_coverage[k]||0)+1;
 assert.equal(n.queue.tasks.length,queue.tasks.length);
 assert.equal(n.queue.with_candidate_returns,queue.with_candidate_returns);
 assert.equal(n.queue.missing_complete_candidate_returns,queue.missing_complete_candidate_returns);
 assert.deepEqual(n.archive.counties,archive.counties);
 for(const k of Object.keys(runtime).filter(k=>k!=='partialTownshipReturns'))assert.deepEqual(n.runtime[k],runtime[k]);
 return {...n,originalRecords,changes,semanticIndexChanges};
}
if(require.main===module){
 const a=read(paths.archive),r=read(paths.runtime),q=read(paths.queue),n=reconcile(a,r,q);
 if(!n.originalRecords){assert.deepEqual(n.archive,a);assert.deepEqual(n.runtime,r);assert.deepEqual(n.queue,q);console.log('Already reconciled; no changes');process.exit(0)}
 assert.equal(n.archive.partial_counties.length,a.partial_counties.length-1);
 const report={checked:'2026-12-02',scope:'1994 township partial evidence and queue only',originalRecords:n.originalRecords,sourceResearch:[{url:'https://zh.wikipedia.org/wiki/獅潭鄉',result:'第11、12任同名；非獨立當屆選舉資料'},{url:'https://twlld.nmth.gov.tw/literal-detail/606/8/1',result:'1994年苗栗文獻第9期頁27有當選人票數表目錄，原頁尚未取得'},{url:'https://tm.ncl.edu.tw/article?u=017_098_0000848456',result:'獅潭鄉志條目，原文無法讀取'}],archiveCountBefore:a.partial_counties.length,archiveCountAfter:n.archive.partial_counties.length,queueCount:n.queue.tasks.length,semanticIndexChanges:n.semanticIndexChanges,changes:n.changes,coverageBefore:q.evidence_coverage,coverageAfter:n.queue.evidence_coverage,completeReturnsAdded:0,newVoteValues:0,unchangedCompleteReturns:true};
 write(paths.archive,n.archive);write(paths.runtime,n.runtime);
 n.queue.base_archive_blob=hash(paths.archive);n.queue.runtime_asset_blob=hash(paths.runtime);
 n.queue.evidence_reconciliation_report=paths.report;
 write(paths.queue,n.queue);write(paths.report,report);
 console.log('EVIDENCE_RECONCILIATION '+JSON.stringify({archiveCountBefore:report.archiveCountBefore,archiveCountAfter:report.archiveCountAfter,queueCount:report.queueCount,semanticIndexChanges:report.semanticIndexChanges,changedTasks:report.changes.length,before:report.coverageBefore,after:report.coverageAfter}));
}
module.exports={reconcile};
