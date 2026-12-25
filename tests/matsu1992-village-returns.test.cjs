const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
const s=read('assets/village-elections/1992-legislative-regional/09007.json');
const m=read('assets/village-elections/manifest.json');
const a=read('assets/history-legislative-1992-local.json').ballots.regional;
const e=read('reports/research-handoffs/20261225-matsu1992-village-returns.json');
const C=require('../history-village-core.js');
const expected=[["介壽村","village",[352,298]],["復興村","village",[30,262]],["經澤村","village",[92,110]],["清水村","village",[44,49]],["仁愛、津沙村","combined",[70,136]],["馬祖、珠螺及四維村","combined",[104,146]],["塘岐、后沃村","combined",[138,171]],["橋仔村","village",[12,37]],["芹壁村","village",[30,31]],["坂里、白沙村","combined",[69,39]],["西莒","unresolved",[69,73]],["東莒","unresolved",[37,76]],["東引","unresolved",[112,220]]];
test('1992 Matsu replay original group votes including contemporary erratum',()=>{
 assert.deepEqual(s.units.map(u=>[u.nameOfficial,u.unitType,u.votes.map(v=>v[1])]),expected);
 assert.equal(s.units.length,13);assert.deepEqual(s.units.reduce((x,u)=>x.map((n,i)=>n+u.votes[i][1]),[0,0]),[1159,1648]);
 const local=a.districts.find(d=>d.county==='连江县');
 for(const [town,v,p] of local.towns){const units=s.units.filter(u=>u.town===town);assert.deepEqual(units.reduce((x,u)=>x.map((n,i)=>n+u.votes[i][1]),[0,0]),v);assert.equal(units.reduce((n,u)=>n+u.statistics.valid_votes,0),p[2]);}
 for(let i=0;i<s.units.length;i++){const raw=a.matsuArchive.raw.flatMap(x=>x.polls)[i].slice(1);assert.deepEqual(Object.values(s.units[i].originalRawCandidateVotes),raw);assert.deepEqual(s.units[i].statistics,{registered_voters:null,ballots_cast:null,valid_votes:expected[i][2].reduce((a,b)=>a+b),invalid_votes:null});}
 assert.deepEqual(s.units[6].correctionEvidence.correctedCandidateVotes,{'1':138,'2':171});
 assert.equal(s.units.filter(u=>u.unitType==='village').length,6);assert.equal(s.units.filter(u=>u.unitType==='combined').length,4);assert.equal(s.units.filter(u=>u.unitType==='unresolved').length,3);
 assert.ok(s.units.slice(10).every(u=>!u.originalExplicitMemberNames&&u.memberSourceCodes.length===0));
 const d=m.datasets.find(x=>x.id==='1992-legislative-regional');assert.deepEqual(d.counties.filter(x=>x.code==='09007'),[{code:'09007',name:'连江县',file:'assets/village-elections/1992-legislative-regional/09007.json',units:13,villages:6,combined:4,unresolved:3,towns:4,coverage:'partial'}]);assert.equal(d.unitCount,6868);assert.equal(d.candidateVoteCells,108209);
 assert.equal(e.delta.formalVillageVoteCells,26);
});
test('partial original guard rejects unsupported statistics, wrong scope, vote and correction changes',()=>{
 assert.deepEqual(C.validate(s),[]);
 const bad=mut=>{const v=structuredClone(s);mut(v);assert.ok(C.validate(v).length>0);};
 bad(v=>v.units[0].statistics.registered_voters=2218);
 bad(v=>v.units[0].votes[0][1]++);
 bad(v=>v.units[6].correctionEvidence.correctedCandidateVotes['1']=128);
 bad(v=>v.units[6].correctionEvidence.sha256='bad');
 bad(v=>v.units[10].unitType='village');
 bad(v=>v.coverageScope='irrelevant');
 bad(v=>v.units[0].sourceId='unverified');
 bad(v=>v.units[4].originalExplicitMemberNames=['仁愛村','清水村']);
 bad(v=>v.units[10].originalExplicitMemberNames=['青帆村']);
 bad(v=>v.units[11].originalUnitScopeType='whole_village');
});

test('1992 Matsu exact historical references: five single rows and two whole groups only',()=>{
 const registry=read('assets/village-geography.json'),proof=read('reports/research-handoffs/20261225-matsu1992-original-scope-map/proof.json'),features=read(proof.reference.file),plan=C.shardGeometrySelection(registry,s);
 assert.equal(plan.status,'historical_reference');assert.equal(plan.date,'2011-01-01');assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual(plan.files,[proof.reference.file]);
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',proof.reference.file))).digest('hex'),proof.reference.renderSHA256);
 const m=C.shardReferenceMatches(s,features),g=C.shardCombinedReferences(s,features);
 assert.deepEqual([...m.keys()],Object.keys(proof.historicalReferenceScope.unitCodes));assert.deepEqual([...g.keys()],Object.keys(proof.historicalReferenceScope.combinedCodes));
 assert.deepEqual([...m.values()].map(x=>x.id),Object.values(proof.historicalReferenceScope.unitCodes));
 assert.deepEqual([...g.values()].map(x=>x.memberIds),Object.values(proof.historicalReferenceScope.combinedCodes));
 assert.equal(m.get('matsu:1992:legislative:0003').geoNameOfficial,'福沃村');assert.equal(m.get('matsu:1992:legislative:0003').nameOfficial,'經澤村');assert.ok([...g.values()].every(x=>x.wholeGroupOnly));
 const selected=s.units.filter(u=>m.has(u.id)||g.has(u.id));assert.deepEqual(selected.reduce((a,u)=>a.map((n,i)=>n+u.votes[i][1]),[0,0]),[723,948]);
 assert.equal(s.units.filter(u=>!m.has(u.id)&&!g.has(u.id)).length,6);
 for(const mutate of [v=>v.units[6].votes[0][1]++,v=>v.historicalReferenceScope.combinedCodes['matsu:1992:legislative:0007'].reverse(),v=>v.units[10].originalExplicitMemberNames=['青帆村'],v=>v.historicalReferenceScope.unitCodes['matsu:1992:legislative:0004']='09007010004']){
   const bad=structuredClone(s);mutate(bad);assert.equal(C.shardReferenceMatches(bad,features).size,0);assert.equal(C.shardCombinedReferences(bad,features).size,0);
 }
 const dup=[...features,features.find(f=>f.id==='09007010001')];assert.equal(C.shardReferenceMatches(s,dup).has('matsu:1992:legislative:0001'),false);
 const wrong=features.map(f=>f.id==='09007020001'?{...f,d:f.d+'M0,0Z'}:f);assert.equal(C.shardCombinedReferences(s,wrong).has('matsu:1992:legislative:0007'),false);
});

test('1992 Matsu independent official parent reconciliation retains unknown statistics',()=>{const {reconcile}=require('../scripts/village-reconciliation.cjs');const r=reconcile(s);assert.equal(r.checks,54);assert.equal(r.issues.length,12);assert.ok(r.issues.every(x=>x.state==='unknown'));const bad=structuredClone(s);bad.units[6].votes[0][1]=128;assert.ok(reconcile(bad).issues.some(x=>x.state==='conflict'));});
