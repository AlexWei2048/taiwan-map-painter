const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-candidate-archive.js'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const ref='reports/research-handoffs/20261223-lienchiang1991-original-winners.json';
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8'));
const fetcher=async p=>({ok:true,json:()=>read(p)});
test('complete 1991 regional winner names: 219/219, Lienchiang two official winners',async()=>{
 const r=await A.load1991(fetcher),local=r.filter(x=>x.ballot==='regional'&&x.county==='連江縣');
 assert.deepEqual(local.map(x=>[x.number,x.name,x.votes,x.elected,x.gender]),[[1,'劉秋貴',309,false,'男'],[2,'楊綏生',1276,true,'男'],[3,'王慈官',830,true,'男']]);assert(local.every(x=>x.initialElectedEvidence===ref&&x.incumbent===null));
 const c=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);
 for(const [e,n] of [[c.all,219],[c.counties.find(x=>x.county==='连江县'),2]]){const m=e.metrics.find(x=>x.label==='区域当选人姓名');assert.equal(m.complete,n);assert.equal(m.total,n)}
 assert.equal(c.all.metrics.find(x=>x.label==='区域候选人完整票表').complete,13);
});
test('altered original proof values are rejected in both runtime and coverage',async()=>{
 for(const change of [p=>p.records[1].votes++,p=>p.records[0].elected=true,p=>p.source.sha256='wrong',p=>p.registration.registered=2]){
  const f=async p=>({ok:true,json:async()=>{const o=await read(p);if(p.split('?')[0]===ref)change(o);return o}});
  await assert.rejects(A.load1991(f),/1991连江首次当选原件范围不符/);await assert.rejects(C.loadExpansionCoverage('national-assembly',1991,norm,f),/1991连江首次当选原件范围不符/);
 }
});
