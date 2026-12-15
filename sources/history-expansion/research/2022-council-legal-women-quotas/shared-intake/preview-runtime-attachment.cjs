'use strict';
// Research-only preview. The repository and both input mirrors remain unchanged.
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const crypto=require('node:crypto'), vm=require('node:vm');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const unique=(xs, key)=>{const m=new Map(xs.map(x=>[key(x),x])); assert.equal(m.size,xs.length);return m;};
const countyKey=s=>s.replaceAll('臺','台').replaceAll('縣','县');
const ballotKey=s=>({plainsIndigenous:'plains', mountainIndigenous:'mountain'})[s]??s;
const sum=(xs,fn)=>xs.reduce((n,x)=>n+fn(x),0);

function applyOverlay(reconciled, metadata, input, normalize){
  assert.equal(reconciled.year,2022);assert.equal(metadata.year,2022);
  assert.equal(metadata.rows.length,215);
  assert.equal(sum(metadata.rows,d=>d.seats),910);
  const districts=unique(metadata.rows,d=>d.id), contests=unique(reconciled.contests,c=>c.contest_id);
  const elections=unique(reconciled.elections,e=>e.election_id);
  const byContest=new Map(), byDistrict=new Map(), groups=unique(input.groups,g=>g.groupId);
  assert.equal(groups.size,10);
  assert.equal(sum([...groups.values()],g=>g.groupWomenReserved),6);
  for(const [id,g] of groups){
    assert.equal(g.electionDate,'2022-11-26'); assert.equal(g.office,'council');
    assert.deepEqual(g.districtPatch,[]); // Group evidence, not district allocations.
    assert.equal(g.displayShape.id,id);
    assert.equal(g.displayShape.reserved,g.groupWomenReserved);
    assert.equal(g.displayShape.verification_status,'verified_original_notice');
    assert.ok(Number.isInteger(g.groupWomenReserved)&&g.groupWomenReserved>=0&&g.groupWomenReserved<=g.announcedSeats);
    assert.ok(g.members.length>=2);
    assert.deepEqual(g.displayShape.districts,g.members.map(m=>m.districtNumber));
    assert.ok(g.displayShape.districts.every((v,i,x)=>Number.isInteger(v)&&(i===0||v===x[i-1]+1)));
    assert.equal(sum(g.members,m=>m.seats),g.announcedSeats);
    const data=Object.freeze({...g.displayShape,districts:Object.freeze([...g.displayShape.districts])});
    for(const m of g.members){
      const d=districts.get(m.districtId),c=contests.get(m.contestId);
      assert.ok(d&&c&&!byContest.has(m.contestId)&&!byDistrict.has(m.districtId));
      assert.equal(elections.get(c.election_id)?.office,'council');
      assert.equal(elections.get(c.election_id).election_date,g.electionDate);
      assert.equal(d.number,m.districtNumber);
      assert.equal(Number(c.district_number||c.district_name.match(/第\s*0*(\d+)/)?.[1]),m.districtNumber);
      for(const actual of [d.county,c.county_name])assert.equal(countyKey(normalize(actual)),countyKey(normalize(g.county)));
      for(const actual of [d.electorate,c.electorate])assert.equal(ballotKey(actual),g.electorate);
      assert.equal(d.seats,m.seats);assert.equal(c.seats,m.seats);
      assert.equal(d.womenReserved,0);assert.equal(c.reserved_seats,0);
      assert.ok(!Object.hasOwn(d,'womenReservedGroup')&&!Object.hasOwn(c,'reserved_seats_group'));
      byContest.set(m.contestId,data);byDistrict.set(m.districtId,data);
    }
  }
  assert.equal(byDistrict.size,35);assert.equal(byContest.size,35);
  return {
    snapshot:{...reconciled,contests:reconciled.contests.map(c=>byContest.has(c.contest_id)?{...c,reserved_seats_group:byContest.get(c.contest_id)}:c)},
    districtMetadata:metadata.rows.map(d=>byDistrict.has(d.id)?{...d,womenReservedGroup:byDistrict.get(d.id)}:d),
    groups,
  };
}

