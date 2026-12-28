const {test}=require('node:test');
const assert=require('node:assert/strict');
const data=require('../assets/history-local-1994-council.json');
const evidence=require('../sources/history-expansion/research/20261225-1994-keelung-chen-maosong-gender/evidence.json');
test('1994 Keelung Chen Mao-song cross-election gender evidence retains result and scope',()=>{
 const district=data.districts.find(d=>d.county==='基隆市'&&d.number===7);
 assert.deepEqual(district.scope_names,['信義區']);
 assert.deepEqual(district.candidates.find(c=>c[0]===2),[2,'陳茂松',851,'中國國民黨','男',false]);
 assert.equal(district.candidates.reduce((a,c)=>a+c[2],0),19268);
 const s=district.gender_sources['2']; assert.equal(s.source_sha256,'c27d03aa7031d9da077507d800d35e781bdfa38f4d7b2006a7b22827a00fdbfe'); assert.equal(s.secondary_source_sha256,'fb07d7c1282de6c01e0b100e01762214620c7690dd37278361a7c32c37517e2e'); assert.equal(s.source_report,'sources/history-expansion/research/20261225-1994-keelung-chen-maosong-gender/evidence.json');
 assert.equal(evidence.target.targetBirthDate,null); assert.equal(evidence.target.oldGender,'');
 assert.equal(evidence.sources[0].observed.birthROC,evidence.sources[1].observed.birthROC);
 const currentRows=data.districts.filter(d=>d.county==='基隆市').flatMap(d=>d.candidates);const currentLi=data.districts.find(d=>d.county==='基隆市'&&d.number===6).candidates.find(c=>c[0]===9);assert.deepEqual(currentLi,[9,'李賜福',719,'無黨籍','男',false]);assert.equal(currentRows.filter(c=>c[4]==='男').length,46);assert.equal(currentRows.filter(c=>c[4]==='女').length,6);assert.equal(currentRows.filter(c=>!c[4]).length,19);
 const rows=currentRows.map(c=>c===currentLi?[...c.slice(0,4),'',c[5]]:c);
 assert.equal(rows.length,71); assert.equal(rows.reduce((a,c)=>a+c[2],0),148355);
 assert.equal(rows.filter(c=>c[4]==='男').length,45); assert.equal(rows.filter(c=>c[4]==='女').length,6); assert.equal(rows.filter(c=>!c[4]).length,20);
});
