const fs=require('node:fs'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const e=require('./evidence.json');
const data=JSON.parse(fs.readFileSync(process.argv[2]||'assets/history-by-elections.json'));
const norm=s=>s.replace(/[．·‧]/g,'').normalize('NFKC').replace(/\s/g,'');
for(const row of e.rows){
 const d=data.contests.find(c=>c.id===row.contest_id); assert.ok(d && d.date<row.announcement_date);
 if(row.winner_as_printed){
   const [winner,...extra]=d.candidates.filter(c=>c.elected);
   assert.equal(extra.length,0);
   assert.equal(norm(winner.name),norm(row.winner_as_printed.name));
   assert.equal(winner.votes,row.winner_as_printed.votes);
   assert.equal(winner.gender,row.winner_as_printed.gender);
   assert.equal(winner.party,'無黨籍');
 }
 if(process.argv[3])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(process.argv[3]+'/'+row.source.file)).digest('hex'),row.source.sha256);
}
assert.equal(e.rows.length,5);
assert.equal(e.rows.filter(r=>r.winner_as_printed).length,4);
console.log('5 provenance rows; 4 original notices matched archived winners; hash check when PDF directory supplied.');
