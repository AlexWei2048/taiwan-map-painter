const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const data=require('../assets/history-local-1994-council.json');
const evidence=require('../sources/history-expansion/research/20261225-1994-keelung-wu-baoyu-gender/evidence.json');
const d98=require('../assets/history-local-1998.json');
const d02=require('../assets/history-local-2002.json');
test('1994 Keelung Wu Bao-yu: exact scope, one gender value and identity evidence',()=>{
 const district=data.districts.find(d=>d.county==='基隆市'&&d.number===4);
 assert.deepEqual(district.scope_names,['仁愛區']);
 assert.deepEqual(district.candidates.find(c=>c[0]===10),[10,'吳寶玉',1678,'民主進步黨','女',false]);
 assert.equal(district.candidates.reduce((a,c)=>a+c[2],0),26427);
 const e=district.gender_sources['10'];
 assert.equal(e.source_sha256,'487fee303707556d5898afe00f76b565f52b4bdaa60dd637a52cca1abd1ff207');
 assert.equal(e.source_report,'sources/history-expansion/research/20261225-1994-keelung-wu-baoyu-gender/evidence.json');
 assert.equal(evidence.target.targetBirthDate,null);
 assert.equal(evidence.target.oldGender,'');
 const all=data.districts.flatMap(d=>d.candidates);
 assert.equal(all.filter(c=>c[1]==='吳寶玉').length,1);
 const rows=data.districts.filter(d=>d.county==='基隆市').flatMap(d=>d.candidates);
 assert.equal(rows.length,71); assert.equal(rows.reduce((a,c)=>a+c[2],0),148355);
 assert.equal(rows.filter(c=>c[4]==='男').length,45);assert.equal(rows.filter(c=>c[4]==='女').length,6);assert.equal(rows.filter(c=>!c[4]).length,20);
 assert.equal(data.districts.find(d=>d.county==='基隆市'&&d.number===7).candidates.find(c=>c[0]===9)[4],'');
 const restored=structuredClone(data), rd=restored.districts.find(d=>d.county==='基隆市'&&d.number===4);
 rd.candidates.find(c=>c[0]===10)[4]='';delete rd.gender_sources['10'];
 const raw=Buffer.from(JSON.stringify(restored,null,2)+'\n');
 assert.equal(crypto.createHash('sha1').update(`blob ${raw.length}\0`).update(raw).digest('hex'),evidence.baseDataBlob);
});
test('1998 and 2002 official-derived unique identity records replay unchanged',()=>{
 for(const [d,num,votes,elected] of [[d98,'5',3362,false],[d02,'26',4263,true]]){
 const c=d.candidacies.filter(c=>c.candidate_name_official==='吳寶玉');
 assert.equal(c.length,1);
 assert.deepEqual([c[0].ballot_number,c[0].gender,c[0].birth_year,c[0].party_name_official,c[0].votes,c[0].elected_official],[num,'女',1960,'民主進步黨',votes,elected]);
 }
 assert.equal(evidence.sources.find(s=>s.id==='moc-1992').sha256,'0b7fbd71cfc2369a3f51f82b799695e68f0d4d102251724e49aecb1af72add8d');
 assert.deepEqual(evidence.sources.find(s=>s.id==='participant-photo').observed.samePhoto,['張丁蘭','黃月桂','蘇惠珍','黃鑫哲']);
 assert.equal(evidence.sources.find(s=>s.id==='cec-2014').observed.gender,'女');
 assert.equal(evidence.sources.find(s=>s.id==='tvbs-2003').observed.previousLosses,2);
});
