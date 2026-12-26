'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),read=p=>require('../'+p),raw=read('assets/village-elections/1994-township-regional/10014.json'),ui=fs.readFileSync('history-villages.js','utf8');
const block=ui.slice(ui.indexOf('const TOWNSHIP_UNKNOWN_PARTY='),ui.indexOf('function download('));
const setup=(shard=structuredClone(raw),state={metric:'party',metricExplicit:false,party:'',candidate:''},units=shard.units,office='township')=>{
 const loaded={d:{office,ballot:'regional'},candidates:new Map(shard.candidates.map(c=>[c.id,c]))};
 const api=new Function('C','loaded','state','filtered','villageDualLeadingMetrics','regionalLegislativeCandidateScope','let singleRegionalContest=false;'+block+';return {results,unknownTownshipCandidateScope,townshipLeadingMetric,townshipLeadingSummary};')(C,loaded,state,()=>units,()=>office==='council',()=>false);
 return {api,state,loaded,shard};
};
test('1994 Lanyu defaults to distinct non-party candidate leaders, 2/2 and actual votes; four original shapes retained',()=>{
 const before=JSON.stringify(raw),{api,state}=setup(),rs=api.results(),scope=state.unknownTownshipScope;
 A.equal(state.metric,'candidateLead');A.equal(state.basis,'candidate');A.equal(scope.allUnknown,true);A.equal(new Set(Object.values(scope.colors)).size,2);
 A.deepEqual(rs.map(r=>[r.unit.name,r.chosen.name,r.chosen.votes]),[['椰油村','廖班佳',242],['红头村','廖班佳',159],['东清村','谢朱明',181],['朗岛村','谢朱明',126]]);
 const summary=api.townshipLeadingSummary(rs,scope,state.metric);A.deepEqual(summary.parties.map(x=>[x.votes,x.leading,x.leadingShare]),[[676,2,50],[507,2,50]]);
 A.ok(Math.abs(summary.parties[0].share-676/1183*100)<1e-10);A.ok(Math.abs(summary.parties[1].share-507/1183*100)<1e-10);
 A.deepEqual(rs.map(r=>api.townshipLeadingMetric(r,state.metric,scope).candidateId),[raw.candidates[1].id,raw.candidates[1].id,raw.candidates[0].id,raw.candidates[0].id]);
 const plan=C.shardGeometrySelection(read('assets/village-geography.json'),raw);A.equal(plan.exactElectionDayBoundary,false);A.equal(C.shardReferenceMatches(raw,plan.files.flatMap(read)).size,4);A.equal(JSON.stringify(raw),before);
});
test('explicit party mode with unknown positive votes never reports a party leader or fabricates affiliation',()=>{
 const {api,state}=setup(structuredClone(raw),{metric:'party',metricExplicit:true,party:'',candidate:''}),rs=api.results(),scope=state.unknownTownshipScope;
 A.equal(state.metric,'party');A.ok(rs.every(r=>api.townshipLeadingMetric(r,state.metric,scope).status==='party-unknown'));
 const vs=api.townshipLeadingSummary(rs,scope,state.metric);A.equal(vs.pending,4);A.deepEqual(vs.parties.map(p=>[p.party,p.votes,p.share,p.leading,p.leadingShare]),[['政党资料缺失（未核合计）',1183,100,null,null]]);
 A.ok(raw.candidates.every(c=>c.party==='政党资料缺失'));
});
test('known, mixed, zero unknown, tied candidates and cross-contest scopes stay distinct',()=>{
 const known=structuredClone(raw);known.candidates[0].party='无党籍';known.candidates[1].party='中国国民党';
 let {api,state}=setup(known),rs=api.results();A.equal(state.metric,'party');A.equal(state.unknownTownshipScope,null);A.deepEqual(rs.map(r=>api.townshipLeadingMetric(r,state.metric,null)),rs.map(r=>C.mapMetric(r,'party')));
 const mixed=structuredClone(raw);mixed.candidates[1].party='中国国民党';
 ({api,state}=setup(mixed));rs=api.results();A.equal(state.metric,'party');A.equal(state.unknownTownshipScope.allUnknown,false);A.ok(rs.every(r=>api.townshipLeadingMetric(r,state.metric,state.unknownTownshipScope).status==='party-unknown'));
 const zero=structuredClone(mixed),u=zero.units[0];u.votes[1][1]+=u.votes[0][1];u.votes[0][1]=0;zero.units=[u];
 ({api,state}=setup(zero));rs=api.results();A.deepEqual(api.townshipLeadingMetric(rs[0],state.metric,state.unknownTownshipScope),C.mapMetric(rs[0],'party'));A.equal(rs[0].chosen.party,'中国国民党');
 const vs=api.townshipLeadingSummary(rs,state.unknownTownshipScope,state.metric);A.equal(vs.pending,0);A.equal(vs.parties.find(p=>p.party==='中国国民党').leading,1);
 const tied=structuredClone(raw);tied.units=[tied.units[0]];tied.units[0].votes.forEach(v=>v[1]=144);
 ({api,state}=setup(tied));rs=api.results();A.equal(rs[0].status,'tie');A.deepEqual(api.townshipLeadingMetric(rs[0],state.metric,state.unknownTownshipScope).ties,tied.candidates.map(c=>c.id));
 const empty=structuredClone(raw);empty.units=[empty.units[0]];empty.units[0].votes.forEach(v=>v[1]=0);Object.assign(empty.units[0].statistics,{valid_votes:0,invalid_votes:0,ballots_cast:0});
 ({api,state}=setup(empty));rs=api.results();A.equal(api.townshipLeadingMetric(rs[0],state.metric,state.unknownTownshipScope).status,'zero-votes');
 const cross=structuredClone(raw);cross.units[1].contestId='other-township-contest';
 ({api,state}=setup(cross,{metric:'candidateLead',metricExplicit:true,party:'',candidate:''}));api.results();A.equal(state.unknownTownshipScope,null);A.equal(state.metric,'party');
 ({api,state}=setup(raw,{metric:'party',metricExplicit:false,party:'',candidate:''},raw.units,'council'));api.results();A.equal(state.unknownTownshipScope,null);
});

