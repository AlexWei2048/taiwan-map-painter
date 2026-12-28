'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const data=require('../assets/history-local-1994-council.json'),evidence=require('../sources/history-expansion/research/20261228-1994-keelung-li-cifu-gender/evidence.json');
test('1994 Keelung Anle Li Ci-fu gender: two dated official records, exact district, only one previously unknown candidate',()=>{
 const d=data.districts.find(d=>d.county==='基隆市'&&d.number===6),r=d.candidates.find(c=>c[0]===9),p=d.gender_sources['9'];
 assert.deepEqual(d.scope_names,['安樂區']);assert.deepEqual(r,[9,'李賜福',719,'無黨籍','男',false]);assert.equal(d.valid_votes,22097);assert.equal(d.registered_voters,null);assert.equal(d.ballots_cast,null);assert.equal(d.invalid_votes,null);
 assert.equal(evidence.target.taskId,'8acaca5cc089daca4fbc6518');assert.equal(evidence.target.recordId,'1994-council-counties:基隆市:regional:第6选举区:9');assert.equal(evidence.target.targetBirthDate,null);
 assert.equal(data.districts.flatMap(d=>d.candidates).filter(c=>c[1]==='李賜福').length,1);
 for(const [idx,hash,age] of [[0,'93be0918760ccc611a43a2bc899d4df0dd0e36a87d2d88555b5b8befb238c7ad',36],[1,'abe64243276740e7c00ac92c34bd73584f32ef32906f32b022097184f458217b',35]]){const s=evidence.sources[idx];assert.equal(s.sha256,hash);assert.equal(s.page,1);assert.deepEqual([s.observed.name,s.observed.gender,s.observed.agePrinted,s.observed.birthplace],['李賜福','男',age,'臺灣省基隆市']);}
 assert.equal(evidence.sources[0].observed.residenceDistrict,'安樂區');assert.equal(evidence.sources[1].observed.sameLocalAddressAs1992,true);assert.equal(p.source_sha256,evidence.sources[0].sha256);assert.equal(p.secondary_source_sha256,evidence.sources[1].sha256);assert.equal(p.source_report,'sources/history-expansion/research/20261228-1994-keelung-li-cifu-gender/evidence.json');assert.equal(p.votes,719);assert.equal(p.original_name,'李賜福');
 const rows=data.districts.filter(d=>d.county==='基隆市').flatMap(d=>d.candidates);assert.equal(rows.length,71);assert.equal(rows.reduce((n,c)=>n+c[2],0),148355);assert.deepEqual(['男','女',''].map(g=>rows.filter(c=>c[4]===g).length),[46,6,19]);
 const restored=structuredClone(data),rd=restored.districts.find(d=>d.county==='基隆市'&&d.number===6);rd.candidates.find(c=>c[0]===9)[4]='';delete rd.gender_sources['9'];
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(restored)).digest('hex'),'599218002d5415315c78100079b73edb6fe1a4cae09b79e002ace6855c7f7870','all original fields, source notes and ordering preserved by reversing only the independently proven addition');
});
