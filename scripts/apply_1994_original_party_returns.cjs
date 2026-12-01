'use strict';
// Replay the two reviewed changes on the current archive; preserve concurrent backfills.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,v)=>{const next=JSON.stringify(v,null,2)+'\n';if(fs.readFileSync(path.join(root,p),'utf8')!==next)fs.writeFileSync(path.join(root,p),next)};
const file='reports/1994-kaohsiung-council-official-results-crosscheck-20261201.json';
const report=read(file),assetPath='assets/history-local-1994-council.json',auditPath='sources/history-1994-party-audit.json';
const archive=read(assetPath),before=structuredClone(archive),audit=read(auditPath);
assert.equal(report.sourceSha256,'67a111a7c1e0e627eefe519c4d9d30c5767987fc2be073884f28dcc0ec531218');
for(const change of report.differences){
 const d=archive.districts.find(d=>d.county===report.county&&d.number===change.district);
 const c=d?.candidates.find(c=>c[0]===change.ballot);
 const original=report.records.find(d=>d.district===change.district)?.candidates.find(c=>c[0]===change.ballot);
 assert.ok(c&&original);assert.equal(c[1],change.name);assert.deepEqual(c.slice(0,3),original.slice(0,3));assert.deepEqual(c.slice(4),original.slice(4));
 const accepted=change.accepted??change.official;
 assert.ok(c[3]===change.archive||c[3]===accepted,'later party change requires review');c[3]=accepted;
 const source=report.sourceUrl+'#page=4';
 d.party_sources={...d.party_sources,[String(change.ballot)]:{value:accepted,source_url:source,source_sha256:report.sourceSha256,source_field:'黨籍',original_value:change.official,previous_value:change.archive,method:'official_original_result_register',basis:'當屆原始清冊優先於二手轉錄；原件空白按無黨籍映射，並非推定政黨成員身分。',report:file}};
 const key=e=>e.county===report.county&&e.district===change.district&&e.number===change.ballot;
 audit.unresolved=audit.unresolved.filter(e=>!key(e));
 const prior=audit.updated.find(key);
 if(prior)assert.equal(prior.party,accepted);
 else audit.updated.push({county:report.county,district:change.district,number:change.ballot,name:change.name,votes:c[2],party:accepted,previous_party:change.archive,source,basis:change.resolution,verification_report:file});
}
let changed=0;
for(let i=0;i<archive.districts.length;i++)for(let j=0;j<archive.districts[i].candidates.length;j++){
 const d=archive.districts[i],c=d.candidates[j],old=before.districts[i].candidates[j];
 assert.deepEqual([...old.slice(0,3),...old.slice(4)],[...c.slice(0,3),...c.slice(4)]);
 if(old[3]!==c[3]){assert.equal(d.county,report.county);assert.ok(report.differences.some(x=>x.district===d.number&&x.ballot===c[0]));changed++}
}
write(assetPath,archive);write(auditPath,audit);
console.log(JSON.stringify({reviewedPartyFields:report.differences.length,changed,unchangedVoteAndWinnerFields:true}));
