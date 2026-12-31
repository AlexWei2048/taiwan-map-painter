'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const repo=path.resolve(__dirname,'..');
const evidencePath='sources/history-expansion/research/2026-ris-cec-mayor-official-village-code-467/evidence.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(repo,p),'utf8'));
const blob=s=>{const b=Buffer.from(s);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const proof=read(evidencePath);
const source=read(proof.sharedRISProof.path);
const aliasProof=read(proof.additionalNarrowAliasProof.path);
const aliasDir=path.dirname(proof.additionalNarrowAliasProof.path);
function aliasRule(u,r){return aliasProof.identityRule.find(x=>x.code===r.code&&x.parentCode===r.code.slice(0,8)&&x.parent===u.countyOfficial+u.townOfficial&&x.cecName===u.nameOfficial&&x.code===u.countyCode+u.cecTownId+u.cecVillageId&&x.risName===r.risOctober.village&&x.risName===r.risNovember.village)}
function verifyNarrowAlias(u,r){
 const a=r.narrowAliasEvidence,z=aliasRule(u,r);assert.ok(z);assert.deepEqual(z,a.rule);assert.equal(a.blob,proof.additionalNarrowAliasProof.blob);
 assert.equal(blob(fs.readFileSync(path.join(repo,a.path),'utf8')),a.blob);
 const xml=fs.readFileSync(path.join(repo,aliasDir,a.nlscOriginal.path),'utf8');assert.equal(blob(xml),a.nlscOriginal.blob);
 const matches=[...xml.matchAll(/<villageId>([^<]+)<\/villageId>\s*<villageName>([^<]+)<\/villageName>/g)].filter(x=>x[1]===r.code);assert.equal(matches.length,1);assert.equal(matches[0][2],z.nlscName);
 assert.deepEqual(aliasProof.cdcMachineCodeTable.rows.filter(x=>x.code===z.code),[{code:z.code,village:u.nameOfficial,county:u.countyOfficial,town:u.townOfficial}]);
 const w=a.mayorFreshRawReplay;assert.equal(w.id,u.id);assert.equal(w.scopeSHA256,source.cecAssignments[u.countyCode].sha256);assert.deepEqual(w.scopeMatches.slice().sort(),u.stationIds.slice().sort());assert.deepEqual(w.rows.map(x=>x.station).sort(),u.stationIds.slice().sort());
 let sumV={},sumS={};for(const st of w.rows){for(const [k,v] of Object.entries(st.candidateVotes))sumV[k]=(sumV[k]||0)+v;for(const [k,v] of Object.entries(st.statistics))sumS[k]=(sumS[k]||0)+v;}assert.deepEqual(sumV,Object.fromEntries(u.votes));assert.deepEqual(sumS,u.statistics);assert.deepEqual(w.votes,sumV);assert.deepEqual(w.stats,sumS);
 for(const [key,value] of [['nameOfficial',u.nameOfficial+'異'],['countyOfficial','異縣'],['townOfficial','異區'],['cecVillageId','999']])assert.equal(aliasRule({...u,[key]:value},r),undefined);
 assert.equal(aliasRule(u,{...r,code:r.code+'0'}),undefined);assert.equal(aliasRule(u,{...r,risOctober:{...r.risOctober,village:'異里'}}),undefined);
 return z.risName;
}
test('2026 mayor RIS code-only enhancement retains exact prior raw source, unknown codes and map reference semantics',()=>{
 assert.equal(blob(fs.readFileSync(path.join(repo,proof.sharedRISProof.path),'utf8')),proof.sharedRISProof.blob);
 let accepted=0,held=0,stations=0,votes=0,stats=0,aliases=0;
 for(const [county,p] of Object.entries(proof.countyScopes)){
  const data=read(p.path),old=JSON.parse(JSON.stringify(data));
  assert.equal(data.office,'mayor');assert.equal(data.ballot,'regional');assert.equal(data.electionDate,'2026-11-28');
  const by=new Map(p.rows.map(x=>[x.id,x])),holds=new Map(p.hold.map(x=>[x.id,x]));
  assert.equal(by.size,p.rows.length);assert.equal(holds.size,p.hold.length);
  const stationSet=new Set();
  for(const [i,u] of data.units.entries()){
   assert.equal(u.countyCode,county);
   for(const id of u.stationIds){assert.ok(!stationSet.has(id));stationSet.add(id)}
   let r=by.get(u.id);
   if(r){
    assert.equal(u.sourceCode,r.code);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');
    assert.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:evidencePath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});
    assert.equal(r.code,u.countyCode+u.cecTownId+u.cecVillageId);assert.equal(r.code,u.referenceMapId);
    assert.equal(r.village,u.nameOfficial);assert.equal(r.town,u.townOfficial);assert.equal(r.county,u.countyOfficial);assert.deepEqual(r.stationIds,u.stationIds);
    const risName=r.narrowAliasEvidence?(aliases++,verifyNarrowAlias(u,r)):u.nameOfficial;
    assert.deepEqual(r.risSeptember,[r.code,r.code.slice(0,8),risName]);assert.ok(source.risSeptember.rows.includes(r.risSeptember.join(',')));
    for(const [month,row] of [['11510',r.risOctober],['11511',r.risNovember]]){
     const exact=source.risMonths[month].rows.filter(z=>z.site_id===u.countyOfficial+u.townOfficial&&z.village===risName);
     assert.deepEqual(exact,[row]);assert.equal(row.district_code,r.code);
    }
    assert.equal(source.cecAssignments[county].sha256,p.cecScopeSHA256);
    old.units[i].sourceCode=null;old.units[i].sourceCodeStatus='not_in_source_pending';delete old.units[i].sourceCodeEvidence;accepted++;
   } else {
    assert.ok(holds.has(u.id));assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'not_in_source_pending');assert.equal(u.sourceCodeEvidence,undefined);
    assert.equal(u.nameOfficial,holds.get(u.id).name);assert.equal(u.referenceMapId,holds.get(u.id).referenceMapId);held++;
   }
   assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');assert.equal(u.townCodeStatus,'internal_source_key_not_official_code');
   votes+=u.votes.length;stats+=Object.keys(u.statistics).length;
  }
  assert.equal(stationSet.size,p.stationCount);stations+=stationSet.size;
  assert.equal(blob(JSON.stringify(old)+'\n'),p.oldBlob);
 }
 assert.deepEqual([accepted,held,stations,votes,stats,aliases],[469,0,1076,1312,1876,2]);
});
