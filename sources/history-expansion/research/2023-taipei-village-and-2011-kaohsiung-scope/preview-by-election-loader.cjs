// Research-only adapter. Produces a scratch preview; never edits a manifest or production file.
'use strict';
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [repo,out]=process.argv.slice(2).map(x=>p.resolve(x));
assert(repo&&out&&out!==repo&&!out.startsWith(repo+p.sep),'output must be outside the supplied repo');
const load=f=>JSON.parse(fs.readFileSync(f));
const intake=load(p.join(__dirname,'taipei-village-intake.json'));
const cid='by:legislative:2023-01-08:台北市:3', date='2023-01-08';
const assets=p.join(repo,'assets'), contestFile=p.join(assets,'history-by-elections.json');
const [cont]=load(contestFile).contests.filter(x=>x.id===cid);
assert.equal(intake.contestId,cid);assert.equal(cont.date,date);assert.equal(cont.nature,'by-election');assert.equal(cont.districtNumber,3);
const task=load(p.join(repo,'reports/village-by-election-queue.json')).tasks.find(x=>x.id===intake.taskId);
assert.equal(task.state,'missing','already adopted or scope changed');
const oldManifest=load(p.join(assets,'village-elections','manifest.json'));
assert(!oldManifest.datasets.some(x=>JSON.stringify(x).includes(cid)||(x.year===2023&&x.office==='legislative'&&x.nature==='by-election')));
const Form=require(p.join(repo,'history-village-core.js'));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const source=load(p.join(__dirname,'evidence.json')).sources.taipei_villages;
assert.equal(hash(p.join(__dirname,'taipei-form8-original.pdf')),source.sha256);
const countyCode='63000'; // existing platform routing key, not a code transcribed from Form 8
const ids=new Map();
const candidates=cont.candidates.map(c=>{const id=cid+'#'+c.number;
 assert(!ids.has(c.number));ids.set(c.number,id);
 return {id,number:String(c.number),name:c.name,party:c.party,officialElected:c.elected,gender:c.gender,candidacyRef:null,contestId:cid};
});
assert.equal(candidates.length,3);assert.deepEqual([...ids.keys()],[1,2,3]);
const sMap={registered_voters:'electorate',ballots_cast:'ballots',valid_votes:'valid',invalid_votes:'invalid'};
const norms={'中山區':'中山区','松山區':'松山区'};
const units=intake.units.map(r=>{
 assert.equal(r.villageOfficialCode,null);assert.equal(r.unitType,'single_village');
 assert(norms[r.townNameAsPrinted]);assert(r.villageNameAsPrinted.endsWith('里'));
 const {townNameAsPrinted:t,villageNameAsPrinted:v}=r;
 const stats=Object.fromEntries(Object.entries(sMap).map(([k,v])=>[k,r.turnout[v]]));
 return {id:JSON.stringify([cid,t,v]),county:'台北市',countyOfficial:'臺北市',countyCode,
 town:norms[t],townOfficial:t,townCode:'source:'+cid+':'+t,townCodeProvenance:'internal-source-label-key',
 name:v,nameOfficial:v,sourceCode:null,memberSourceCodes:[],districtCode:'03',unitType:'village',
 statistics:stats,votes:[...ids.entries()].map(([n,id])=>[id,r.votesByBallotNumber[n]]),
 verification:'source_and_parent_reconciled',boundaryStatus:'missing',comparability:'unverified',
 evidenceId:r.evidenceId,pdfPage:r.pdfPage,ballotAccounting:r.ballotAccounting};
});
const data={schemaVersion:1,year:2023,electionDate:date,nature:'by-election',contestId:cid,
 office:'legislative',ballot:'regional',countyCode,county:'台北市',candidates,units,
 provenance:[{file:'taipei-form8-original.pdf',url:source.url,sha256:source.sha256,access:'record',locator:'表8物理1–3页'}],
 verification:'source_and_parent_reconciled'};
assert.deepEqual(Form.validate(data),[]);
const totals=(rr)=>Form.summary(rr.map(u=>Form.result(u,candidates)));
const parents=[[cont,units],...cont.town_results.map(t=>[t,units.filter(u=>u.townOfficial===t.name)])];
assert.deepEqual(parents.map(x=>x[1].length),[62,42,20]);
for(const [x,rr] of parents){
 const stats=totals(rr);
 for(const [k,v] of Object.entries(sMap))assert.equal(stats[k],x.turnout[v]);
 for(const c of x.candidates)assert.equal(rr.reduce((a,u)=>a+u.votes.find(([id])=>id===ids.get(c.number))[1],0),c.votes);
 assert.equal(rr.reduce((a,u)=>a+u.ballotAccounting.issuedNotCast,0),x.turnout.issuedNotCast);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(p.join(out,'taipei-2023-by-election-preview.json'),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
console.log('Core.validate passed: 62 source villages, 186 votes, 248 stats; 2 towns and contest close; no station rows or historical map assertions.');
