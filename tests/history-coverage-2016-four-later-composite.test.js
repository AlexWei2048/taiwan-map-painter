'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),C=require('../history-coverage.js'),s=require('../assets/history-legislative-2016.json'),turnout=require('../assets/history-legislative-turnout-2016.json'),e=require('../reports/coverage-evidence-v2.json'),m=require('../assets/history-legislative-candidates.js')['2016'].candidates;
s.candidacies=s.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);
const dirs=['islands','east-chiayi','north-three','hsinchu-county','nantou-county','miaoli-county','yunlin-county','chiayi-county','pingtung-county','changhua-county','tainan-city'];
const source=d=>`sources/history-expansion/research/2016-${d}-legislative-four-ballots-source/evidence.json`;
const sources=new Map(dirs.map(d=>[source(d),require(path.join(root,source(d)))]));
const later=new Set(dirs.slice(7).flatMap(d=>Object.keys(sources.get(source(d)).counties)));
const earlier=new Set(dirs.slice(0,7).flatMap(d=>Object.keys(sources.get(source(d)).counties)));
const verified=ev=>new Set(ev.entries.filter(x=>x.year===2016&&x.office==='legislative'&&x.sourceVerified).map(x=>x.county));
const prepared=async (n,alter=null)=>C.prepareOptions(s,'legislative',{turnout,evidence:e,fetcher:async url=>({ok:dirs.slice(0,n).some(d=>url===source(d)),json:async()=>alter&&url===source(alter)?{...structuredClone(sources.get(url)),scope:'changed'}:sources.get(url)})});
const analysis=ev=>C.analyze(s,'legislative',undefined,{turnout,evidence:ev}).counties;
test('actual sequential fetch of all 17 scopes adds only four source keys, preserves earlier and all other analysis',async()=>{
 const before=JSON.stringify(s),old=await prepared(7),now=await prepared(11),oldVerified=verified(old.evidence),newVerified=verified(now.evidence);
 assert.equal(earlier.size,13);assert.equal(later.size,4);for(const k of earlier)assert(oldVerified.has(k));
 assert.deepEqual([...newVerified].filter(k=>!oldVerified.has(k)).sort(),[...later].sort());
 assert.deepEqual([...oldVerified].filter(k=>!newVerified.has(k)),[]);
 const a=analysis(old.evidence),b=analysis(now.evidence);for(const row of b){const prior=a.find(x=>x.county===row.county);if(later.has(row.county)){assert.equal(row.sourceState,'verified');assert.equal(row.status,'core');assert.deepEqual(row.geographyGaps,prior.geographyGaps);assert.deepEqual(row.verificationSummary,{passed:3,conflicts:0,unread:0,total:3});}else assert.deepEqual(row,prior);}
 for(const entry of now.evidence.entries){if(entry.year===2016&&entry.office==='legislative'&&later.has(entry.county))continue;assert.deepEqual(entry,old.evidence.entries.find(x=>x.year===entry.year&&x.office===entry.office&&x.county===entry.county));}
 assert.equal(JSON.stringify(s),before);
 // A damaged evidence row must not silently promote that scope or suppress the other 16.
 for(const d of dirs.slice(7)){const bad=await prepared(11,d),v=verified(bad.evidence),scope=Object.keys(sources.get(source(d)).counties)[0];assert(!v.has(scope));for(const k of [...earlier,...later])if(k!==scope)assert(v.has(k),k);}
});
test('short coverage content address and prior separate HTML chains retained',()=>{
 const manifest=require('../sources/history-expansion/research/2016-four-later-legislative-composite/file-pins.json');const gh=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 const marker=dirs.slice(7).map(d=>`-legislative2016-${d}-four-ballots-source-v1`).join('');
 const loader=fs.readFileSync(path.join(root,'history-loader.js'),'utf8');assert(loader.includes(`coverageContentRevision='coverage-${gh(fs.readFileSync(path.join(root,'history-coverage.js')))}'`));assert(loader.includes(marker));
 for(const entry of ['index.html','map-v60.html']){const html=fs.readFileSync(path.join(root,entry),'utf8');assert(html.includes(`data-history-coverage-2016-later-source-chain="${marker}"`));assert(html.includes('data-history-coverage-2016-source-chain="'));assert(html.includes('data-history-coverage-source-chain="'));assert(html.includes(`history-loader.js?v=loader-${gh(Buffer.from(loader))}`));}
 assert.equal(manifest.stagedFiles&&Object.keys(manifest.stagedFiles).length,56);
});
