const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const asset=JSON.parse(fs.readFileSync(path.join(root,'assets/history-local-1994-council.json'),'utf8'));
const proof=JSON.parse(fs.readFileSync(path.join(root,'reports/research-handoffs/20261224-1994-tainan-late-term-attendance/proof.json'),'utf8'));
const expected=[[1,4,"王國雄",5394,18],[1,6,"劉桂妙",6814,34],[1,9,"連清泰",8945,2],[1,10,"何麗華",6439,31],[2,1,"鄭碧琴",3131,20],[2,6,"鄭鴻權",7787,4],[3,1,"沈明賢",5625,17],[3,4,"陳沛然",8763,23],[3,5,"岩順天",6852,32],[4,1,"黃振隆",8338,27],[4,3,"陳寶珍",8966,39],[4,7,"黃張阿利",3748,38],[5,1,"楊清田",8357,3],[6,3,"陳永昌",6093,8],[7,4,"王榮志",4484,25],[7,5,"梁水上",4686,14],[9,11,"謝清受",3377,15],[9,14,"楊金月",4396,42],[9,16,"林水吉",4196,22],[10,3,"林進旺",5743,44],[10,5,"郭瑞南",6609,49],[10,8,"謝錦川",7802,6],[10,14,"鄭仁義",8116,21]];
test('Tainan 1994 original attendance positive-only exact additions',()=>{
 const ds=asset.districts.filter(d=>d.county==='臺南縣');
 assert.equal(ds.reduce((n,d)=>n+d.candidates.length,0),97);
 assert.equal(proof.roster.length,49);
 assert.deepEqual(proof.roster.filter(r=>!r.name).map(r=>r.seat),[12,24,40,46]);
 assert.equal(proof.roster.filter(r=>r.name&&r.jan12==='○○'&&r.jan17==='○○').length,45);
 assert.equal(proof.minutes.reported_attendance,46);
 assert.equal(proof.pages.length,4);
 for(const p of proof.pages) assert.match(p.sha256,/^[a-f0-9]{64}$/);
 const actual=[];let known=0;
 for(const d of ds) for(const c of d.candidates){const s=d.incumbent_sources?.[c[0]];
   if(s) known++;
   const r=proof.roster.filter(r=>r.name===c[1]);
   if(s?.method!=='official_late_term_dated_attendance_exact_match') continue;
   assert.equal(r.length,1);assert.equal(s.value,true);assert.equal(s.original_name,c[1]);assert.equal(s.votes,c[2]);assert.equal(s.ballot_number,c[0]);
   assert.equal(r[0].jan12,'○○');assert.equal(r[0].jan17,'○○');
   assert.equal(s.source_sha256,proof.pages.find(p=>p.printed_page===r[0].page).sha256);
   actual.push([d.number,c[0],c[1],c[2],r[0].seat]);
 }
 assert.deepEqual(actual,expected);
 const later=[[3,7,'楊麗玉',8024],[9,17,'陳特清',6487],[10,2,'施重男',7205],[10,4,'王敏星',7429]];
 for(const [district,number,name,votes] of later){const d=ds.find(x=>x.number===district),s=d.incumbent_sources[number];assert.equal(s.value,false);assert.equal(s.original_name,name);assert.equal(s.votes,votes);assert.notEqual(s.method,'official_late_term_dated_attendance_exact_match');}
 assert.equal(known-later.length,30);assert.equal(known,34);
 assert.equal(proof.matched.length,26);assert.equal(proof.matched.filter(x=>x.adopted).length,23);
 assert.equal(ds[0].incumbent_sources[7],undefined,'do not unify 蔡登贏/蔡登瀛');
 for(const m of proof.matched){const d=ds.find(d=>d.number===m.district);assert.deepEqual(d.candidates.find(c=>c[0]===m.ballot_number),[m.ballot_number,m.original_name,m.votes,m.party,m.gender,m.elected]);}
});
