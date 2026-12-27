'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), A=require('../history-assembly-1996.js');
const read=p=>require('../'+p); const load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|007|01:7';
test('1996 Changhua printed current occupation changes one incumbent field only',async()=>{
 const b=await load(), source=JSON.stringify(b.regional), base=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,4)}), current=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,5)});
 assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,12)).size,42);
 const before=base.candidacies.find(x=>x.candidacy_id===id), after=current.candidacies.find(x=>x.candidacy_id===id);
 assert.deepEqual([after.candidate_name_official,after.votes,after.elected_official,after.gender,after.party_name_official],['邱志成',20576,false,'男','中國國民黨']);
 assert.equal(before.incumbent_at_election,null); assert.equal(after.incumbent_at_election,true);assert.equal(after.incumbent_source_variant,false);
 assert.equal(current.rows.filter(x=>x.candidacy_id===id).length,base.rows.filter(x=>x.candidacy_id===id).length);
 assert.ok(current.rows.filter(x=>x.candidacy_id===id).every(x=>x.incumbent===true));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 assert.deepEqual(current.candidacies.map(x=>restore(x,'incumbent_at_election')),base.candidacies);assert.deepEqual(current.rows.map(x=>restore(x,'incumbent')),base.rows);
 for(const k of ['contests','elections','townProfiles','listGroups','regionalNational','geography'])assert.deepEqual(current[k],base[k]);
 assert.equal(JSON.stringify(b.regional),source);
});
test('1996 Changhua rejects stale vote, identity, occupation or source hash',async()=>{
 const b=await load(); for(const [field,value] of [['votes',20575],['name','邱志誠'],['originalOccupation','曾任國大代表'],['proposedIncumbent',false]]){const bad=structuredClone(b.incumbentEvidence);bad[4].records[0][field]=value;assert.throws(()=>A.incumbentAdjudications(b.regional,bad),/彰化職業欄現任逐人裁定不符/);}
 const bad=structuredClone(b.incumbentEvidence);bad[4].document.sha256='0'.repeat(64);assert.throws(()=>A.incumbentAdjudications(b.regional,bad),/彰化職業欄現任逐人裁定不符/);
});
test('1996 Changhua public coverage counts newly confirmed individual',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const county=result.counties.find(x=>x.county==='彰化县'||x.county==='彰化縣'), m=county.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total],[3,25]);
});

test('1996 adapter is independently versioned in both entry pages and preloader',async()=>{
 const fs=require('node:fs'),loader=require('../history-loader.js'),entries=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"']+)/)?.[1]);assert.equal(entries[0],entries[1]);assert.ok(entries[0].endsWith('-metro2010-glyph18-v1-finalmetro2014-code-name-v1-assembly96-changhua-occupation-v1-taoyuan2012-stable157-v1-miaoli-changhua2012-stable69-v1-taoyuan2008-stable307-v1-miaoli-changhua2008-stable90-v1-keelung1994-wu-baoyu-v1-taoyuan2014-kanglang-display-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-chiayi2024-rows1-sanhe2024-tv63-v1-town13-source1-council-rows1-penghu1989-station92-v1-lanyu1994-township-map-v1-hsinchu2008-stable22-v1-metro2008-stable226-v1-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1-lanyu-partial-count-v1-assembly96-taichung-county-first-candidacy-v1-township-unknown-candidate-v1-assembly96-pingtung-first-candidacy-v1-pingtung-by-winners-v1-kaohsiung1989-initial-vote-correction-v1-pr168-southeast-v1-pr291-chen-incumbent-v1-jianshi1998-final-partial-v1-taitung-lugu-winners-v1-dialog-null-v2-yunlin2022-source-replay-v1-kinmen2018-source-replay-v1-taipei1989-tenure5-v1-taipei1989-tenure3-v1-hsinchu1994-bridged-tenure6-v1-pr414-partial-township-count-v1-lienchiang2022-council-town-replay-v1-council-town-count-display-v1-penghu2022-council-town-replay-v1-keelung1994-nonincumbent2-v1-pingtung1998-2002-council-town-replay-v1-township1994-overview-scope-v1-kh96-term-v1-assembly1996-nangan-partial-v1-keelung2024-president-source-v1-taipei-newtaipei2020-stable5-v1-president2024-countyrefs60-v1-2012-four-county-old-glyph65-v1-yilan2005-d8-post-election-v1-yunlin1994-liao-career-v1-research-context-20261227-v1-yilan2005-link-year-guard-v2-2012-yunlin-glyph25-v1-tainan1994-four-biographies-v1-penghu1993-pingtung1999-source-replay-v1-2008-metro-glyph60-v1-legislative1989-march-notice-link-v1-assembly96-yunlin-first-candidacy-v1-2009-central-glyph43-v1-tp-hc89-v1-kh8990-v1-mayor1989-rosters4-v1-2012-south-central-glyph25-v1-assembly96-nantou-single-term-v1-2008-central-glyph45-v1-assembly96-tainan-current-occupation-v1-waipu1990-original-v1-2008-pingtung-wayao5-v1-taoyuan1990-longtan-daxi-reviewed-v1'));
 const actual=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(n.href)},body:{append:n=>{actual.push(n.src);n.onload()}}};loader.domScriptPreloader(doc)(['history-assembly-1996.js']);await loader.domScriptLoader(doc)('history-assembly-1996.js');assert.deepEqual(actual,['history-assembly-1996.js?v=20261225-assembly96-changhua-occupation-v1-assembly96-tainan-first-candidacy-v1-assembly96-tainan-county-first-candidacy-v1-assembly96-taichung-county-first-candidacy-v1-assembly96-pingtung-first-candidacy-v1-kh96-term-v1-assembly96-yunlin-first-candidacy-v1-assembly96-nantou-single-term-v1-assembly96-tainan-current-occupation-v1']);assert.deepEqual(pre,actual);
});
