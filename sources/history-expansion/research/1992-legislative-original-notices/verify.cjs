'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../../..');
const src = require('./source.json');
const actual = require(path.join(root,'assets/history-legislative-1992.json'));
const partyPath = path.join(root,'history-legislative-party.js');
const partyData = require(partyPath);
const csv = name => {
  const [header,...lines] = fs.readFileSync(path.join(__dirname,name),'utf8').trimEnd().split('\n').map(s=>s.split(','));
  return lines.map(row => {
    assert.equal(row.length,header.length);
    return Object.fromEntries(header.map((k,i)=>[k,row[i]]));
  });
};
const [rulePDF, winnersPDF] = process.argv.slice(2);
for (const [file,doc] of [[rulePDF,src.electionNotice],[winnersPDF,src.initialWinnerNotice]]) {
  if(file) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),doc.sha256);
}
const names = Object.fromEntries(Object.entries({
  縣:'县',蘭:'兰',園:'园',義:'义',東:'东',雲:'云',蓮:'莲',門:'门',連:'连'
}));
const norm = s => [...s].map(c=>names[c]??c).join('');
const regions=csv('regions.csv'), districtIds = new Set();
for (const r of regions) {
  const city = ['台北市','高雄市'].includes(r.area_raw);
  const county=city?r.area_raw:norm(r.components_raw);
  const district=city?county+['','第一选区','第二选区'][+r.number]:county;
  const match=actual.contests.find(c=>c.electorate==='regional'&&c.district_name===district&&c.county_name===county);
  assert(match,r.components_raw);
  assert(!districtIds.has(match.contest_id));
  districtIds.add(match.contest_id);
  assert.equal(match.seats,+r.seats);
  assert.equal(actual.candidacies.filter(c=>c.contest_id===match.contest_id&&c.elected_official).length,+r.seats);
}
assert.equal(regions.length,27);
assert.equal(regions.reduce((s,r)=>s+(+r.seats),0),119);
for(const g of src.regionalWomensMinimum)
  assert.equal(regions.filter(r=>r.area_raw===g.areaRaw).reduce((s,r)=>s+(+r.seats),0),g.seats);
assert.deepEqual(partyData.ERA_SEATS[1992],[src.otherSeats.national,src.otherSeats.overseas]);
assert.equal(119+Object.values(src.otherSeats).reduce((a,b)=>a+b,0),161);
assert.equal(src.regionalWomensMinimum.reduce((a,b)=>a+(b.womenMinimumAsPrinted??0),0),10);
const taskIndex = new Map(require(path.join(root,'reports/backfill-task-library.json')).records.map(r=>[r.taskId,r]));
for(const r of src.taskMappings) {
  const old=taskIndex.get(r.taskId);
  assert(old&&old.office==='legislative'&&old.year===1992&&old.county===r.county&&old.field===r.field);
}
const rows = csv('initial-winners.csv');
assert.equal(new Set(rows.map(r=>r.name_raw)).size,44);
const partyRaw = {'中國國民黨':'中国国民党','民主進步黨':'民主进步党'};
const overseasBlock=fs.readFileSync(partyPath,'utf8').split('const OVERSEAS_WINNERS={')[1].split('1995:')[0];
const overseas = Object.fromEntries([...overseasBlock.matchAll(/'([^']+)':'([^']+)'/g)].map(m=>[m[1],m[2].split(' ')]));
for(const group of ['national','overseas']) for(const [raw,key] of Object.entries(partyRaw)) {
  const official = rows.filter(r=>r.ballot===group&&r.party_raw===raw);
  const current = group==='national'?partyData.nominees(1992,key).filter(r=>r.elected).map(r=>r.name):overseas[key];
  assert.deepEqual(official.map(r=>r.name_repo),current);
  assert.equal(official.length,src.listPartySeatCountsFromInitialNotice[group][raw]);
  official.forEach((r,i)=>{assert.equal(+r.published_order_in_group,i+1);assert.equal(r.votes_raw,'');});
}
const direct=rows.filter(r=>!['national','overseas'].includes(r.ballot));
assert.equal(direct.length,8);
for(const r of direct) {
  const matches=actual.candidacies.filter(x=>x.name!==''&&x.candidate_name===r.name_repo&&x.contest_id.includes(':'+r.ballot+':')&&x.elected_official);
  assert.equal(matches.length,1,r.name_raw);
  assert.equal(matches[0].votes,+r.votes_raw);
  if(r.area) assert(matches[0].contest_id.includes(':'+norm(r.area)+':'));
  if(r.party_raw) assert.equal(matches[0].party_name,partyRaw[r.party_raw]);
}
assert.equal(rows.filter(r=>r.sex==='女').length,5);
assert(rows.every(r=>['女','男'].includes(r.sex)));
console.log('27 regional districts / 119 seats; 36 list and 8 direct initial winners matched. 44 explicit sex fields; no list votes inferred.');
