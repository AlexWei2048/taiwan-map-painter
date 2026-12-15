'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const Local=require('../history-local.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const raw=require('../assets/history-2022.json'),meta=require('../assets/history-council-districts-2022.json');
test('2022 official shared women quotas preserve raw votes and avoid allocating group seats',()=>{
 const before=JSON.stringify(raw),metadataBefore=JSON.stringify(meta);
 const result=Local.reconcile2022Council(raw,meta,norm),cs=result.contests.filter(c=>c.election_id==='2022-council');
 const members=cs.filter(c=>c.reserved_seats_group),groups=new Map(members.map(c=>[c.reserved_seats_group.id,c.reserved_seats_group]));
 assert.equal(cs.length,215);assert.equal(cs.reduce((s,c)=>s+c.seats,0),910);
 assert.equal(members.length,35);assert.equal(groups.size,10);
 assert.equal(members.filter(c=>c.reserved_seats_group.reserved>0&&c.reserved_seats===null).length,21);
 assert.equal(members.filter(c=>c.reserved_seats_group.reserved===0&&c.reserved_seats===0).length,14);
 assert.equal(cs.reduce((s,c)=>s+(c.reserved_seats??0),0),155);
 assert.equal([...groups.values()].reduce((s,g)=>s+g.reserved,0),6);
 assert.equal(result.rows,raw.rows);assert.equal(result.candidacies,raw.candidacies);
 assert.equal(JSON.stringify(raw),before);assert.equal(JSON.stringify(meta),metadataBefore);
 assert.deepEqual(Local.reconcile2022Council(result,meta,norm),result);
 for(const c of members){const g=c.reserved_seats_group;assert.ok(g.source&&g.contestIds.includes(c.contest_id));assert.equal(g.verification_status,'verified_original_notice');}
 const missing=structuredClone(meta),row=missing.rows.find(d=>d.womenReservedGroup);delete row.womenReservedGroup;
 assert.throws(()=>Local.reconcile2022Council(raw,missing,norm),/共享妇保组范围不完整/);
 const wrong=structuredClone(meta);wrong.rows.find(d=>d.womenReservedGroup).womenReservedGroup.electorate='regional';
 assert.throws(()=>Local.reconcile2022Council(raw,wrong,norm),/共享妇保选区核验失败/);
});
