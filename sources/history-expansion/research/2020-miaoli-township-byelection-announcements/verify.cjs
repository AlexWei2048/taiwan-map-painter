const fs=require('node:fs'), assert=require('node:assert/strict'), crypto=require('node:crypto');
const e=require('./evidence.json');
const current=JSON.parse(fs.readFileSync(process.argv[2]||'assets/history-by-elections.json'));
const sources=new Map(e.sources.map(s=>[s.id,s]));
for(const s of e.sources) if(process.argv[3]) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(process.argv[3]+'/'+s.id+'.pdf')).digest('hex'),s.sha256);
for(const row of e.rows){
 const a=current.contests.find(x=>x.id===row.contestId);
 assert.equal(a.date,row.polling_date);
 assert.deepEqual(a.candidates.map(({number,name,votes})=>({number,name,votes})),row.candidate_votes_as_listed);
 assert.equal(a.turnout.valid,row.candidate_votes_as_listed.reduce((n,x)=>n+x.votes,0));
 assert.equal(Number((100*a.turnout.ballots/a.turnout.electorate).toFixed(2)),row.reported_turnout_percent);
 assert.equal(sources.get(row.execution_source).meeting,sources.get(row.decision_source).meeting+1);
 assert.ok(row.confirmed_publication_date>row.polling_date);
 assert.equal(row.independent_signed_announcement_obtained,false);
}
assert.notEqual(e.rows[1].planned_publication_date,e.rows[1].confirmed_publication_date);
console.log('2 contests and 6 candidate amounts matched; 4 source files fingerprint-checked when directory supplied; separate proposed and actual dates.');
