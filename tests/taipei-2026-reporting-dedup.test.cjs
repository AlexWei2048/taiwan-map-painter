'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),H=require('../scripts/council-reporting-taipei-table-intake-audit.cjs');
for (const b of ['plains','mountain']) test('Taipei '+b+' archive and tables do not double-count',()=>{
 const file='assets/village-precincts/2026-council-reporting-63000-'+b+'-workbook-786-expanded.json';
 const formal='assets/village-elections/2026-council-'+b+'/63000.json';
 const read=x=>require('../'+x);const a=H.audit(read,b,file);
 A.deepEqual(a,b==='plains'?{linked:448,archiveOnly:0,statisticsAlreadyPublished:1792}:{linked:445,archiveOnly:0,statisticsAlreadyPublished:1780});
 for(const change of [x=>x.units[0].statistics.invalid_votes++,x=>x.units[0].votes[0][1]++,x=>x.units[0].stationIds.push('1330')])
  A.throws(()=>H.audit(p=>{if(p!==formal)return read(p);const x=structuredClone(read(p));change(x);return x;},b,file));
});

