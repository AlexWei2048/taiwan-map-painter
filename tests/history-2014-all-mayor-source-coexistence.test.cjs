const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),H=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'}),Names=require(path.join(root,'candidate-name-normalization.js'));
const dirs=['2014-four-county-mayor-three-source-replay','2014-east-four-county-mayor-three-source-replay','2014-north-five-county-mayor-three-source-replay','2014-south-three-county-mayor-three-source-replay','2014-metro-central-south-mayor-three-source-replay','2014-metro-newtaipei-kaohsiung-mayor-three-source-replay','2014-metro-taipei-taoyuan-mayor-three-source-replay'];
test('all 22 independent 2014 mayor source scopes coexist without overwriting original votes, stats, roster or unrelated evidence',async()=>{
 const s=read('assets/history-local-2014.json'),e=read('reports/coverage-evidence-v2.json'),savedS=structuredClone(s),savedE=structuredClone(e),paths=dirs.map(d=>'sources/history-expansion/research/'+d+'/proof.json'),proofs=Object.fromEntries(paths.map(p=>[p,read(p)])),counties=paths.flatMap(p=>Object.keys(proofs[p].counties));
 A.equal(new Set(counties).size,22);
 const o=await H.prepareOptions(s,'mayor',{evidence:e,fetcher:async u=>proofs[u]?{ok:true,json:async()=>proofs[u]}:{ok:false}});
 A.deepEqual(s,savedS);A.deepEqual(e,savedE);
 for(const p of paths)A.deepEqual(o.evidence.entries.filter(x=>x.voteVerificationReport===p).map(x=>x.county).sort(),Object.keys(proofs[p].counties).sort());
 A.deepEqual(o.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(e.entries[i])).map(v=>v.county).sort(),counties.slice().sort());
 for(const norm of [N,v=>Names.convert(v,N)]){const rows=H.analyze(s,'mayor',norm,{evidence:o.evidence}).counties;const aliases={'新北市／台北县':'新北市','桃园市／桃园县':'桃园市'};A.deepEqual(rows.map(x=>aliases[x.county]||x.county).sort(),counties.slice().sort());for(const x of rows){A.equal(x.sourceState,'verified');A.deepEqual(x.verificationSummary,{passed:2,conflicts:0,unread:0,total:2});}}
});
