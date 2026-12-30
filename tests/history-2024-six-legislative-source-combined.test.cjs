'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),raw=require('../assets/history-legislative-2024.json'),turnout=require('../assets/history-legislative-turnout-2024.json'),evidence=require('../reports/coverage-evidence-v2.json'),metadata=require('../assets/history-legislative-candidates.js')['2024'].candidates;
const islandsPath='sources/history-expansion/research/2024-islands-legislative-four-ballots-source/evidence.json',citiesPath='sources/history-expansion/research/2024-three-cities-legislative-four-ballots-source/evidence.json';
const proofs={[islandsPath]:require('../'+islandsPath),[citiesPath]:require('../'+citiesPath)};
test('combined actual 2024 prepareOptions uses both isolated certified original gates, only six active source checks',async()=>{
 const snap=structuredClone(raw);for(const c of snap.candidacies)if(metadata[c.candidacy_id])[c.gender,c.incumbent_at_election]=metadata[c.candidacy_id];
 const before=structuredClone(snap),old=structuredClone(evidence),calls=[];
 const opts=await C.prepareOptions(snap,'legislative',{turnout,evidence,fetcher:async p=>{calls.push(p);return proofs[p]?{ok:true,json:async()=>proofs[p]}:{ok:false}}});
 const changed=opts.evidence.entries.filter((e,i)=>JSON.stringify(e)!==JSON.stringify(evidence.entries[i]));
 a.deepEqual(changed.map(e=>e.county).sort(),['基隆市','新竹市','嘉义市','澎湖县','金门县','连江县'].sort());a.equal(calls.filter(p=>p===islandsPath).length,1);a.equal(calls.filter(p=>p===citiesPath).length,1);
 for(const e of changed){const prev=evidence.entries.find(r=>r.year===e.year&&r.office===e.office&&r.county===e.county);a.equal(e.sourceVerified,true);a.equal(e.geographyVerified,prev.geographyVerified);a.equal(e.boundaryVerified,prev.boundaryVerified);}
 const m=C.analyze(snap,'legislative',undefined,opts);for(const e of changed){const row=m.counties.find(x=>x.county===e.county);a.equal(row.sourceState,'verified');a.equal(row.status,'core');a.equal(row.verificationSummary.conflicts,0);}
 a.deepEqual(snap,before);a.deepEqual(evidence,old);
});
