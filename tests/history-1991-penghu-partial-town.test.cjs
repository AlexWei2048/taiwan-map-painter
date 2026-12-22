const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),H=require('../history-coverage.js'),p=require('../reports/research-handoffs/20261223-penghu1991-partial-town-candidates.json');
const key='reports/research-handoffs/20261223-penghu1991-partial-town-candidates.json';
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('1991 Penghu partial candidate town returns exact, three other candidates and all denominator fields remain unknown',async()=>{
 const out=await H.loadExpansionCoverage('national-assembly',1991,undefined,fetcher),e=out.counties.find(x=>x.county==='澎湖县'),r=e.partialCandidateTownReturns;
 a.equal(e.townRows,12);a.equal(r.knownFields,12);a.equal(r.expectedFields,30);a.equal(r.missingFields,18);a.equal(r.mapRenderable,false);a.equal(p.sourceRows.length,107);
 a.deepEqual(r.towns.map(x=>x.votes),[[3767,8982],[803,2394],[346,1640],[471,1101],[115,580],[96,504]]);
 a.deepEqual([0,1].map(j=>r.towns.reduce((s,v)=>s+v.votes[j],0)),[5598,15201]);a.ok(r.towns.every(t=>Object.keys(t).length===2&&!t.statistics&&!t.share));
 const section=e.centralEarlySections.find(x=>x.title.includes('部分候选人原印得票'));a.equal(section.rows.length,6);a.ok(section.rows.every(x=>x.at(-1)==='待核'));
 const stage=require('../sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json');a.equal(stage.districts.find(x=>x.county==='澎湖縣').townReturns,null);
});
test('reject changed source cells even if county sum stays equal, and no fabricated full candidate values',async()=>{
 for(const mutate of [x=>{x.sourceRows[0][2]++;x.sourceRows[1][2]--},x=>x.townReturns[0].votes[0]++,x=>x.candidateColumns[0].number=1,x=>x.heldCountyResiduals['1']=0,x=>x.sources[1].sameTypesetting=false]){
  await a.rejects(H.loadExpansionCoverage('national-assembly',1991,undefined,async k=>{const r=await fetcher(k);if(k!==key)return r;const x=await r.json();mutate(x);return {ok:true,json:async()=>x};}),/1991澎湖部分分乡原印票核验失败/);
 }
});
