'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),p=require('node:path');
const H=require('../scripts/council-reporting-changhua-783-glyph-audit.cjs');
const pref='assets/village-precincts/2026-council-reporting-',read=f=>JSON.parse(fs.readFileSync(p.resolve(__dirname,'..',f),'utf8'));
const m=read(pref+'extension-783-glyphs.json');
function baseline(){return {groups:Object.fromEntries(m.files.map(x=>['10007:'+x.ballot,{file:x.baseFile,rows:x.oldRows}]))};}
test('Changhua eight exact scoped glyphs append without altering previously published original rows',()=>{
 const got=H.audit(read,baseline());
 A.deepEqual([got.rows,got.statisticsFields,got.combined,got.stationRows],[8,32,1,11]);
 for(const a of m.files){const old=read(a.baseFile);const now=read(a.file);
 A.deepEqual(now.units.slice(0,a.oldRows),old.units);
 for(const x of now.units.slice(a.oldRows)){
  A.equal(x.unitId,null);A.equal(x.mappingNotProposed,true);A.equal(x.boundaryNotProposed,true);
  A.ok(x.stationEvidence.every(y=>y.station!=='0247'));
 }}
});
test('Refuse changed votes, fake new scope, repeated reporting keys or changed row provenance',()=>{
 for(const change of [
  x=>x.units.at(-1).statisticsAfter.valid_votes++,
  x=>x.units.at(-1).originalMembers.push('無證據範圍'),
  x=>x.units.at(-1).reportingKey=x.units.at(0).reportingKey,
  x=>x.units.at(-1).stationEvidence[0].signedNoticeRows[0].roleAnchorRow=0
 ]) A.throws(()=>H.audit(f=>{const d=read(f);if(f===m.files[0].file)change(d);return d;},baseline()));
});
