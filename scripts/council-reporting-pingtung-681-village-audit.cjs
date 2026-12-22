'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const root=path.resolve(__dirname,'..'),src='sources/history-expansion/research/2026-pingtung-council-precincts/';
const dir='reports/research-handoffs/20261222-pingtung-2026-indigenous-villages/';
const expected={plains:{units:223,map:222,held:110,partial:31,combined:32,zero:217},mountain:{units:294,map:293,held:103,partial:29,combined:15,zero:108}};
const csv=(file)=>{const b=fs.readFileSync(path.join(root,file)),[hdr,...rows]=b.toString('utf8').trimEnd().split(/\r?\n/),k=hdr.split(',');return {hash:crypto.createHash('sha256').update(b).digest('hex'),rows:rows.map((l,i)=>{const v=l.split(',');A.equal(v.length,k.length);return {...Object.fromEntries(k.map((x,j)=>[x,v[j]])),line:i+2}})}};
const key=(t,n)=>JSON.stringify([t,n]);
const norm=(t,n)=>t==='林邊鄉'&&n==='崎峰村'?'崎峯村':n;
const parse=r=>Object.fromEntries(r.candidate_votes_by_ballot_number.split(';').map(x=>{let [k,v]=x.split(':');return [k,Number(v)]}));
const counts=rs=>Object.fromEntries(F.map(k=>[k,rs.reduce((n,r)=>n+Number(r[k]),0)]));
const votes=(rs,nums)=>Object.fromEntries(nums.map(k=>[k,rs.reduce((n,r)=>n+(parse(r)[k]??0),0)]));
function audit(read,s,main){
 const b=s.ballot,e=expected[b],scope=read(dir+b+'-scope-sanitized.json'),summary=read(dir+'summary.json')[b];
 A.ok(e);A.deepEqual([s.year,s.office,s.countyCode,s.electionDate,s.coverageScope,s.mapRenderable,s.units.length],[2026,'council','10013','2026-11-28','pt681_'+b+'_disjoint_verified_villages',false,e.units]);
 A.equal(s.acceptance.partialCoverage,true);A.equal(s.acceptance.sourceScopeSha256,scope.sha256);
 const source=csv(src+b+'.csv'),parents=csv(src+'town-crosscheck.csv').rows;
 A.equal(source.rows.length,740);A.equal(source.hash,s.acceptance.sourceCsvSha256);
 const raw=read('assets/village-precincts/2026-council-'+b+'.json').stations.filter(x=>x.countyCode==='10013');
 A.equal(raw.length,740); const station=new Map(raw.map(x=>[x.station,x]));A.equal(station.size,740);
 const regional=read('assets/village-elections/2026-council-regional/10013.json').units;
 const town=new Map(regional.map(x=>[x.townCode.slice(-3),x.townOfficial])),townSimp=new Map(regional.map(x=>[x.townOfficial,x.town]));
 const village=new Map(regional.map(x=>[key(x.townOfficial,norm(x.townOfficial,x.nameOfficial)),x]));
 const active=new Map(),code=new Map();
 for(const [dept,li,name,id,label] of scope.rows){
  A.ok(town.has(dept));A.match(li,/^\d{3}$/);A.match(id,/^\d{4}$/);
  const t=town.get(dept),k=key(t,norm(t,name));if(code.has(k))A.equal(code.get(k),li);code.set(k,li);
  if(!label.includes('不含')){if(!active.has(id))active.set(id,new Set());active.get(id).add(k);}
 }
 const allGroups=new Map(),byContest=new Map(),accepted=new Map(),bad=new Set();
 let held=0,combined=0,zero=0,checks=0;
 const knownGlyph=(x)=>x.replaceAll('\ue02d','廍').replaceAll('\ue008','磘');
 for(const r of source.rows){
  let x=station.get(r.station);A.ok(x);A.equal(x.contestId,r.contest_id);A.equal(x.townOfficial,r.historical_town);
  A.equal(knownGlyph(x.originalVillageLabel),r.reported_scope);
  A.deepEqual(x.statistics,Object.fromEntries(F.map(k=>[k,Number(r[k])])));A.deepEqual(Object.fromEntries(x.votes.map(([,n,v])=>[String(n),v])),parse(r));checks+=F.length+x.votes.length;
  const t=r.historical_town,ck=key(r.contest_id,t);if(!allGroups.has(ck))allGroups.set(ck,[]);allGroups.get(ck).push(r);if(!byContest.has(r.contest_id))byContest.set(r.contest_id,[]);byContest.get(r.contest_id).push(r);
  if(Number(r.registered_voters)===0){zero++;continue;}
  const names=r.reported_scope.split('、').map(n=>key(t,norm(t,n.trim()))).sort(),roster=[...(active.get(r.station)||[])].sort();
  if(JSON.stringify(names)!==JSON.stringify(roster)){held++;for(const k of [...names,...roster])bad.add(k);continue;}
  if(names.length!==1){combined++;for(const k of names)bad.add(k);continue;}
  const [_,n]=JSON.parse(names[0]),id=['2026-11-28',r.contest_id,t,n].join(':');
  if(!accepted.has(id))accepted.set(id,{rows:[],k:names[0],n,t,cid:r.contest_id});accepted.get(id).rows.push(r);
 }
 const partial=[...accepted.values()].filter(x=>bad.has(x.k)).length;for(const [id,r] of accepted)if(bad.has(r.k))accepted.delete(id);
 A.deepEqual([accepted.size,held,combined,zero,partial],[e.units,e.held,e.combined,e.zero,e.partial]);
 A.deepEqual([summary.retainedWholeVillages,summary.withheldPositiveStations,summary.withheldCombinedStations,summary.zeroStationsRetainedInOriginal,summary.withheldPartialVillages],[e.units,e.held,e.combined,e.zero,e.partial]);
 const roster=main.candidacies.filter(c=>byContest.has(c.contest_id)),ids=new Map(roster.map(c=>[key(c.contest_id,c.ballot_number),c.candidacy_id]));
 A.deepEqual(s.candidates.map(c=>[c.id,c.contestId,c.number,c.name,c.party,c.gender,c.incumbent,c.officialElected]).sort(),roster.map(c=>[c.candidacy_id,c.contest_id,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.incumbent_at_election,c.elected_official]).sort());
 const tv=read(dir+b+'-tv-replay.json');A.equal(Object.keys(tv.matched).length,e.units);A.equal(s.provenance.find(x=>x.id==='taiwanvotes').sha256,tv.sha256);
 const seen=new Set(),refs={},geometry=new Map(read('assets/map-villages-current-3.json').map(f=>[f.id,f]));
 for(const u of s.units){
  const a=accepted.get(u.id);A.ok(a&&!seen.has(u.id));seen.add(u.id);const v=village.get(a.k);A.ok(v);
  A.deepEqual([u.contestId,u.townOfficial,u.nameOfficial,u.townCode,u.town,u.name,u.cecVillageId,u.sourceCode,u.unitType,u.boundaryStatus],[a.cid,a.t,a.n,v.townCode,v.town,v.name,code.get(a.k),null,'village','missing']);
  A.deepEqual(u.stationIds,a.rows.map(r=>r.station));A.deepEqual(u.sourceRows,a.rows.map(r=>r.line));A.deepEqual(u.statistics,counts(a.rows));const nums=Object.keys(parse(a.rows[0])).sort((x,y)=>Number(x)-Number(y));const vt=votes(a.rows,nums);
  A.deepEqual(u.votes,nums.map(n=>[ids.get(key(a.cid,n)),vt[n]]));checks+=F.length+nums.length;
  A.deepEqual(Object.fromEntries(Object.entries(tv.matched[u.id]).map(([id,[v,row]])=>{A.ok(Number.isInteger(row)&&row>1);return [id,v]})),Object.fromEntries(u.votes));
  const ref=v.townCode+u.cecVillageId,g=geometry.get(ref);
  const glyph=b==='mountain'&&u.id==='2026-11-28:council:10013:12:新園鄉:瓦磘村'&&ref==='10013170001'&&u.cecVillageId==='001'&&u.nameOfficial==='瓦磘村'&&g?.name==='瓦[磘]村';
  if(g&&g.townId===v.townCode&&g.town===v.town&&(g.name===v.name||glyph))refs[u.id]=[ref,g.name];
 }
 A.equal(seen.size,accepted.size);A.deepEqual(s.scopedReference.unitCodes,refs);A.equal(Object.keys(refs).length,e.map);A.equal(s.scopedReference.electionDayLegalBoundary,false);
 for(const [cid,rs] of byContest){
  const c=main.contests.find(x=>x.contest_id===cid),cr=roster.filter(x=>x.contest_id===cid);A.ok(c&&cr.length);
  A.deepEqual(counts(rs),Object.fromEntries(F.map(k=>[k,c[k]])));A.deepEqual(votes(rs,cr.map(x=>x.ballot_number)),Object.fromEntries(cr.map(x=>[x.ballot_number,x.votes])));checks+=F.length+cr.length;
 }
 for(const [k,rs] of allGroups){
  const [cid,t]=JSON.parse(k),p=parents.find(x=>x.contest_id===cid&&x.historical_town===t);
  A.ok(p);A.deepEqual(counts(rs),Object.fromEntries(F.map(f=>[f,Number(p[f])])));checks+=F.length;
  const cr=roster.filter(x=>x.contest_id===cid),v=votes(rs,cr.map(x=>x.ballot_number));
  for(const c of cr){const rows=main.rows.filter(x=>x.level==='town'&&x.candidateId===c.candidacy_id&&[t,townSimp.get(t)].includes(x.town));A.equal(rows.length,1);A.equal(rows[0].votes,v[c.ballot_number]);checks++}
 }
 return {checks,issues:[]};
}
module.exports={audit};
