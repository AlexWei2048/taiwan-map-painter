'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Local=require('../history-local.js'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const years=[1998,2002,2005,2006,2009,2010,2014,2018,2022];
for(const year of years)test('Council town detail validates all candidates and preserves base '+year,()=>{
 const raw=fs.readFileSync(path.join(root,'assets',year===2022?'history-2022.json':'history-local-'+year+'.json'));
 const s=JSON.parse(raw),a=JSON.parse(fs.readFileSync(path.join(root,'assets','history-council-town-'+year+'.json')));
 assert.equal(a.baseSnapshotSha256,crypto.createHash('sha256').update(raw).digest('hex'));
 const before=JSON.stringify(s);const by=Local.validateCouncilTownArchive(s,a);
 assert.equal(Object.keys(by).length,a.contests.length);assert.equal(JSON.stringify(s),before);
 assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),a.contests.reduce((n,c)=>n+c.rows.length,0));
 const bad=structuredClone(a);bad.contests[0].rows[0].votes++;
 assert.throws(()=>Local.validateCouncilTownArchive(s,bad),/对账/);
 const dup=structuredClone(a);dup.contests[0].rows.push(dup.contests[0].rows[0]);
 assert.throws(()=>Local.validateCouncilTownArchive(s,dup),/重复/);
});
