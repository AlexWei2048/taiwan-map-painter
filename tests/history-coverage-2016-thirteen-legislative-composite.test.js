'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const C=require('../history-coverage.js'), s=require('../assets/history-legislative-2016.json'), t=require('../assets/history-legislative-turnout-2016.json'), e=require('../reports/coverage-evidence-v2.json'), m=require('../assets/history-legislative-candidates.js')['2016'].candidates;
const groups=['islands','east-chiayi','north-three','hsinchu-county','nantou-county','miaoli-county','yunlin-county'];
const dirs=groups.map(n=>'sources/history-expansion/research/2016-'+n+'-legislative-four-ballots-source/evidence.json');
const proofs=Object.fromEntries(dirs.map(d=>[d,require('../'+d)]));
s.candidacies=s.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);
const counties=dirs.flatMap(d=>Object.keys(proofs[d].counties)).sort();
const run=async miss=>C.prepareOptions(s,'legislative',{turnout:t,evidence:e,fetcher:async url=>({ok:!!proofs[url]&&url!==miss,json:async()=>proofs[url]})});
const analysis=opts=>C.analyze(s,'legislative',undefined,opts).counties;
test('combined actual runtime verifies exactly 13 distinct county source scopes; all other counties and geography equal', async()=>{
 const raw=JSON.stringify(s), old=analysis({turnout:t,evidence:e}), out=await run(), rows=analysis(out);
 assert.equal(counties.length,13);assert.equal(new Set(counties).size,13);
 assert.deepEqual(counties,['云林县','南投县','嘉义市','基隆市','宜兰县','新竹县','新竹市','澎湖县','花莲县','苗栗县','连江县','金门县','台东县'].sort());
 for(const r of rows){const prior=old.find(x=>x.county===r.county);if(counties.includes(r.county)){assert.notEqual(prior.sourceState,'verified');assert.equal(r.sourceState,'verified');assert.equal(r.status,'core');assert.deepEqual(r.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});assert.deepEqual(r.geographyGaps,prior.geographyGaps);}else assert.deepEqual(r,prior);}
 assert.equal(JSON.stringify(s),raw);
 const keys=new Set(counties),pick=x=>x.entries.filter(r=>r.year!==2016||r.office!=='legislative'||!keys.has(r.county));assert.deepEqual(pick(out.evidence),pick(e));
});
test('each independently unavailable source only withholds its own county scope group',async()=>{
 for(const miss of dirs){const rows=analysis(await run(miss));const expected=counties.filter(c=>!Object.hasOwn(proofs[miss].counties,c));assert.deepEqual(rows.filter(r=>counties.includes(r.county)&&r.sourceState==='verified').map(r=>r.county).sort(),expected);}
});
test('previous six 2020 markers and seven new markers coexist exactly; dual-entry pins exact loader SHA',()=>{
 const loader=fs.readFileSync(path.join(__dirname,'../history-loader.js'),'utf8');
 const old=['nantou','yunlin','pingtung','changhua','chiayi','hsinchu'].map(n=>n+'-county2020-four-ballots-source-v1');
 for(const marker of [...groups.map(g=>'legislative2016-'+g+'-four-ballots-source-v1'),...old,'miaoli-county2020-four-ballots-source-v1','keelung-city2020-four-ballots-source-v1'])assert.equal(loader.split(marker).length,2);
 const b=Buffer.from(loader),sha=crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
 for(const f of ['index.html','map-v60.html'])assert(fs.readFileSync(path.join(__dirname,'..',f),'utf8').includes('history-loader.js?v=loader-'+sha));
});
