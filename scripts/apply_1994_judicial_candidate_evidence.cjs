'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ap='sources/history-1994-township.json',rp='assets/history-local-1994.json',qp='reports/1994-township-backfill-queue.json',pp='reports/1994-judicial-candidate-evidence-20261202.json';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const blob=p=>{const b=fs.readFileSync(p);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const a=read(ap),r=read(rp),q=read(qp),p=read(pp),before=structuredClone(a),rb=structuredClone(r);
assert.deepEqual(a.partial_counties,r.partialTownshipReturns);
const t=p.township,m=a.partial_counties.map((x,i)=>({x,i})).filter(({x})=>x.county===t.county&&x.winners?.some(w=>w.town===t.town&&w.name===t.existing_winner));
assert.equal(m.length,1);const {x,i}=m[0];assert.equal(x.election_date,t.election_date);assert(!a.counties.some(c=>c.county===t.county&&c.districts.some(d=>d.town===t.town)));
assert(!x.other_candidates?.some(c=>c.town===t.town));
x.other_candidates=[...(x.other_candidates||[]),...t.new_campaign_candidate_names.map(name=>({town:t.town,name,candidate_stage:'campaign_documented_final_ballot_unverified',elected:null,votes:null,ballot_number:null,party_recommendation:null,gender:null,incumbent_at_election:null,source_url:t.source_url,source_locator:t.source_locator,evidence_note:t.limitation}))];
x.candidate_roster_complete=false;x.individual_votes_complete=false;
const tasks=q.tasks.filter(z=>z.county===t.county&&z.town===t.town);assert.equal(tasks.length,1);assert(tasks[0].partial_archive_indices.includes(i));
assert(!tasks[0].known.includes('other_candidate_record'));tasks[0].known.push('other_candidate_record');tasks[0].reviewed_campaign_candidate_source=pp;q.evidence_coverage.other_candidate_record=q.tasks.filter(z=>z.known.includes('other_candidate_record')).length;
r.partialTownshipReturns=structuredClone(a.partial_counties);assert.deepEqual(a.counties,before.counties);for(const k of Object.keys(r).filter(k=>k!=='partialTownshipReturns'))assert.deepEqual(r[k],rb[k]);assert.equal(a.partial_counties.length,before.partial_counties.length);
const d=read('assets/history-local-1994-council.json').districts.filter(d=>d.county===p.council.county&&d.number===p.council.district_number);assert.equal(d.length,1);assert.equal(d[0].candidates.length,11);const diffs=p.council.transcription.filter(([n,name])=>!d[0].candidates.some(c=>c[0]===n&&c[1]===name));assert.deepEqual(diffs,[[10,'黃錦燕']]);assert.equal(d[0].candidates.find(c=>c[0]===10)[1],'李黃錦燕');
write(ap,a);write(rp,r);q.base_archive_blob=blob(ap);q.runtime_asset_blob=blob(rp);write(qp,q);assert.deepEqual(read(ap).partial_counties,read(rp).partialTownshipReturns);
for(const [file,old,newer] of [['history-local.js',"year===1994?'68'","year===1994?'69'"],['history-2022.js',"normCandidate(candidate.name),'未当选'","normCandidate(candidate.name),candidate.elected===false?'未当选':'参选记载（最终票表待核）'"],['history-loader.js','20261202-partial-town-incumbency1','20261202-judicial-candidates1'],['history-loader.js','20261202-partial-lead-render1','20261202-judicial-candidates1'],['index.html','history-loader.js?v=20261202-partial-town-incumbency1','history-loader.js?v=20261202-judicial-candidates1'],['map-v60.html','history-loader.js?v=20261202-partial-town-incumbency1','history-loader.js?v=20261202-judicial-candidates1']]){const s=fs.readFileSync(file,'utf8');assert.equal(s.split(old).length,2,file);fs.writeFileSync(file,s.replace(old,newer));}
console.log('NEW_CAMPAIGN_CANDIDATE_NAMES=2; EXACT_INDEPENDENT_NAME_BALLOT_MATCHES=10; NAME_VARIANTS=1; NEW_FULL_RETURNS=0; NEW_VOTES=0');
