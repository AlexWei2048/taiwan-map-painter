const fs=require('fs'),z=require('zlib'),A=require('assert/strict'),{createHash}=require('crypto');
const r=p=>JSON.parse(fs.readFileSync(p)); const archive=fs.readFileSync(process.argv[2]); A.equal(createHash('sha256').update(archive).digest('hex'),'d184797c6a23a551ee57cea7e7e8f55f36c66a1310ccee4b8f848bef4d6f39ea');const raw=JSON.parse(z.gunzipSync(archive));
const controls=r('assets/history-2026.json');
const eq=(a,b)=>JSON.stringify(Object.entries(a).sort())===JSON.stringify(Object.entries(b).sort());
const key=(c,t,n)=>JSON.stringify([c,t,n]);
const valid=(s)=>s && ['registered_voters','ballots_cast','valid_votes','invalid_votes'].every(f=>Number.isInteger(s[f])&&s[f]>=0)&&s.valid_votes+s.invalid_votes===s.ballots_cast&&s.ballots_cast<=s.registered_voters;
let summaries=[];
for (const ballot of ['plains','mountain']){
const o=r('assets/village-precincts/2026-council-reporting-10014-'+ballot+'.json');
let pending=[], pass=[], lookup=new Map(), stations=new Set(), parent=new Map();for(const v of o.units){
 const k=key(v.contestId,v.townOfficial,v.originalMembers);
 A.ok(!lookup.has(k)); lookup.set(k,v); 
 for(const src of v.stationEvidence){const id=v.contestId+':'+src.station;A.ok(!stations.has(id));stations.add(id)}
}
for(const u of raw.filter(x=>x.electorate===ballot)){
 for(const [id,v] of Object.entries(u.candidateVotes))parent.set(id,(parent.get(id)||0)+v);
 const src=lookup.get(key(u.contestId,u.town,u.memberVillages));
 const reason=!src?'missing_exact_group':(src.scopeType!=='original_single_village_reporting_unit'||u.unit!=='village'||u.officialVillageCodes.length!==1)?'scope':!eq(u.candidateVotes,src.candidateVotesControlOnly)?'vote_diff':!valid(src.statisticsAfter)?'bad_stats':Object.values(u.candidateVotes).reduce((a,b)=>a+b,0)!==src.statisticsAfter.valid_votes?'valid_vote_mismatch':null;
 if(reason)pending.push({reason,contestId:u.contestId,town:u.town,members:u.memberVillages,votes:u.candidateVotes});
 else pass.push({vote:u,reporting:src});
}
const mismatch=[...parent].filter(([id,v])=>controls.candidacies.find(x=>x.candidacy_id===id)?.votes!==v);A.deepEqual(mismatch,[]);
summaries.push({ballot,accepted:pass,pending,parents:[...parent],formalReporting:o.units.length,sourceRows:raw.filter(x=>x.electorate===ballot).length});
console.log(ballot,pass.length,pass.reduce((n,x)=>n+Object.keys(x.vote.candidateVotes).length,0),pending.map(p=>[p.reason,p.contestId,p.town,p.members,p.votes]),'parentChecks',parent.size)
}
fs.writeFileSync(process.argv[3],JSON.stringify(summaries));
