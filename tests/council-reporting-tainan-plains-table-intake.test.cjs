const t=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const f='assets/village-elections/2026-council-plains/67000.json',old='assets/village-precincts/2026-council-reporting-67000-plains-positive-originals.json';
const audit=require('../scripts/council-reporting-tainan-plains-table-intake-audit.cjs').audit;
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
t('Tainan reporting-to-table crosswalk disallows counting six linked groups twice',()=>{
 a.deepEqual(audit(read,old,true),{linked:6,unicode:1,statisticsAlreadyPublished:24,allGroups:116});
 a.equal(audit(read,'assets/village-precincts/2026-council-reporting-67000-plains-expanded.json',false).linked,0);
 for(const mutate of [
  x=>{x.units.find(u=>u.stationIds.includes('0359')).nameOfficial='其他里'},
  x=>{x.units.find(u=>u.stationIds.includes('0748')).votes[0][1]++},
  x=>{x.units.find(u=>u.stationIds.includes('0676')).stationIds.push('0673')},
 ])assertFails(mutate);
});
function assertFails(change){const d=read(f); change(d); a.throws(()=>audit(p=>p===f?d:read(p),old,true));}
