'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const n=v=>norm(String(v??'').normalize('NFKC')).replaceAll('臺','台').trim();
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const proof=read('sources/history-1998-kinmen-winner-reconciliation-20261202.json'),file='assets/history-local-1998.json',archive='assets/history-council-town-1998.json',s=read(file),a=read(archive);
const ds=s.contests.filter(d=>d.contest_id===proof.contestId);
const cs=s.candidacies.filter(c=>c.contest_id===proof.contestId);
const expected=new Map(proof.records.map(r=>[r[0],r]));
const target=cs.find(c=>Number(c.ballot_number)===26),profile=proof.rawProfile.split(',').map(x=>x.trim());
const mismatch=cs.filter(c=>expected.get(Number(c.ballot_number))?.[3]!==c.elected_official);
const valid=ds.length===1&&ds[0].valid_votes===26310&&[15,16].includes(ds[0].seats)&&profile[11]==='44'&&profile[12]==='16'&&cs.length===44&&new Set(cs.map(c=>Number(c.ballot_number))).size===44&&proof.records.length===44&&proof.records.filter(r=>r[3]).length===16&&cs.every(c=>{const r=expected.get(Number(c.ballot_number));return r&&n(c.candidate_name_official||c.candidate_name)===n(r[1])&&c.votes===r[2]})&&target&&target.votes===861&&n(target.candidate_name)==='欧阳彦木'&&mismatch.every(c=>c===target)&&mismatch.length<=1;
if(!valid){console.log('KINMEN_1998_RECONCILIATION '+JSON.stringify({applied:false,reason:'Strict full roster guard refused change',contests:ds.length,candidates:cs.length,seats:ds[0]?.seats,mismatch:mismatch.map(c=>[c.ballot_number,c.candidate_name,c.elected_official]),differentNamesOrVotes:cs.filter(c=>{const r=expected.get(Number(c.ballot_number));return !r||n(c.candidate_name_official||c.candidate_name)!==n(r[1])||c.votes!==r[2]}).map(c=>[c.ballot_number,c.candidate_name,c.votes])}));process.exit(0)}
const rows=s.rows.filter(r=>r.type==='council'&&r.county===ds[0].county_name&&r.electorate==='regional'&&r.district===ds[0].district_name&&Number(r.number)===26&&n(r.name)==='欧阳彦木');
if(rows.filter(r=>r.level==='district'&&r.votes===861).length!==1||rows.some(r=>r.elected!==target.elected_official)){console.log('KINMEN_1998_RECONCILIATION '+JSON.stringify({applied:false,reason:'row guard refused change'}));process.exit(0)}
if(target.elected_official===true&&ds[0].seats===16){console.log('KINMEN_1998_RECONCILIATION already applied');process.exit(0)}
const previous={elected:target.elected_official,mark:target.elected_mark,seats:ds[0].seats};
target.elected_official=true;target.elected_mark='*';target.elected_source={method:'official_candidate_register_and_NCCU',source_url:proof.source,report:'sources/history-1998-kinmen-winner-reconciliation-20261202.json',previous};
ds[0].seats=16;
for(const r of rows){r.elected=true;r.electedMark='*'}
if(cs.filter(c=>c.elected_official).length!==16)throw Error('Kinmen certified seat reconciliation failed');
const content=JSON.stringify(s)+'\n';fs.writeFileSync(path.join(root,file),content);a.baseSnapshotSha256=crypto.createHash('sha256').update(content).digest('hex');fs.writeFileSync(path.join(root,archive),JSON.stringify(a)+'\n');
console.log('KINMEN_1998_RECONCILIATION '+JSON.stringify({applied:true,previous,corrected:{elected:true,seats:16},rows:rows.length,candidateCount:cs.length,votes:target.votes}));
