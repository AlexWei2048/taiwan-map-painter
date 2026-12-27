const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
const H=require('../history-coverage.js'),M=require('../history-early-mayor-map.js'),proof=require('../reports/research-handoffs/20261223-mayor1989-nccu-candidate-fields.json'),source='reports/research-handoffs/20261223-mayor1989-nccu-candidate-fields.json';
const read=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'))});
test('1989 mayor exactly 75 paper fields, no change to votes, winners or nomination',async()=>{
 const out=await H.loadEarlyLocalCoverage('mayor',1989,undefined,read),cs=out.all.earlyMayor1989,records=M.records(cs);
 assert.equal(cs.length,21);assert.equal(records.length,69);
 const changes=cs.flatMap(c=>c.candidates.flatMap(x=>Object.entries(x.publishedStudyFields||{}).filter(([,v])=>v.source===source).map(([field,v])=>[c.county,x.name,x.votes,field,x[field],v.pdfPage])));
 assert.equal(changes.length,75);assert.deepEqual(changes.sort(),proof.adoption.map(r=>[r.county,r.name,r.votes,r.field,r.value,r.pdfPage]).sort());
 for(const [label,n] of [['号次',69],['性别',68],['正式当选人',21],['推荐政党',66]])assert.equal(out.all.metrics.find(x=>x.label===label).complete,n);
 for(const r of proof.holdNomination){const x=cs.find(c=>c.county===r.county).candidates.find(c=>c.name===r.name);if(['苗栗縣','臺南縣'].includes(r.county)){assert.equal(x.party,r.value);assert.equal(x.nominationEvidence.source,'sources/history-expansion/mayor-1989-miaoli-tainan-nominations.json');}else assert.equal(x.party,null);}
 assert.equal(records.filter(c=>c.elected===true).length,21);assert.equal(records.filter(c=>c.sourceStatus.includes('同期研究表1')).length,41);
});
test('reject any altered study identity, votes, source, or unsupported field',async()=>{
 for(const mutate of [p=>p.source.sha256='bad',p=>p.adoption[0].votes++,p=>p.adoption[0].name='错误',p=>p.adoption[0].field='party',p=>p.adoption[0].value='女',p=>p.adoption[0].pdfPage=13]){
  await assert.rejects(H.loadEarlyLocalCoverage('mayor',1989,undefined,async p=>{const r=await read(p);if(p!==source)return r;const x=await r.json();mutate(x);return {ok:true,json:async()=>x};}),/同期研究候选字段不符/);
 }
});

