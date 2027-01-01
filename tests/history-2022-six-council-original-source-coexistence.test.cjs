'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),H=require('../history-coverage.js');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),snapshot=read('assets/history-2022.json'),evidence=read('reports/coverage-evidence-v2.json');
const scopes=[['新竹市','hsinchu-city'],['基隆市','keelung-city'],['嘉义县','chiayi-county'],['宜兰县','yilan-county'],['台东县','taitung-county'],['花莲县','hualien-county']].map(([county,slug])=>({county,report:'sources/history-expansion/research/2022-'+slug+'-council-original-source/proof.json'})).map(x=>({...x,proof:read(x.report)}));
const select=(o,county)=>o.entries.find(x=>x.year===2022&&x.office==='council'&&x.county===county);
const selected=e=>scopes.map(x=>select(e,x.county)?.sourceVerified===true);
async function prepare(badCounty){const visited=[],s=structuredClone(snapshot),e=structuredClone(evidence),options=await H.prepareOptions(s,'council',{evidence:e,fetcher:async p=>{visited.push(p);const scope=scopes.find(x=>x.report===p);if(!scope)return {ok:false};const proof=structuredClone(scope.proof);if(scope.county===badCounty)proof.candidates[0][5]='错名';return {ok:true,json:async()=>proof}}});A.deepEqual(s,snapshot);A.deepEqual(e,evidence);for(const x of scopes)A.equal(visited.filter(p=>p===x.report).length,1);return options.evidence;}
test('six independent 2022 council sources coexist and each proof mutation rejects only its exact county',async()=>{
 A.deepEqual(selected(evidence),[false,false,false,false,false,false]);const complete=await prepare();A.deepEqual(selected(complete),[true,true,true,true,true,true]);const chosen=e=>e.entries.filter(x=>!scopes.some(y=>x===select(e,y.county)));A.deepEqual(chosen(complete),chosen(evidence));
 const N=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),result=H.analyze(snapshot,'council',N,{evidence:complete});
 for(const scope of scopes){A.equal(complete.verifiedChecks.filter(x=>x.report===scope.report).length,2);const c=result.counties.find(x=>x.county===scope.county);A.equal(c.verificationChecks.filter(x=>x.report===scope.report&&x.passed===true).length,2);A.equal(c.verificationSummary.conflicts,0);}
 for(const bad of scopes){const partial=await prepare(bad.county);A.deepEqual(selected(partial),scopes.map(x=>x.county!==bad.county));A.deepEqual(chosen(partial),chosen(evidence));for(const scope of scopes)A.equal(partial.verifiedChecks.filter(x=>x.report===scope.report).length,scope===bad?0:2);}
});
