'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
const L=require('../history-legislative.js'),source=require('../sources/history-legislative-2001-2004-original-roster-counts.json');
const fetcher=async url=>({ok:true,json:async()=>JSON.parse(await fs.readFile(url.split('?')[0],'utf8'))});
for(const year of [2001,2004])test(year+' original candidate roster county totals and elected counts reconcile to runtime',async()=>{
 const s=await L.load(year,fetcher),r=source.years[year],actual={};
 const ds=s.contests.filter(d=>d.electorate==='regional'),by=new Map(ds.map(d=>[d.contest_id,d.county_name]));
 assert.equal(ds.length,r.districtCount);
 for(const c of s.candidacies){const county=by.get(c.contest_id);if(!county)continue;const a=actual[county]||={candidates:0,elected:0};a.candidates++;if(c.elected_official)a.elected++;}
 assert.deepEqual(actual,r.county);
});
