'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),dir='sources/history-expansion/research/2026-keelung-indigenous-council-official-code-117/',proofFile=dir+'evidence.json',bytes=p=>fs.readFileSync(path.join(root,p)),read=p=>JSON.parse(bytes(p)),P=read(proofFile),C=require('../history-village-core.js'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),pack=x=>Buffer.from(JSON.stringify(x)+'\n'),sum=(a,keys)=>Object.fromEntries(keys.map(k=>[k,a.reduce((n,x)=>n+(x[k]||0),0)]));
const S=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sorted=a=>a.slice().sort();
const proofRows=Object.values(P.ballots).flatMap(x=>x.rows);
const raw=JSON.parse(zlib.gunzipSync(bytes(dir+'station-review.json.gz')));
const sc=(v)=>{const m=new Map();for(const t of read(dir+v+'10017.json').depts)for(const l of t.lis)for(const x of l.tboxs){const h=x.ScopeLiName.replace(/<[^>]*>/g,'');if(h.includes('不含')&&h.endsWith('議員）'))continue;A.ok(h===l.liName||h.includes(l.liName)&&h.endsWith('議員異動至本所'));const a=m.get(x.tboxNo)||[];a.push([t.deptCode,l.liCode,l.liName]);m.set(x.tboxNo,a)}return m};
function inverse(s,p){
 const old=structuredClone(s),by=new Map(p.rows.map(r=>[r.id,r]));
 for(const u of old.units){const r=by.get(u.id);if(!r){A.equal(u.sourceCode,null);A.equal(u.sourceCodeEvidence,undefined);continue}A.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});A.equal(u.sourceCode,r.code);A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');u.sourceCode=null;u.sourceCodeStatus='not_in_source_pending';delete u.sourceCodeEvidence}
 A.equal(blob(pack(old)),p.oldBlob);return old
}
test('nine fixed original RIS archives and four fresh CEC ballot scope files replay exact 157 administrative codes',()=>{
 A.equal(blob(bytes(P.risArchiveManifest.path)),P.risArchiveManifest.blob);const rows={'11509':[],'11510':[],'11511':[]};
 for(const r of P.risRawArchives){const b=bytes(r.archivePath),d=zlib.gunzipSync(b);A.equal(blob(b),r.gitBlob);A.equal(sha(b),r.archiveSHA256);A.equal(sha(d),r.rawSHA256);A.equal(d.length,r.rawBytes);
  if(r.name==='11509')rows['11509']=d.toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.startsWith('10017')).map(x=>x.split(','));
  else{const m=r.name.slice(0,5),j=JSON.parse(d);rows[m].push(...j.responseData.filter(z=>z.district_code.startsWith('10017')).map(z=>Object.fromEntries(['statistic_yyymm','district_code','site_id','village'].map(k=>[k,z[k]]))))}
 }
 A.deepEqual(rows,P.risKeelungOfficialRoster);for(const [k,r] of Object.entries(rows))A.equal(new Set(r.map(z=>k==='11509'?z[0]:z.district_code)).size,157);
 for(const [f,r] of Object.entries(P.sources)){const b=bytes(dir+f);A.equal(b.length,r.bytes);A.equal(sha(b),r.sha256);A.equal(blob(b),r.blob)}
 A.equal(raw.length,576);A.equal(new Set(raw.map(r=>r.electorate+':'+r.station)).size,576);A.equal(raw.filter(r=>r.scopeState==='unresolved').length,148);A.equal(raw.filter(r=>r.scopeState==='unresolved').reduce((n,r)=>n+r.statistics.valid_votes,0),717);
});
test('117 exact source codes; 144 positive and 18 explicit zero stations unchanged; 23 holds retained; no vote or geometry edits',()=>{
 let accepted=0,hold=0,positive=0,zero=0,votes=0,stats=0;
 for(const [k,p] of Object.entries(P.ballots)){
  const s=read(p.path),m=sc(k==='plains'?'03':'02'),old=inverse(s,p),by=new Map(p.rows.map(r=>[r.id,r])),holdBy=new Map(p.hold.map(r=>[r.id,r]));
  A.equal(blob(bytes(p.path)),p.newBlob);A.deepEqual([s.office,s.ballot,s.electionDate,s.countyCode],['council',k,'2026-11-28','10017']);
  A.deepEqual(C.validate(s),[]);A.deepEqual(C.validate(old),[]);
  for(const r of p.rows){
   const u=s.units.find(x=>x.id===r.id);A.ok(u);A.deepEqual([u.unitType,u.countyOfficial,u.townOfficial,u.nameOfficial,u.cecTownId,u.stationIds,u.sourceGrain,u.statistics,u.votes],['village',r.county,r.town,r.village,r.cecTownId,r.stationIds,r.sourceGrain,r.statistics,r.votes]);
   A.equal(r.code,'10017'+r.cecTownId+r.cecVillageId);A.equal(s.scopedReference.unitCodes[u.id][0],r.code);
   A.deepEqual(P.risKeelungOfficialRoster['11509'].filter(x=>x[0]===r.code),[[r.code,r.code.slice(0,8),r.village]]);
   for(const month of ['11510','11511'])A.deepEqual(P.risKeelungOfficialRoster[month].filter(x=>x.district_code===r.code),[{statistic_yyymm:month,district_code:r.code,site_id:r.county+r.town,village:r.village}]);
   const rows=u.stationIds.map(id=>{A.deepEqual(m.get(id),[[r.cecTownId,r.cecVillageId,r.village]]);const z=raw.filter(x=>x.electorate===k&&x.station===id);A.equal(z.length,1);const x=z[0];A.deepEqual(x.members,[{code:r.cecVillageId,name:r.village}]);A.ok(['one_village','zero_electorate'].includes(x.scopeState));if(x.scopeState==='zero_electorate'){zero++;A.ok(Object.values(x.statistics).every(v=>v===0))}else{positive++;A.ok(x.statistics.registered_voters>0)}return x});
   A.deepEqual(sum(rows.map(x=>x.statistics),S),u.statistics);A.deepEqual(sum(rows.map(x=>x.candidateVotes),u.votes.map(v=>v[0])),Object.fromEntries(u.votes));accepted++;votes+=u.votes.length;stats+=S.length;
  }
  for(const u of s.units.filter(u=>!by.has(u.id))){const r=holdBy.get(u.id);A.ok(r);A.deepEqual([u.unitType,u.stationIds,u.sourceCode,u.sourceCodeStatus],[r.unitType,r.stationIds,null,'not_in_source_pending']);if(u.unitType==='village')A.ok(Object.values(u.statistics).every(v=>v===0));hold++}
  const missing=raw.filter(r=>r.electorate===k&&r.scopeState==='unresolved');A.deepEqual(missing.map(r=>r.station),P.unresolvedOriginal[k].stations);A.ok(s.units.every(u=>u.stationIds.every(x=>!P.unresolvedOriginal[k].stations.includes(x))));
  const g=read('assets/village-geography.json'),plan=C.shardGeometrySelection(g,s);A.deepEqual(plan,C.shardGeometrySelection(g,old));A.deepEqual([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference','2026-11-26',false]);
  const fs=plan.files.flatMap(read).filter(x=>x.county==='基隆市'),before=C.shardReferenceMatches(old,fs),after=C.shardReferenceMatches(s,fs);A.deepEqual(after,before);A.deepEqual(C.shardCombinedReferences(s,fs),C.shardCombinedReferences(old,fs));A.equal(after.size,k==='plains'?73:59);
  const uId=p.rows[0].id;for(const tamper of [u=>u.sourceCode+='0',u=>u.sourceCodeEvidence.proofFile+='x',u=>u.stationIds.push('9999'),u=>u.sourceCodeStatus='unknown']){const broken=structuredClone(s);tamper(broken.units.find(u=>u.id===uId));const map=C.shardReferenceMatches(broken,fs);A.equal(map.has(uId),false);A.equal(map.size,after.size-1)}
 }
 A.deepEqual([accepted,hold,positive,zero,votes,stats],[117,23,144,18,330,468]);
});