test('2026 Kaohsiung official #803 mountain and plains old party/candidate metrics and map scopes remain unchanged',()=>{
 const registry=read('assets/village-geography.json'),features=read('assets/village-history/2026-11-26-council-canonical/64000.json');
 for(const [ballot,n,combined]of [['mountain',787,40],['plains',781,34]]){
  const shard=read('assets/village-elections/2026-council-'+ballot+'/64000.json'),plan=C.shardGeometrySelection(registry,shard);
  A.deepEqual(plan.files,['assets/village-history/2026-11-26-council-canonical/64000.json']);A.equal(plan.exactElectionDayBoundary,false);
  A.equal(shard.units.length,n);A.equal(C.shardReferenceMatches(shard,features).size,747);A.equal(C.shardCombinedReferences(shard,features).size,combined);
  const original=JSON.stringify(shard);
  for(const metric of ['party','candidate','share','votes','turnout','validRate']){
   const {api,state,loaded}=setup(shard,{metric,metricExplicit:true,party:'',candidate:''},shard.units,'council');
   const rs=api.results(),basis=metric==='candidate'?'candidate':'party',mapMetric=['party','candidate'].includes(metric)?'party':metric;
   A.equal(state.unknownTownshipScope,null);A.equal(state.basis,basis);A.equal(state.metric,metric);
   A.deepEqual(rs,shard.units.map(u=>C.result(u,loaded.candidates,{basis,candidate:'',party:''})));
   A.deepEqual(rs.map(r=>api.townshipLeadingMetric(r,metric,null)),rs.map(r=>C.mapMetric(r,mapMetric)));
  }
  A.equal(JSON.stringify(shard),original);
 }
});
