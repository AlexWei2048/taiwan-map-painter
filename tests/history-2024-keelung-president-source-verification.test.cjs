'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),E=require('../scripts/village-evaluation.cjs');
const file='assets/village-elections/2024-president-regional/10017.json';
const s=require('../'+file),formal=require('../assets/history-president-2024.json'),proof=require('../reports/research-handoffs/20261226-keelung-2024-president-source-verification.json');
test('Keelung 2024 presidential county candidate references and seven parent towns use actual unchanged votes',()=>{
 assert.equal(s.units.length,157);assert.equal(s.units.flatMap(u=>u.votes).length,471);assert.ok(s.units.every(u=>Object.keys(u.statistics).length===4));
 assert.deepEqual(C.validate(s),[]);assert.deepEqual(R.reconcile(s),{checks:56,issues:[]});
 const totals=s.candidates.map(c=>{const f=formal.candidacies.find(r=>r.candidacy_id===c.candidacyRef);assert.ok(f&&f.contest_id==='president:2024:基隆市');const v=s.units.reduce((sum,u)=>sum+u.votes.find(([id])=>id===c.id)[1],0);assert.equal(v,f.votes);return v});
 assert.deepEqual(totals,[58195,76079,84507]);
 const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
 assert.deepEqual(fields.map(k=>s.units.reduce((a,u)=>a+u.statistics[k],0)),[218781,1584,220365,312207]);
 assert.deepEqual(proof.countsAdded,{votes:0,statistics:0,newlyCrossCheckedVillageStatisticsDirect:625,newlyCrossCheckedVillageStatisticsArithmetical:3});
 const q=s.verification.nccu;assert.equal(q.coverage,'village_turnout_statistics_only_and_county_party_vote_totals');assert.equal(q.villageCandidateVotesCrosschecked,false);assert.equal(q.countyCandidateVotesCrosschecked,true);
 for(const name of proof.nccu.invalidNotPrinted){const u=s.units.find(u=>u.townOfficial+u.nameOfficial===name);assert.ok(u);assert.equal(u.statistics.invalid_votes,0);assert.equal(u.statistics.valid_votes,u.statistics.ballots_cast)}
 const old=structuredClone(s);old.verification.nccu={status:'unchecked'};for(const c of old.candidates)c.candidacyRef=c.candidacyRef.replace('基隆市','南投县');
 const previous=E.evaluate({...old,file},{issues:[]},[],[],null),current=E.evaluate({...s,file},{issues:[]},[],[],null);
 assert.equal(previous.source.nccu,'unchecked');assert.equal(current.source.nccu,'record');assert.deepEqual({...current,source:previous.source},previous);
 assert.equal(current.status.sources,'partial_verified');assert.equal(current.status.boundary,'unknown');
 const registry=require('../assets/village-geography.json'),g=require('../assets/village-history/2023-09-28/10017.json'),features=C.usableVillageFeatures(s,g).filter(f=>f.county===s.county),oldmap=C.shardReferenceMatches(old,features),map=C.shardReferenceMatches(s,features);
 assert.equal(map.size,157);assert.deepEqual(map,oldmap);assert.deepEqual(C.shardGeometrySelection(registry,s),C.shardGeometrySelection(registry,old));
});
test('only the Keelung 2024 presidential shard receives the new data revision',async()=>{
 const src=fs.readFileSync('history-villages.js','utf8'),start=src.indexOf('async function shard(entry)'),code=src.slice(start,src.indexOf('\n',start)),defs=src.split('\n').filter(l=>/^const (penghuShiliRevisionFiles|historicReferenceRevisionFiles)=/.test(l)).join('\n');
 const seen=[],load=new Function('json','C','shardCache',defs+'\n'+code+';return shard;')(async url=>{seen.push(url);return{}},{validate:()=>[]},new Map());
 const manifest=require('../assets/village-elections/manifest.json'),paths=[...new Set(manifest.datasets.flatMap(d=>d.counties.map(c=>c.file)))];for(const p of paths)await load({file:p});
 assert.deepEqual(seen.filter(x=>x.includes('keelung2024-president-source-v1')),[file+'?v=20261226-keelung2024-president-source-v1']);
 const L=require('../history-loader.js'),actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};
 L.domScriptPreloader(doc)(['history-villages.js']);await L.domScriptLoader(doc)('history-villages.js');assert.deepEqual(actual,pre);assert.ok(actual[0].endsWith('-township-unknown-candidate-v1-keelung2024-president-source-v1-taipei-newtaipei2020-stable5-v1-president2024-countyrefs60-v1-2012-four-county-old-glyph65-v1-2012-yunlin-glyph25-v1-2008-metro-glyph60-v1-2009-central-glyph43-v1-2012-south-central-glyph25-v1-2008-central-glyph45-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-1996-1998-central-glyph14-v1'));
 const versions=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)[1]);assert.equal(versions[0],versions[1]);assert.ok(versions[0].endsWith('-assembly1996-nangan-partial-v1-keelung2024-president-source-v1-taipei-newtaipei2020-stable5-v1-president2024-countyrefs60-v1-2012-four-county-old-glyph65-v1-yilan2005-d8-post-election-v1-yunlin1994-liao-career-v1-research-context-20261227-v1-yilan2005-link-year-guard-v2-2012-yunlin-glyph25-v1-tainan1994-four-biographies-v1-penghu1993-pingtung1999-source-replay-v1-2008-metro-glyph60-v1-legislative1989-march-notice-link-v1-assembly96-yunlin-first-candidacy-v1-2009-central-glyph43-v1-mltn89-v1-tp-hc89-v1-kh8990-v1-mayor1989-rosters4-v1-2012-south-central-glyph25-v1-assembly96-nantou-single-term-v1-2008-central-glyph45-v1-assembly96-tainan-current-occupation-v1-waipu1990-original-v1-2008-pingtung-wayao5-v1-2009-nantou-pingtung-glyph8-v1-taoyuan1990-longtan-daxi-reviewed-v1-dongshi-single-candidate-v1-kinmen2026-source-replay-v1-penghu2026-source-replay-v1-lanyu1990-inauguration-scan-v1-yilan1990-suao-toucheng-tenure7-v1-quota-provenance-v8-later-service-witness-v1-mayor2026-20-source-replay-v1-2004-2005-central-glyph46-v1-2001-2002-central-glyph26-v1-provincial1994-continuity-v1-lienchiang2026-source-replay-v1-taipei2026-protected-mayor-name-v1-1996-1998-central-glyph14-v1-chiayi2026-source-replay-v1-qingshui1990-tenure5-v1-2026-shared-quota-label-v1-hsinchu1990-term2-roster-v1-lienchiang1998-regional-source-replay-v1-daxi1990-museum-replay-v1-kinhu2003-notice-report-v1'));
});
