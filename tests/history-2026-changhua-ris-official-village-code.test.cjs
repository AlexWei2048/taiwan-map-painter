'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib'),child=require('node:child_process');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const BASE='sources/history-expansion/research/2026-changhua-ris-cec-official-village-code-1773/',proofPath=BASE+'evidence.json',read=p=>JSON.parse(fs.readFileSync(p,'utf8')),P=read(proofPath),G=read('assets/village-geography.json'),rawManifest=read(P.sharedRISRawManifest);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const sourceStatus='official_ris_election_period_corroborated';
function restore(u){const v=structuredClone(u);v.sourceCode=null;v.sourceCodeStatus='not_in_source_pending';delete v.sourceCodeEvidence;return v}
function rawFile(f){const a=fs.readFileSync(f.archivePath);assert.equal(git(a),f.gitBlob);const b=f.format==='gzip-n-9'?zlib.gunzipSync(a):a;assert.equal(b.length,f.rawBytes);assert.equal(hash(b),f.rawSHA256);return b}
function rawMember(path,member){return child.execFileSync('python3',['-c','import sys,tarfile;sys.stdout.buffer.write(tarfile.open(sys.argv[1], "r:gz").extractfile(sys.argv[2]).read())',path,member],{maxBuffer:5*1024*1024})}
function nlscRows(pin){const b=fs.readFileSync(pin.path);assert.equal(b.length,pin.bytes);assert.equal(hash(b),pin.sha256);const x=[...b.toString('utf8').matchAll(/<villageId>([^<]+)<\/villageId>\s*<villageName>([^<]+)<\/villageName>/g)].map(r=>[r[1],r[2]]);assert.equal(x.length,pin.rows);assert.equal(new Set(x.map(a=>a[0])).size,x.length);return x}
const statsKeys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
test('Changhua official 1773 village code proofs are reproducible from archived RIS, CEC ODS/directory and two contextual NLSC/CDC identities',()=>{
 const a=rawFile(rawManifest.files.find(x=>x.name==='11509')).toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.startsWith('10007')).map(l=>l.split(','));
 assert.deepEqual(a,P.risSeptember);assert.equal(a.length,591);
 for(const m of ['11510','11511']){const rows=[];for(let i=1;i<=4;i++){const q=JSON.parse(rawFile(rawManifest.files.find(x=>x.name===m+'-'+i)));assert.equal(Number(q.totalDataSize),7781);assert.equal(Number(q.page),i);rows.push(...q.responseData)}
  assert.equal(rows.length,7781);assert.equal(new Set(rows.map(x=>x.district_code)).size,7781);assert.deepEqual(rows.filter(x=>x.district_code.startsWith('10007')).map(x=>({statistic_yyymm:x.statistic_yyymm,district_code:x.district_code,site_id:x.site_id,village:x.village})),P.risMonths[m]);
 }
 const tar=fs.readFileSync(P.cecDirectory.archivePath);assert.equal(git(tar),P.cecDirectory.gitBlob);
 const dir=rawMember(P.cecDirectory.archivePath,P.cecDirectory.member);assert.equal(hash(dir),P.cecDirectory.sha256);const d=JSON.parse(dir);
 const directory=new Map(d.depts.flatMap(t=>t.lis.map(v=>[t.deptName+'|'+v.liName,[t.deptCode,v.liCode]])));assert.equal(directory.size,591);
 const ods=rawMember(P.odsNotice.archivePath,P.odsNotice.member);assert.equal(hash(ods),P.odsNotice.sha256);
 const parser=String.raw`import sys,io,zipfile,re,json,xml.etree.ElementTree as E
z=E.fromstring(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read('content.xml'))
ns={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
scope={}
for sheet in z.findall('.//t:table',ns):
 name=sheet.get('{'+ns['t']+'}name')
 for i,row in enumerate(sheet.findall('./t:table-row',ns),1):
  a=['|'.join(t for p in c.findall('.//p:p',ns) for t in p.itertext()).strip() for c in row]
  m=re.fullmatch(r'彰化縣(.+)第([0-9]{4})投開票所',a[0] if a else '')
  if m:
   town,station=m.groups();assert station not in scope;scope[station]={'town':town,'village':a[3],'neighbors':a[4],'sheet':name,'row':i}
print(json.dumps(scope,ensure_ascii=False))`;
 const scope=JSON.parse(child.execFileSync('python3',['-c',parser],{input:ods,maxBuffer:4*1024*1024}));assert.deepEqual(scope,P.scopeRows);assert.equal(Object.keys(scope).length,1087);
 const pdf=fs.readFileSync(P.pdfNotice.archivePath);assert.equal(hash(pdf),P.pdfNotice.sha256);assert.equal(pdf.length,P.pdfNotice.bytes);assert.equal(P.pdfNotice.pages,95);
 const town=fs.readFileSync(P.nlscTown.path);assert.equal(hash(town),P.nlscTown.sha256);assert.equal(town.length,P.nlscTown.bytes);
 const townRows=[...town.toString('utf8').matchAll(/<towncode>([^<]+)<\/towncode>\s*<townname>([^<]+)<\/townname>/g)].map(r=>[r[1],r[2]]);
 const cdcM=read(P.sharedCDCRawManifest).files[0],cdcZ=fs.readFileSync(P.sharedCDCArchive);assert.equal(git(cdcZ),cdcM.gitBlob);assert.equal(hash(cdcZ),cdcM.archiveSHA256);
 const cdcB=zlib.gunzipSync(cdcZ);assert.equal(hash(cdcB),cdcM.originalSHA256);
 const cdc=JSON.parse(cdcB);assert.equal(cdc.date,'2026-10-01');assert.equal(cdc.concept.length,7811);assert.equal(new Set(cdc.concept.map(x=>x.code)).size,7811);
 assert.equal(P.aliasIdentity.length,2);
 for(const r of P.aliasIdentity){assert.deepEqual(townRows.filter(x=>x[0]===r.nlscTownId),[[r.nlscTownId,r.parentTown]]);assert.deepEqual(nlscRows(r.nlsc).filter(x=>x[0]===r.code),[[r.code,r.nlscName]]);assert.deepEqual(cdc.concept.filter(x=>x.code===r.code),[r.cdc]);assert.deepEqual(r.cdc.property.map(x=>x.valueString),[r.county,r.parentTown]);assert.equal(r.cdc.display,r.cecName);}
 const sept=new Map(P.risSeptember.map(r=>[r[0],r])),mons=Object.fromEntries(Object.entries(P.risMonths).map(([m,rs])=>[m,new Map(rs.map(r=>[r.district_code,r]))]));
 let total=0;
 for(const q of P.shards){const s=read(q.path),old=structuredClone(s);old.units=old.units.map(restore);assert.equal(git(Buffer.from(JSON.stringify(old)+'\n')),q.oldBlob);assert.deepEqual(C.validate(s),[]);assert.deepEqual(R.reconcile(s),R.reconcile(old));
  const rows=[...q.good,...q.resolvedAliases];assert.equal(q.good.length,589);assert.equal(q.resolvedAliases.length,2);assert.deepEqual(q.remainingHold,[]);assert.equal(rows.length,591);assert.equal(new Set(rows.map(r=>r.code)).size,591);
  const arch=fs.readFileSync(q.archivePath);assert.equal(hash(arch),q.archiveSHA256);assert.equal(git(arch),q.archiveBlob);
  const stationRows=JSON.parse(zlib.gunzipSync(arch)),stationMap=new Map(stationRows.map(x=>[x.station,x]));assert.equal(stationMap.size,stationRows.length);assert.equal(stationMap.size,1087);
  let villages=null;if(q.candidateVillageArchive){const b=fs.readFileSync(q.candidateVillageArchive.path);assert.equal(hash(b),q.candidateVillageArchive.sha256);assert.equal(git(b),q.candidateVillageArchive.blob);villages=new Map(JSON.parse(zlib.gunzipSync(b)).map(x=>[x.referenceMapId,x]));assert.equal(villages.size,591)}
  const used=new Set();
  function valid(u,r){if(!r||u.id!==r.id||u.unitType!=='village'||u.sourceCode!==r.code||u.sourceCodeStatus!==sourceStatus||u.sourceCodeEvidence?.proofFile!==proofPath||u.sourceCodeEvidence?.electionDate!=='2026-11-28'||u.countyCode!=='10007'||u.countyOfficial!==r.county||u.townOfficial!==r.town||u.nameOfficial!==r.village||u.cecTownId!==r.cecDept||u.cecVillageId!==r.cecLi||u.referenceMapId!==r.code||r.code!=='10007'+r.cecDept+r.cecLi)return false;
   const dr=directory.get(r.town+'|'+r.village);if(!dr||JSON.stringify(dr)!==JSON.stringify([r.cecDept,r.cecLi]))return false;
   const alias=P.aliasIdentity.find(a=>a.code===r.code);const expected=alias?alias.risName:r.village;
   if(alias&&(alias.cecName!==r.village||alias.parentTown!==r.town||alias.parentCode!==r.code.slice(0,8)||alias.county!==r.county))return false;
   if(JSON.stringify(sept.get(r.code))!==JSON.stringify([r.code,r.code.slice(0,8),expected]))return false;
   return ['11510','11511'].every(m=>{const v=mons[m].get(r.code);return v?.site_id===r.county+r.town&&v.village===expected});
  }
  for(const u of s.units){const r=rows.find(r=>r.id===u.id);assert.equal(valid(u,r),true,u.id);assert.equal(valid({...u,sourceCode:'00000000000'},r),false);assert.equal(valid({...u,townOfficial:'错误父乡'},r),false);assert.equal(valid({...u,nameOfficial:'错误里'},r),false);assert.equal(valid({...u,countyCode:'10008'},r),false);assert.equal(valid({...u,sourceCodeEvidence:undefined},r),false);
   assert.deepEqual(u.stationIds,r.stationIds);const sr=u.stationIds.map(id=>{assert.ok(!used.has(id));used.add(id);const st=stationMap.get(id),raw=scope[id];assert.ok(st&&raw);assert.equal(raw.town,u.townOfficial);assert.equal(raw.village,u.nameOfficial);assert.equal(st.town,u.townOfficial);assert.equal(st.village??st.rawVillage,u.nameOfficial);assert.equal(st.referenceMapId,r.code);assert.equal(st.townCecId,r.cecDept);assert.equal(st.villageCecId,r.cecLi);assert.equal(st.neighborRaw??st.rawNeighbors,raw.neighbors);const src=st.source??st.sources;assert.equal(src.odsRow??src.scopeRow??src.scopeOdsRow,raw.row);assert.equal(src.sheet??src.scopeSheet??src.scopeOdsSheet,raw.sheet);return st});
   for(const k of statsKeys)assert.equal(sr.reduce((n,x)=>n+x.statistics[k],0),u.statistics[k]);if(villages){const v=villages.get(r.code);assert.deepEqual(v.candidateVotes,Object.fromEntries(u.votes));assert.deepEqual(v.statistics,u.statistics);assert.deepEqual(v.stationNumbers,u.stationIds)}else for(const [id,n] of u.votes)assert.equal(sr.reduce((sum,x)=>sum+x.candidateVotes[id],0),n);
  }
  assert.equal(used.size,1087);assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),q.voteCells);assert.equal(s.units.length*4,q.statCells);
  const plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(read);const oldMap=C.shardReferenceMatches(old,f),newMap=C.shardReferenceMatches(s,f);assert.deepEqual(oldMap,newMap);assert.equal(newMap.size,591);
  const oldGroup=C.shardCombinedReferences(old,f),newGroup=C.shardCombinedReferences(s,f);assert.deepEqual(oldGroup,newGroup);assert.deepEqual(C.displayLocations(old,plan,f,oldMap,oldGroup,G),C.displayLocations(s,plan,f,newMap,newGroup,G));total+=rows.length;
 }
 assert.equal(total,1773);
});
