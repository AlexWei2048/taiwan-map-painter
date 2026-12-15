'use strict';
const a=require('node:assert/strict'), fs=require('node:fs'), p=require('node:path'), vm=require('node:vm'), crypto=require('node:crypto');
const root=p.resolve(process.argv[2]);
const read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8'));
const here=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const candidate=here('group-attachment-candidate.json');
const raw=fs.readFileSync(p.join(__dirname,'raw/official-notice.pdf'));
a.equal(crypto.createHash('sha256').update(raw).digest('hex'),candidate.sourceSha256);
const meta=read('assets/history-council-districts-2022.json'), shard=read('assets/history-2022.json');
const before=JSON.stringify({meta,shard});
const script=fs.readFileSync(p.join(root,'history-2022.js'),'utf8');
// Isolated pure display helper, no browser, filesystem, or external globals supplied.
const fn=script.match(/ function sharedWomenText\(group\)\{\n[\s\S]*?\n \}/)?.[0];
a.ok(fn); const label=vm.runInNewContext('"use strict"; ('+fn+')',Object.create(null),{timeout:1000});
a.equal(typeof label,'function');
const groups=candidate.groups, seen=new Set(), counts={positiveGroups:0,zeroGroups:0,positiveGroupMemberLabels:0};
const controls=[];
for(const group of groups){
 a.equal(group.electionDate,'2022-11-26'); a.equal(group.office,'council');
 a.ok(!group.districtPatch||group.districtPatch.length===0);
 const m=group.members;
 a.deepEqual(group.displayShape.districts,m.map(y=>y.districtNumber));
 a.equal(group.displayShape.reserved,group.groupWomenReserved);
 a.ok(group.groupWomenReserved>=0&&group.groupWomenReserved<=group.announcedSeats);
 for(const y of m){
  a.ok(!seen.has(y.contestId),y.contestId);seen.add(y.contestId);
  const cm=shard.contests.filter(c=>c.contest_id===y.contestId);
  const md=meta.rows.filter(x=>x.id===y.districtId);
  a.equal(cm.length,1);a.equal(md.length,1);
  const [c]=cm,[d]=md;
  a.equal(c.county_name,group.county);a.equal(c.electorate,group.electorate);
  a.equal(d.number,y.districtNumber);a.equal(c.seats,y.seats);a.equal(d.seats,y.seats);
  a.equal(c.reserved_seats,0);a.equal(d.womenReserved,0);
  a.equal(d.womenReservedGroup,undefined,'Existing official attachment requires fresh deduplication');
  const beforeLabel=label(d.womenReservedGroup)||d.womenReserved+'席';
  const afterLabel=label(group.displayShape);
  a.equal(beforeLabel,'0席');a.ok(afterLabel.length);
  if(group.groupWomenReserved>0){a.ok(afterLabel.includes('共享'+group.groupWomenReserved+'席')); counts.positiveGroupMemberLabels++;}
  else a.equal(afterLabel,'0席');
 }
 a.equal(m.reduce((n,y)=>n+y.seats,0),group.announcedSeats);
 if(group.groupWomenReserved>0)counts.positiveGroups++;else counts.zeroGroups++;
 controls.push({groupId:group.groupId,members:m.length,renderedLabel:label(group.displayShape),seats:group.groupWomenReserved});
}
a.equal(groups.length,10);a.equal(seen.size,35);a.equal(counts.positiveGroupMemberLabels,21);
const individualSeats=meta.rows.reduce((n,d)=>n+d.womenReserved,0);
const groupSeats=groups.reduce((n,g)=>n+g.groupWomenReserved,0);
a.equal(individualSeats,155);a.equal(groupSeats,6);a.equal(individualSeats+groupSeats,161);
a.equal(before,JSON.stringify({meta,shard}),'source data must stay byte-identical in memory');
console.log(JSON.stringify({counts,groups:controls,productionWrites:0,memberRows:seen.size,currentDistrictScalarSum:individualSeats,currentSharedGroupSeatsOmitted:groupSeats,sourceBasedCombinedControl:individualSeats+groupSeats},null,2));
