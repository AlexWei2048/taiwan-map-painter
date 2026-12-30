const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8')),dir='sources/history-expansion/research/2022-county-mayor-cec-source-replay/',pth=dir+'evidence.json';
const H=require(path.join(root,'history-coverage.js')),N=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'});
const s=read('assets/history-2022.json'),e=read('reports/coverage-evidence-v2.json'),p=read(pth),copy=structuredClone;
const selected=x=>x.entries.filter(r=>r.year===2022&&r.office==='mayor'&&r.county!=='全部地区');
const apply=(ss=s,ee=e,pp=p)=>H.appendMayor2022OfficialCountySource(ss,'mayor',ee,pp);
test('22 counties, 94 original candidate records, 88 original statistics, 22 winner notices; no data or geography changes',()=>{
 const a=copy(s),b=copy(e),o=apply(a,b,p);assert.deepEqual(a,s);assert.deepEqual(b,e);assert.equal(selected(o).length,22);
 assert.equal(o.entries.filter((x,i)=>x.sourceVerified&&!e.entries[i].sourceVerified).length,22);assert.equal(o.verifiedChecks.filter(r=>r.report===pth).length,44);assert.equal(p.scopes.reduce((n,q)=>n+q.candidates.length,0),94);assert.equal(p.scopes.reduce((n,q)=>n+Object.keys(q.stats).length,0),88);
 for(const x of H.analyze(s,'mayor',N,{evidence:o}).counties.filter(x=>x.county!=='全部地区')){assert.deepEqual(x.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});assert.equal(x.verificationSummary.passed,2);assert.equal(x.verificationSummary.conflicts,0);}
});
test('all six archived original CEC API responses retain exact SHA and reproduce proof keyed candidates and profiles',()=>{
 for(const [k,m] of Object.entries(p.sources).filter(([k])=>/-tickets$|-profiles$/.test(k))){
  const bytes=fs.readFileSync(path.join(root,dir,k+'.json'));assert.equal(bytes.length,m.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),m.sha256);
  const rows=JSON.parse(bytes)['00_000_00_000_0000'];assert.equal(rows.length,m.rows);
  for(const r of rows){const q=p.scopes.find(x=>x.group===k.split('-')[0]&&x.contestId==='2022-mayor:'+r.prv_code+r.city_code);assert.ok(q);
   if(k.endsWith('-tickets')){const c=q.candidates.find(x=>x.ballot===r.cand_no);assert.deepEqual([c.originalName,c.party,c.gender,c.incumbent,c.elected,c.votes,c.rate,c.originalId],[r.cand_name,r.party_name,{'1':'男','2':'女'}[r.cand_sex],r.is_current==='Y',r.is_victor==='*',r.ticket_num,r.ticket_percent,r.cand_id]);}
   else assert.deepEqual(Object.values(q.stats),[r.votable_population,r.vote_ticket,r.valid_ticket,r.invalid_ticket]);
  }
 }
});
test('whole proof tamper fails closed; scope-local deviations retain 21 other verified counties',()=>{
 for(const mutate of [q=>q.sources['county-tickets'].sha256='0'.repeat(64),q=>q.notices.winner='',q=>q.encodingResolution.printed='江聰源',q=>q.scopes[0].contestId=q.scopes[1].contestId]){const z=copy(p);mutate(z);assert.equal(apply(s,e,z),e);}
 const county='宜兰县',q=pp=>pp.scopes.find(x=>x.county===county),e1=ss=>ss.candidacies.find(c=>c.contest_id==='2022-mayor:10002'&&c.ballot_number==='5'),d=ss=>ss.contests.find(c=>c.contest_id==='2022-mayor:10002');
 for(const mutate of [([ss,ee,pp])=>e1(ss).votes++,([ss,ee,pp])=>e1(ss).candidate_name_official='江聰源',([ss,ee,pp])=>e1(ss).party_name_official='中國國民黨',([ss,ee,pp])=>e1(ss).gender='女',([ss,ee,pp])=>e1(ss).incumbent_at_election=true,([ss,ee,pp])=>e1(ss).elected_official=true,([ss,ee,pp])=>d(ss).valid_votes++,([ss,ee,pp])=>q(pp).candidates.find(x=>x.ballot===5).originalName='江聰淵',([ss,ee,pp])=>q(pp).winnerNotice[3]++,([ss,ee,pp])=>selected(ee).find(x=>x.county===county).rosterVerified=false]){const a=[copy(s),copy(e),copy(p)];mutate(a);const o=apply(...a);assert.equal(selected(o).filter(x=>x.sourceVerified).length,21);assert.equal(selected(o).find(x=>x.county===county).sourceVerified,false);}
});
test('Chiayi rerun date stays separate from Nov26; loader executes actual proof',async()=>{
 const d=s.contests.find(x=>x.contest_id==='2022-mayor:10020');assert.equal(d.election_date,'2022-12-18');assert.equal(p.scopes.find(x=>x.contestId===d.contest_id).group,'chiayi');
 const z=copy(s);z.contests.find(x=>x.contest_id===d.contest_id).election_date='2022-11-26';assert.equal(selected(apply(z)).find(x=>x.county==='嘉义市').sourceVerified,false);
 const calls=[];const o=await H.prepareOptions(s,'mayor',{evidence:e,fetcher:async url=>{calls.push(url);return url===pth?{ok:true,json:async()=>p}:{ok:false}}});assert.ok(calls.includes(pth));assert.equal(selected(o.evidence).filter(x=>x.sourceVerified).length,22);
});
