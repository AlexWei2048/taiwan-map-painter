const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const C=require('../history-coverage.js'),root=path.join(__dirname,'..'),base='sources/history-expansion/research/2022-wulai-chief-original-source/',P=base+'proof.json',read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),p=json(P),s=json('assets/history-2022.json'),e=json('reports/coverage-evidence-v2.json'),copy=x=>JSON.parse(JSON.stringify(x));
function prep(s,q,office='township'){return C.prepareOptions(s,office,{evidence:e,fetcher:async f=>f===P&&q?{ok:true,json:async()=>q}:{ok:false}})}
test('raw CEC candidate/profile JSON, signed winner and precinct source totals match exactly',()=>{
 for(const q of [p.sources.tickets,p.sources.profiles,p.sources.signed]){const b=read(base+q.file);assert.equal(b.length,q.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),q.sha256);}
 const r=json(base+p.sources.tickets.file)['65_000_00_000_0000'],d=json(base+p.sources.profiles.file)['65_000_00_000_0000'][0];
 assert.deepEqual(r.map(a=>[a.cand_no,a.cand_name,a.ticket_num,a.is_victor==='*',a.is_current==='Y',a.ticket_percent]),p.candidateRows.map(([id,b,n,d,v,w,i,t])=>[b,n,v,w,i,t]));assert.ok(r.every(a=>a.area_name==='烏來區'&&a.cand_sex==='1'&&a.party_name==='無黨籍及未經政黨推薦'));
 assert.deepEqual([d.votable_population,d.vote_ticket,d.valid_ticket,d.invalid_ticket],p.stats);assert.equal(r[2].cand_name,'林東暭');assert.equal(p.sources.registration.rawName.normalize('NFKC'),r[2].cand_name);
 assert.deepEqual(Array.from({length:9},(_,i)=>p.sources.precinct.precinctRows.reduce((a,r)=>a+r[i+2],0)),[1020,901,279,980,375,...p.stats]);
 assert.deepEqual(Array.from({length:9},(_,i)=>p.sources.voteTw.villageRows.reduce((a,r)=>a+r[i+1],0)),[1020,901,279,980,375,...p.stats]);assert.deepEqual(p.sources.winner.row,['烏來區','周至剛','男','無',1020]);assert.equal(p.sources.signed.document,'新北選一字第1113150527號');
});
test('source only upgrades exact 2022 sole Wulai scope and preserves duplicate identical roster records',async()=>{
 let a=await prep(s,null),b=await prep(s,p);
 assert.deepEqual(b.evidence.entries.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(a.evidence.entries[i])).map(x=>[x.year,x.office,x.county,x.sourceVerified]),[[2022,'township','新北市／台北县',true],[2022,'township','新北市／台北县',true]]);
 const before=C.analyze(s,'township',undefined,a),after=C.analyze(s,'township',undefined,b),row=after.counties.find(x=>x.county==='新北市／台北县');
 assert.deepEqual(after.counties.filter((v,i)=>JSON.stringify(v)!==JSON.stringify(before.counties[i])).map(x=>x.county),['新北市／台北县']);
 assert.equal(row.evidenceDimensions.source,true);assert.equal(row.evidenceDimensions.roster,true);assert.equal(row.evidenceDimensions.geography,before.counties.find(x=>x.county===row.county).evidenceDimensions.geography);assert.equal(row.evidenceDimensions.boundary,before.counties.find(x=>x.county===row.county).evidenceDimensions.boundary);
 const checks=row.verificationChecks.filter(x=>x.report===P);assert.equal(checks.length,2);assert.ok(checks.every(x=>x.passed));assert.deepEqual(checks.find(x=>x.kind==='township_district_profiles').actual,[[p.contestId,...p.stats]]);
 for(const office of ['mayor','council'])assert.deepEqual((await prep(s,p,office)).evidence,(await prep(s,null,office)).evidence);
});
test('reject changed proof, OCR names, raw source and wrong scope',async()=>{
 const baseline=(await prep(s,null)).evidence;
 for(const mutate of [x=>x.candidateRows[2][2]='林東暉',x=>x.candidateRows[2][2]='林東暐',x=>x.sources.results.sha256='0',x=>x.sources.signed.sha256='0',x=>x.sources.registration.rawName='林東暉',x=>x.sourceVerified=false,x=>x.geographyVerified=true,x=>x.boundaryVerified=true,x=>x.stats[2]++,x=>x.candidateRows.pop()]){const q=copy(p);mutate(q);assert.deepEqual((await prep(s,q)).evidence,baseline)}
 for(const mutate of [x=>x.candidacies.find(r=>r.candidacy_id===p.candidateRows[2][0]).candidate_name_official='林東暐',x=>x.candidacies.find(r=>r.candidacy_id===p.candidateRows[2][0]).votes++,x=>x.candidacies.find(r=>r.candidacy_id===p.candidateRows[2][0]).incumbent_at_election=true,x=>x.rows.find(r=>r.name==='林東暭'&&r.type==='township').name='林東暉',x=>x.contests.find(r=>r.contest_id===p.contestId).registered_voters++,x=>x.contests.find(r=>r.contest_id===p.contestId).seats=2]){const q=copy(s);mutate(q);assert.deepEqual((await prep(q,p)).evidence,baseline)}
});
test('both entrypoints and coverage cache append Wulai source marker',async()=>{
 assert.match(read('history-loader.js').toString(),/versions\['history-coverage\.js'\]\+='-wulai2022-chief-original-source-v1';/);
 const L=require('../history-loader.js'),names=['history-coverage.js','history-local.js','history-2022.js','history-villages.js'],seen=[],pre=[],doc={querySelector:()=>null,createElement:()=>({dataset:{}}),head:{append:n=>pre.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.href,require('node:path').resolve(__dirname,'..')))},body:{append:n=>{seen.push(require('./helpers/history-coverage-cache-provenance.cjs').projectCoverageURL(n.src,require('node:path').resolve(__dirname,'..')));n.onload()}}};L.domScriptPreloader(doc)(names);for(const n of names)await L.domScriptLoader(doc)(n);assert.deepEqual(seen,pre);assert.deepEqual(seen.filter(x=>x.includes('-wulai2022-chief-original-source-v1')),[seen[0]]);
 const bytes=read('history-loader.js'),sha=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 for(const n of ['index.html','map-v60.html']){const html=read(n).toString();assert.ok(html.includes('history-loader.js?v=loader-'+sha+'"'));assert.ok(html.match(/data-history-loader-version-chain="([^"]+)"/)[1].includes('-wulai2022-chief-original-source-v1'));}assert.deepEqual(read('index.html'),read('map-v60.html'));
});
