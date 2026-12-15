const assert = require('node:assert/strict');
const fs = require('node:fs');
const e = require('./additional-incumbents.json');
const asset = process.argv[2] || 'assets/history-local-1994-council.json';
const imageDir=process.argv[3];
const crypto=require('node:crypto');
if(imageDir)for(const p of e.pages){
  const f=fs.readFileSync(imageDir+'/019z-12-08-'+p.scan+'.jpg');
  assert.equal(crypto.createHash('sha256').update(f).digest('hex'),p.sha256);
}
const prior=require('./evidence.json');
const a=JSON.parse(fs.readFileSync(asset));
const ids=new Set();
const seats=new Set();
for(const row of e.rows){
  assert.ok(!prior.rows.some(r=>r.recordId===row.recordId));
  assert.ok(!ids.has(row.taskId) && !seats.has(row.meeting_seat_number_not_ballot));
  ids.add(row.taskId);seats.add(row.meeting_seat_number_not_ballot);
  const d=a.districts.find(d=>d.county===e.county&&d.number===row.district);
  const c=d.candidates.find(c=>c[0]===row.ballot);
  assert.deepEqual(c.slice(0,3),[row.ballot,row.original_name,row.votes]);
  assert.equal(d.incumbent_sources?.[row.ballot]?.value??null,row.before);
  assert.equal(row.recommended,true);
}
assert.equal(e.rows.length,6);
console.log('6 empty incumbency fields match main and do not overlap the previous 14; '+(imageDir?'3 source image fingerprints verified.':'source image fingerprint verification not requested.'));