// A subset of a shared group never yields a district allocation.
function summarize(view, selection=view.districtMetadata.map(d=>d.id)){
  const ids=new Set(selection), map=unique(view.districtMetadata,d=>d.id);
  assert.equal(ids.size,selection.length);
  for(const id of ids)assert.ok(map.has(id));
  const districtSeats=sum([...ids],id=>map.get(id).womenReserved);
  let groupedSeats=0;const completeGroups=[],partialGroups=[];
  for(const g of view.groups.values()){
    const count=g.members.filter(m=>ids.has(m.districtId)).length;
    if(count===g.members.length){completeGroups.push(g.groupId);groupedSeats+=g.groupWomenReserved;}
    else if(count>0)partialGroups.push(g.groupId);
  }
  return {districtSeats,groupedSeats,totalForCompleteScopes:districtSeats+groupedSeats,completeGroups,partialGroups};
}
function exercise(root){
  const input=require('./group-attachment-candidate.json');
  const read=f=>fs.readFileSync(path.join(root,f));
  const rawBody=read('assets/history-2022.json'), metaBody=read('assets/history-council-districts-2022.json');
  assert.equal(sha(rawBody),input.inputSha256['assets/history-2022.json']);
  assert.equal(sha(metaBody),input.inputSha256['assets/history-council-districts-2022.json']);
  assert.equal(sha(fs.readFileSync(path.join(__dirname,'raw/official-notice.pdf'))),input.sourceSha256);
  const raw=JSON.parse(rawBody),metadata=JSON.parse(metaBody);
  const adapter=require(path.join(root,'history-local.js'));
  const norm=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'});
  const effective=adapter.correctElectionDates(adapter.reconcile2022Council(raw,metadata,norm));
  const view=applyOverlay(effective,metadata,input,norm);
  assert.equal(JSON.stringify(raw),JSON.stringify(JSON.parse(rawBody)));
  assert.equal(JSON.stringify(metadata),JSON.stringify(JSON.parse(metaBody)));
  const restored={...view.snapshot,contests:view.snapshot.contests.map(({reserved_seats_group,...c})=>c)};
  assert.deepEqual(restored,effective); // Results, candidates, votes, seats and all other data unchanged.
  assert.deepEqual(view.districtMetadata.map(({womenReservedGroup,...d})=>d),metadata.rows);
  const explicit=read('history-2022.js').toString('utf8');
  const code=explicit.match(/ function sharedWomenText\(group\)\{\n[\s\S]*?\n \}/)?.[0];
  assert.ok(code);const label=vm.runInNewContext('('+code+')',Object.create(null),{timeout:1000});
  for(const marker of [
    'sharedWomenText(d.womenReservedGroup)||(d.womenReserved==null',
    'sharedWomenText(district.womenReservedGroup)||(district.womenReserved==null',
    'sharedWomenText(d.womenReservedGroup)||d.womenReserved,d.mapAvailable',
  ])assert.ok(explicit.includes(marker),marker);
  const rows=view.districtMetadata.filter(d=>d.womenReservedGroup).map(d=>[
    d.id,d.womenReservedGroup.id,label(d.womenReservedGroup)
  ]);
  assert.equal(rows.length,35);
  assert.equal(rows.filter(r=>r[2].includes('共享')).length,21);
  assert.equal(rows.filter(r=>r[2]==='0席').length,14);
  const total=summarize(view);assert.equal(total.districtSeats,155);
  assert.equal(total.groupedSeats,6);assert.equal(total.totalForCompleteScopes,161);
  assert.equal(total.completeGroups.length,10);assert.deepEqual(total.partialGroups,[]);
  const pos=input.groups.find(g=>g.groupWomenReserved===2);
  const partial=summarize(view,[pos.members[0].districtId]);
  assert.deepEqual(partial.partialGroups,[pos.groupId]);assert.equal(partial.groupedSeats,0);
  assert.equal(summarize(view,pos.members.map(m=>m.districtId)).groupedSeats,2);
  const negative = {
    duplicateMember: s=>{s.groups[0].members[1]=s.groups[0].members[0];},
    wrongBallot:s=>{s.groups[0].electorate='regional';},
    perDistrictAllocation:s=>{s.groups[0].districtPatch=[{value:1}];},
    wrongSeatCount:s=>{s.groups[0].members[0].seats+=1;},
    unknownContest:s=>{s.groups[0].members[0].contestId='unknown';},
  };
  for(const mutate of Object.values(negative)){
    const s=structuredClone(input);mutate(s);assert.throws(()=>applyOverlay(effective,metadata,s,norm));
  }
  const existing=structuredClone(metadata);
  existing.rows.find(d=>d.id===pos.members[0].districtId).womenReservedGroup=pos.displayShape;
  assert.throws(()=>applyOverlay(effective,existing,input,norm));
  return {total,partial,rows,
    negativeCases:Object.keys(negative).concat('alreadyAttached'),productionWrites:0,
    tested:'real reconcile2022Council and date correction; official-group overlay; actual sharedWomenText for reference/detail/CSV extraction; no browser or release'};
}
if(require.main===module){
  const one=exercise(path.resolve(process.argv[2])),two=exercise(path.resolve(process.argv[3]));
  assert.deepEqual(one,two);console.log(JSON.stringify(one,null,2));
}
module.exports={applyOverlay,summarize};
