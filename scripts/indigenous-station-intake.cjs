'use strict';
// Archived CEC station rows only: preserve vote grain, source rows/pages, no village assignment.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..'),F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const PREFIX='assets/village-precincts/',SRC='sources/history-expansion/research/2026-indigenous-11-district-intake/',manifestFile=PREFIX+'2026-council-indigenous-11-district-intake.json';
const hashes={four:'5a3720ea2102ad9170b980f011dbd6ae621c6e935b09bd38a11382c4539622d9',yunlin:'72ce3545995b817439748cb7d74d30847def6052b4e87024a272589e3b8f4b56',d13:'7cff05878bc949534a5ad5dd434ca1a468059323ae1d51f429d2ca22dc706485'};
const sourceHeads={873:'284f0e4dad8af4afcd24830d82387af3abb6393e',777:'6afd299f2729b83686d532fa6356cc22db15bd2c'};
const digest=b=>crypto.createHash('sha256').update(b).digest('hex'),bytes=p=>fs.readFileSync(path.join(ROOT,p)),json=p=>JSON.parse(bytes(p)),serialize=x=>JSON.stringify(x)+'\n';
const add=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
const expected={'10004:plains':[492,984],'10004:mountain':[492,2174],'10008:plains':[496,992],'10008:mountain':[496,1000],'10010:mountain':[540,540],'10017:plains':[288,576],'10017:mountain':[288,1152],'10009:plains':[638,1914],'10009:mountain':[638,2552]};
function derive(read){
 const raw=Object.fromEntries(Object.entries(hashes).map(([name,hash])=>{const b=zlib.gunzipSync(bytes(SRC+name+'.json.gz'));assert.equal(digest(b),hash,name);return [name,JSON.parse(b)]}));
 const history=read('assets/history-2026.json'),roster=new Map(history.candidacies.map(c=>[c.candidacy_id,c])),contests=new Map(history.contests.map(c=>[c.contest_id,c]));
 const old=new Set(),seen=new Set(),stats=new Map(),votes=new Map(),groups=new Map();let composite=0;
 for(const ballot of ['plains','mountain'])for(const s of read(PREFIX+'2026-council-'+ballot+'.json').stations)old.add(s.contestId+'|'+s.station);
 const inputs=[];
 for(const [district,rows] of Object.entries(raw.four.stationsByDistrict)){
  const county=district.split(':')[0],m=raw.four.source.workbooks[county];
  for(const s of rows)inputs.push({s,source:{type:'cec_xls',url:raw.four.source.url,archiveSha256:raw.four.source.sha256,member:m.member,sha256:m.memberSha256,researchPR:873,sourceHead:sourceHeads[873]},origin:'four'});
 }
 for(const rows of Object.values(raw.yunlin.stationsByBallot))for(const s of rows)inputs.push({s,source:{type:'cec_pdf',url:raw.yunlin.source.pdf,sha256:raw.yunlin.source.sha256,table:raw.yunlin.source.table,researchPR:873,sourceHead:sourceHeads[873]},origin:'yunlin'});
 for(const s of raw.d13.stations)inputs.push({s,source:{type:'cec_xls',url:raw.d13.source.url,archiveSha256:raw.d13.source.sha256,member:raw.d13.source.member,sha256:raw.d13.source.memberSha256,researchPR:777,sourceHead:sourceHeads[777]},origin:'d13'});
 for(const {s,source,origin} of inputs){
  const c=contests.get(s.contestId);assert.ok(c&&['plains','mountain'].includes(c.electorate));assert.equal(s.countyCode,s.contestId.split(':')[1]);
  const key=s.contestId+'|'+s.station;assert.ok(/^\d{4}$/.test(s.station)&&!old.has(key)&&!seen.has(key),key);seen.add(key);
  assert.equal(s.unitId,null);assert.ok(['source_multi_village_unsplit','source_scope_only_no_village_assignment'].includes(s.scopeStatus));composite+=Number(s.scopeStatus==='source_multi_village_unsplit');
  const q=s.statistics;assert.deepEqual(Object.keys(q).sort(),[...F].sort());assert.ok(F.every(k=>Number.isSafeInteger(q[k])&&q[k]>=0));assert.equal(q.valid_votes+q.invalid_votes,q.ballots_cast);assert.ok(q.ballots_cast<=q.registered_voters);
  const ids=new Set();let valid=0;const vv=s.votes.map(v=>{const [id,no,n,col]=v,cc=roster.get(id);assert.ok(cc&&cc.contest_id===s.contestId&&Number(cc.ballot_number)===no&&!ids.has(id));ids.add(id);assert.ok(Number.isSafeInteger(n)&&n>=0);if(source.type==='cec_xls')assert.match(col,/^[A-Z]+$/);else assert.equal(col,undefined);valid+=n;add(votes,id,n);return [id,no,n,col??null]});
  assert.equal(ids.size,history.candidacies.filter(x=>x.contest_id===s.contestId).length);assert.equal(valid,q.valid_votes);
  F.forEach(k=>add(stats,s.contestId+'|'+k,q[k]));
  let locator,label;
  if(source.type==='cec_xls'){assert.ok(Array.isArray(s.sourceRows)&&s.sourceRows.length&&s.sourceRows.every((n,i)=>Number.isSafeInteger(n)&&n>0&&n===s.sourceRows[0]+i));const sheet=s.sourceSheet??raw.d13.source.sheet;assert.equal(sheet,'第'+Number(s.contestId.split(':').at(-1))+'選舉區');locator={sheet,row:s.sourceRows[0],continuationRows:s.sourceRows.slice(1)};label=s.originalVillageLabel??s.originalLabels.join('');assert.equal(label,s.originalLabels.join(''))}
  else{locator=s.locator;assert.ok(locator&&locator.station===s.station&&locator.firstPdfPage>=77&&locator.lastPdfPage<=128&&locator.lastPdfPage>=locator.firstPdfPage);label=s.originalVillageLabel}
  assert.equal(typeof label,'string');
  const gkey=s.countyCode+':'+c.electorate;
  if(!groups.has(gkey))groups.set(gkey,{countyCode:s.countyCode,ballot:c.electorate,stations:[],sources:new Map(),contests:new Set()});
  const g=groups.get(gkey);g.sources.set(origin,{...source,candidateSha256:hashes[origin]});g.contests.add(s.contestId);
  g.stations.push({countyCode:s.countyCode,contestId:s.contestId,station:s.station,townOfficial:s.townOfficial,unitId:null,scopeStatus:s.scopeStatus,originalVillageLabel:label,...(s.originalLabels?{originalLabels:s.originalLabels}:{}),sourceKey:origin,sourceLocator:locator,statistics:q,votes:vv,...(s.ballotAccountingResearchOnly?{ballotAccountingResearchOnly:s.ballotAccountingResearchOnly}:{})});
 }
 const files={},manifestGroups={};let totalCells=0,totalRows=0,nd=0;
 assert.deepEqual([...groups.keys()].sort(),Object.keys(expected).sort());
 for(const [key,g] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  const official=[...contests.values()].filter(c=>c.election_id==='2026-council'&&c.contest_id.split(':')[1]===g.countyCode&&c.electorate===g.ballot).map(c=>c.contest_id).sort();
  assert.deepEqual([...g.contests].sort(),official);
  for(const cid of official){const c=contests.get(cid);F.forEach(k=>assert.equal(stats.get(cid+'|'+k),c[k],cid+' '+k));for(const v of history.candidacies.filter(x=>x.contest_id===cid))assert.equal(votes.get(v.candidacy_id),v.votes,v.candidacy_id)}
  const n=g.stations.reduce((a,s)=>a+s.votes.length,0);assert.deepEqual([g.stations.length,n],expected[key],key);nd+=official.length;totalCells+=n;totalRows+=g.stations.length;
  const file=PREFIX+'2026-council-'+g.ballot+'-'+g.countyCode+'.json';
  files[file]={schemaVersion:2,dataset:file.split('/').at(-1).replace('.json',''),year:2026,date:'2026-11-28',office:'council',ballot:g.ballot,countyCode:g.countyCode,resultVersion:'official_opening_original_station_archive',source:Object.fromEntries(g.sources),voteFields:['candidateId','ballotNumber','votes','sourceColumn'],statisticsFields:F,coverage:'all_contests_in_county_ballot',noVillageAllocation:true,stations:g.stations};
  manifestGroups[key]={file,sha256:digest(serialize(files[file])),stationRows:g.stations.length,voteCells:n,statisticsFields:g.stations.length*4,contests:official,coverage:'all_contests_in_county_ballot'};
 }
 assert.deepEqual([totalRows,totalCells,nd,composite,votes.size],[4368,11884,11,228,30]);
 const manifest={schemaVersion:1,date:'2026-11-28',office:'council',baselineMain:'a1045b2e2fdfc67e080d4f26afc8848acc300b04',sourceHeads,sourceCandidates:Object.fromEntries(Object.entries(hashes).map(([k,sha256])=>[k,{file:SRC+k+'.json.gz',sha256}])),independentReplay:{run:49582010278,head:'f1d43ee33324668617e9511dc2ec58b8b392b59b',artifact:16899649874,artifactSha256:'240aa8e14460b064def5c68029e6e23ff9a7c172788bcea5b418cb75a62b24b3'},primary:{cec:'record',nccu:'unchecked',taiwanvotes:'unchecked'},limitations:['TaiwanVotes same-grain station source unchecked; #777 archived town controls only','original labels and composite scopes retained; no village assignment','no new legal boundaries; existing reporting-unit files not modified'],groups:manifestGroups,stationRows:totalRows,voteCells:totalCells,statisticsFields:totalRows*4,districts:nd,compositeRows:composite,newVillageVoteCells:0,newVillageMappings:0,newExactBoundaries:0};
 return {manifest,files};
}
function audit(read=json){
 const {manifest,files}=derive(read);assert.deepEqual(read(manifestFile),manifest);for(const [p,o] of Object.entries(files)){assert.equal(digest(bytes(p)),digest(serialize(o)),p);assert.deepEqual(read(p),o,p)}
 return {file:manifestFile,...manifest};
}
if(require.main===module){if(process.argv.includes('--build')){const {manifest,files}=derive(json);for(const [p,o] of Object.entries({...files,[manifestFile]:manifest})){assert.ok(!fs.existsSync(path.join(ROOT,p)),'refuse overwrite '+p);fs.writeFileSync(path.join(ROOT,p),serialize(o));}}const a=audit();console.log(JSON.stringify({stationRows:a.stationRows,voteCells:a.voteCells,statisticsFields:a.statisticsFields,districts:a.districts,compositeRows:a.compositeRows,groups:Object.keys(a.groups)}))}
module.exports={audit};
