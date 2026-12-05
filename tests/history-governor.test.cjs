'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../history-governor.js'),d=require('../assets/history-governor-1994.json');
const copy=()=>JSON.parse(JSON.stringify(d));
test('governor snapshot reconciles province, county and township; only one legal seat',()=>{assert.deepEqual(api.validate(d),[]);assert.equal(d.contests.length,1);assert.equal(d.contests[0].seats,1);assert.equal(d.countyProfiles.length,21);assert.equal(d.townProfiles.length,336)});
test('reject modified local vote, false local winner and artificial second contest',()=>{const a=copy();a.rows[0].votes++;assert.ok(api.validate(a).length);const b=copy();b.rows[0].elected=!b.rows[0].elected;assert.ok(api.validate(b).length);const c=copy();c.contests.push({...c.contests[0]});assert.ok(api.validate(c).length)});
test('governor reuses the actual historical geometry builder and OpenCC without creating county contests',()=>{const shared=require('../history-presidential.js'),map=require('../assets/map-base.json'),normalize=require('../assets/opencc.js').Converter({from:'t',to:'cn'});const g=api.geometry(d,map,normalize,a=>a.join(' '),shared);assert.equal(g.counties.length,21);assert.equal(g.towns.length,335);assert.equal(g.merges.length,1);assert.equal(g.missing.length,0);assert.ok(g.counties.every(x=>x.id.startsWith('governor:1994:')));assert.equal(d.contests.length,1);assert.ok(!g.countyNames.some(x=>['台北市','高雄市','金门县','连江县'].includes(x)))});
test('invalid year and failed loads are rejected; valid load is cached',async()=>{api.clearPending();await assert.rejects(api.load(1996,async()=>({ok:true,json:async()=>d})));await assert.rejects(api.load(1994,async()=>({ok:false,status:503})));let calls=0;const fetcher=async()=>{calls++;return{ok:true,json:async()=>d}};assert.equal(await api.load(1994,fetcher),d);assert.equal(await api.load(1994,fetcher),d);assert.equal(calls,1);api.clearPending()});

test('published governor snapshot records the direct NCCU vote scope and CEC township source hierarchy',()=>{
 assert.equal(d.provenance.direct_nccu_review,'verified-for-1,677-town-candidate-vote-cells');
 assert.equal(d.provenance.direct_nccu_verification.mirror_county_profiles_matched,21);
 assert.equal(d.provenance.direct_nccu_verification.mirror_town_profiles_matched,336);
 assert.equal(d.provenance.direct_nccu_verification.direct_town_candidate_votes_matched,1677);
 assert.equal(d.provenance.direct_nccu_verification.omitted_zero_vote_rows,3);
 assert.match(d.provenance.direct_nccu_verification.scope_note,/not claimed as an independent direct read/);
 assert.match(d.provenance.official_cec_scope_note,/dataLevel=C/);
 assert.equal(d.townProfiles.length,336);
 assert.equal(d.rows.filter(r=>r.level==='town').length,1680);
});
