'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const cfg={
 '10007-plains':{marker:'fifteenWholeGroup',proof:'reports/research-handoffs/20270101-changhua-783-fifteen-whole-groups/proof.json',source:'20270101-changhua-783-fifteen-whole-groups',count:5,archive:['2624695f2863a60853088b95','7285e7e9d6e428b3828c12bc','90789ff36670ba8bba264998','788f98a39593a36771efd56c','12419a8631e0084adf63f901']},
 '10007-mountain':{marker:'fifteenWholeGroup',proof:'reports/research-handoffs/20270101-changhua-783-fifteen-whole-groups/proof.json',source:'20270101-changhua-783-fifteen-whole-groups',count:10,archive:['0dac8433a1741eed6fcac06b','8d62d70265295ef210e95c8a','fce3af2ba25784b756368b6f','a43f45072a8167d7aef1f6dd','5a4b1fe50b764f417b410569','4d512c3354d5979df3f3a649','800cf856c29b1567ad89b702','8e84cf8b82c11e189d2d5375','8a9611fb6f8610e22a935e98','2a9e8b7ab36c155d4a9c3ce4']},
 '10002-mountain':{marker:'threeRemainingGroup',proof:'reports/research-handoffs/20270101-yilan-807-three-whole-groups/proof.json',source:'20270101-yilan-807-three-whole-groups',count:3,archive:['e34a2614a7bf97e260d6aa69','b2da5fa32c5896045265ce08','460b3dd1a76baedbd284cccc','eead3f33f2a80cee739d0af4']}
};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),sort=x=>[...x].sort(),raw=p=>fs.readFileSync(path.resolve(__dirname,'..',p)),fields=s=>Object.fromEntries(K.map(k=>[k,s[k]])),pairs=v=>Object.fromEntries(v.map(z=>[z[0],z.length===4?z[2]:z[1]]));
function sums(rows,statsField,voteField){const ss=Object.fromEntries(K.map(k=>[k,0])),vs={};for(const r of rows){for(const k of K)ss[k]+=r[statsField][k];for(const [id,n] of Object.entries(r[voteField]))vs[id]=(vs[id]??0)+n;}return [ss,vs]}
function check(read,s,main){
 // The only admissible post-source Changhua code variation has exact current and inverse hashes.
 s=require('../history-village-core.js').changhua2026OfficialCodesPrior(s)??s;
 const expectedFile='assets/village-elections/2026-council-'+s.ballot+'/'+s.countyCode+'.json';
 if(Object.hasOwn(s,'file')){A.equal(s.file,expectedFile);s={...s};delete s.file;}

 const c=cfg[s.countyCode+'-'+s.ballot];if(!c)return {base:s,rows:[],archiveRows:0,checks:0};
 const has=s.acceptance?.[c.marker+'Evidence']!==undefined||s.units.some(u=>u.sourceId===c.source);if(!has)return {base:s,rows:[],archiveRows:0,checks:0};
 A.deepEqual([s.year,s.electionDate,s.nature,s.office,s.acceptance[c.marker+'Evidence'],s.acceptance[c.marker+'Rows']],[2026,'2026-11-28','regular','council',c.proof,c.count]);
 const p=read(c.proof),rr=s.countyCode==='10007'?p.rows[s.ballot]:p.rows;A.equal(rr.length,c.count);
 const ids=new Set(rr.map(q=>q.unit.id));A.equal(ids.size,c.count);
 const base={...s,units:s.units.filter(u=>!ids.has(u.id)),acceptance:{...s.acceptance},wholeGroupReference2026:{...s.wholeGroupReference2026,unitCodes:Object.fromEntries(Object.entries(s.wholeGroupReference2026.unitCodes).filter(([id])=>!ids.has(id)))}};
 delete base.acceptance[c.marker+'Evidence'];delete base.acceptance[c.marker+'Rows'];
 const baseline=s.countyCode==='10007'?p.oldFormalCanonicalSha256[s.ballot]:p.oldFormalCanonicalSha256;
 A.equal(hash(Buffer.from(JSON.stringify(base,null,2)+'\n')),baseline);A.equal(s.units.length,base.units.length+c.count);A.equal(s.wholeGroupReference2026.electionDayLegalBoundary,false);
 const archived=read(s.countyCode==='10007'?'assets/village-precincts/2026-council-reporting-10007-'+s.ballot+'-783-glyph-expanded.json':'assets/village-precincts/2026-council-reporting-10002-mountain-807-original-expanded.json').units;
 const prior=new Set(base.units.flatMap(u=>u.stationIds??[])),membersSeen=new Set(base.units.flatMap(u=>(u.printedVillageLabels??u.nameOfficial.split('、')).map(n=>u.townOfficial+'|'+n))),usedArchive=new Set(),used=new Set(),codeSeen=new Set([...Object.values(base.scopedReference.unitCodes).map(x=>x[0]),...Object.values(base.wholeGroupReference2026.unitCodes).flatMap(x=>x.map(z=>z[0]))]);
 const control=s.countyCode==='10007'?read('assets/village-precincts/2026-council-'+s.ballot+'.json').stations.filter(z=>z.countyCode==='10007'):read('sources/villages/2026-council-reporting-control-919-920.json').contests.filter(z=>z.countyCode==='10002'&&z.ballot==='mountain').flatMap(z=>z.rows);
 const by=new Map(control.map(z=>[z.contestId+':'+z.station,z]));let checks=0;
 for(const q of rr){
  const u=s.units.find(z=>z.id===q.unit.id);A.ok(u);A.deepEqual(u,q.unit);A.deepEqual([u.sourceId,u.unitType,u.sourceCode,u.boundaryStatus],[c.source,'combined',null,'missing']);A.deepEqual(s.wholeGroupReference2026.unitCodes[u.id],q.referenceMembers);
  for(const n of u.printedVillageLabels){const z=u.townOfficial+'|'+n;A.ok(!membersSeen.has(z));membersSeen.add(z)}
  for(const z of q.referenceMembers){A.ok(!codeSeen.has(z[0]));codeSeen.add(z[0])}
  const st=q.allOriginalStations,positive=st.filter(z=>z.statistics.registered_voters>0);
  A.deepEqual(sort(positive.map(z=>z.station)),sort(u.stationIds));A.deepEqual(sort(q.zeroOutside.map(z=>z.station)),sort(st.filter(z=>!z.statistics.registered_voters).map(z=>z.station)));
  const [ss,vs]=sums(st,'statistics','candidateVotes');A.deepEqual(ss,u.statistics);A.deepEqual(vs,Object.fromEntries(u.votes));A.deepEqual(vs,q.originalTaiwanVotes.candidateVotes);A.deepEqual(ss,q.originalTaiwanVotes.fullyMappedStatistics??q.originalTaiwanVotes.statistics);
  for(const z of st){
   A.ok(!prior.has(z.station)&&!used.has(z.station));used.add(z.station);const a=by.get(u.contestId+':'+z.station);A.ok(a);
   A.deepEqual(fields(a.statistics),fields(z.statistics));A.deepEqual(Array.isArray(a.votes)?pairs(a.votes):a.votes,z.candidateVotes);A.equal(a.townOfficial??a.town,u.townOfficial);
   if(!z.statistics.registered_voters)A.ok(Object.values(z.statistics).every(v=>v===0)&&Object.values(z.candidateVotes).every(v=>v===0));checks+=K.length+u.votes.length;
  }
  const positiveSet=new Set(u.stationIds),rows=archived.filter(z=>z.stationEvidence.some(e=>positiveSet.has(e.station)));
  A.ok(rows.length>0);for(const a of rows){A.ok(c.archive.includes(a.reportingKey)&&!usedArchive.has(a.reportingKey));usedArchive.add(a.reportingKey);A.ok(a.stationEvidence.every(e=>positiveSet.has(e.station)))}
  const [as,av]=sums(rows,'statisticsAfter','candidateVotesControlOnly');A.deepEqual(as,u.statistics);A.deepEqual(av,Object.fromEntries(u.votes));A.deepEqual(sort(rows.flatMap(a=>a.stationEvidence.map(e=>e.station))),sort(u.stationIds));
  checks+=K.length+u.votes.length;
 }
 A.deepEqual(sort(usedArchive),sort(c.archive));
 if(main)for(const u of rr.map(q=>q.unit)){const contest=main.contests.find(z=>z.contest_id===u.contestId),rows=s.units.filter(z=>z.contestId===u.contestId);A.ok(contest);for(const k of K)A.ok(rows.reduce((n,z)=>n+z.statistics[k],0)<=contest[k]);for(const z of main.candidacies.filter(z=>z.contest_id===u.contestId))A.ok(rows.reduce((n,u)=>n+(new Map(u.votes).get(z.candidacy_id)??0),0)<=z.votes);}
 return {base,rows:rr.map(q=>q.unit),archiveRows:usedArchive.size,checks};
}
module.exports={check};
