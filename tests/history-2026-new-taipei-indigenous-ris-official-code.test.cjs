'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)),p=read('sources/history-expansion/research/2026-new-taipei-indigenous-ris-cec-code/evidence.json'),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const geo=read('assets/village-geography.json'),f=read('assets/village-history/2026-11-26-council-canonical/65000.json');
for(const [i,ballot,n,single,whole,checks,zero,residue] of [[0,'plains',925,975,21,330,42,125],[1,'mountain',850,940,39,300,84,221]])test('New Taipei 2026 '+ballot+' exact village code only, old ballots/maps/parent preserved',()=>{
 const q=p.shards[i],s=read(q.path),o=C.newTaipei2026IndigenousCodesPrior(s);A.equal(q.ballot,ballot);A.ok(o);A.equal(hash(fs.readFileSync(q.path)),q.newSHA256);A.equal(hash(JSON.stringify(o)+q.suffix),q.oldSHA256);A.deepEqual(C.newTaipei2026IndigenousCodesPrior({...s,file:q.path}),o);
 A.equal(C.newTaipei2026IndigenousCodesPrior({...s,file:'wrong'}),null);A.equal(C.newTaipei2026IndigenousCodesPrior({...s,extra:true}),null);
 A.deepEqual(C.validate(s),[]);A.equal(q.accepted.length,n);A.equal(s.units.filter(x=>x.sourceCode).length,n);A.equal(s.units.filter(x=>x.sourceCode===null).length,residue);A.equal(q.held.filter(x=>x.reason==='zero-only').length,zero);
 const accepted=new Map(q.accepted.map(x=>[x.id,x]));A.equal(accepted.size,n);
 for(const u of s.units){const old=o.units.find(x=>x.id===u.id),v=accepted.get(u.id);A.ok(old);if(v){A.equal(u.sourceCode,v.code);A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');A.equal(u.unitType,'village');A.ok(u.statistics.registered_voters>0);A.deepEqual(u.stationIds,v.rows.map(r=>r.station));for(const st of v.rows)if(st.statistics.registered_voters)A.deepEqual(st.cecRows,[[u.townOfficial,u.nameOfficial,v.cecTown,v.cecVillage,u.nameOfficial]])}else A.deepEqual(u,old);}
 const m=C.shardReferenceMatches(s,f),mo=C.shardReferenceMatches(o,f),groups=C.shardCombinedReferences(s,f),oldGroups=C.shardCombinedReferences(o,f),plan=C.shardGeometrySelection(geo,s),op=C.shardGeometrySelection(geo,o);A.deepEqual(m,mo);A.equal(m.size,single);A.deepEqual(groups,oldGroups);A.equal(groups.size,whole);A.deepEqual(plan,op);A.equal(plan.exactElectionDayBoundary,false);
 const loc=C.displayLocations(s,plan,f,m,groups,geo),oldLoc=C.displayLocations(o,op,f,mo,oldGroups,geo);A.deepEqual(loc,oldLoc);A.equal(loc.size,0);
 if(ballot==='plains')A.equal(m.get('2026-11-28:council:65000:12:瑞芳區:濓新里').id,'65000120027');
 A.deepEqual(R.reconcile(s),{checks,issues:[]});A.deepEqual(R.reconcile(s),R.reconcile(o));const v=V.evaluate({...s,file:q.path},{issues:[]},[],[]),w=V.evaluate({...o,file:q.path},{issues:[]},[],[]);A.equal(v.missingCodes,w.missingCodes-n);A.deepEqual({...v,missingCodes:w.missingCodes},w);
 for(const change of [u=>u.sourceCode='65000999999',u=>u.votes[0][1]++,u=>u.stationIds[0]='9999',u=>u.sourceCodeEvidence.risMonths[0]='11508']){const z=structuredClone(s);change(z.units.find(u=>u.sourceCode));A.equal(C.newTaipei2026IndigenousCodesPrior(z),null);}
 for(const h of q.held){const u=s.units.find(x=>x.id===h.id);A.ok(u&&u.sourceCode===null);}
});
