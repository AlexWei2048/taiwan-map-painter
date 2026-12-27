'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const path='sources/history-expansion/research/1990-qingshui-term-incumbency/evidence.json',proof=require('../'+path);
const fetcher=p=>async raw=>{const k=raw.split('?')[0];try{return{ok:true,json:async()=>structuredClone(k===path?p:require('../'+k))}}catch{return{ok:false}}};
const read=p=>C.loadEarlyLocalCoverage('township',1990,norm,fetcher(p));
test('1990 清水原乡志列名五人非当届现任：仅旁证，原票及正式候选任务不变',async()=>{
 const penghuPath='sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json',penghuRaw=require('../'+penghuPath),originalPenghu=structuredClone(penghuRaw),originalProof=structuredClone(proof);
 const result=await read(proof);assert.deepEqual(await read(proof),result);assert.deepEqual(penghuRaw,originalPenghu);assert.deepEqual(proof,originalProof);
 const c=result.counties.find(x=>x.county==='原台中县'),z=c.centralEarlySections.find(s=>s.title==='1990清水镇乡志现任旁证（非当届正式名册）');
 assert.equal(result.counties.length,14);
 assert.deepEqual(z.rows,[['杨勇男','否','待核','待核'],['高育鸿','否','待核','待核'],['吴金生','否',20218,'乡志当选线索'],['蔡政郎','否','待核','待核'],['杨丁财','否','待核','待核']]);
 assert.deepEqual(c.centralEarlySections.find(s=>s.title==='原台中县乡镇长资料').rows[0],['清水镇','吴金生',20218,'杨勇男、高育鸿、吴金生、蔡政郎、杨丁财']);
 assert.ok(c.earlyAuditGaps.some(x=>x.field==='incumbent_at_election'));
 assert.ok(c.earlyAuditGaps.some(x=>x.field==='candidate_results'));
 assert.ok(c.earlyAuditGaps.some(x=>x.field==='party'));
 assert.equal(result.counties.filter(x=>x.centralEarlySections?.some(y=>y.title===z.title)).length,1);
 for(const [office,year] of [['mayor',1989],['council',1990]]){const r=await C.loadEarlyLocalCoverage(office,year,norm,fetcher(proof));assert.ok(!r.counties.some(c=>c.centralEarlySections?.some(s=>s.title===z.title)))}
});
test('1990 清水错误候选/身份/票/党/任期/来源不接受',async()=>{
 for(const alter of [p=>p.records[0].name+='異',p=>p.records[0].incumbentAtElection=true,p=>p.priorOffice.term10End='1989-02-28',p=>p.source.sha256='0'.repeat(64),p=>p.records[2].votes++,p=>p.records[2].nomination='中國國民黨']){const p=structuredClone(proof);alter(p);await assert.rejects(()=>read(p),/清水镇长任期旁证不符/)}
});
