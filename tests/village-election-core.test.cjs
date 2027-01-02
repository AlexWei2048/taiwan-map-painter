const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js');
const candidates=[{id:'a',number:'1',name:'甲',party:'同党',officialElected:false},{id:'b',number:'2',name:'乙',party:'同党',officialElected:true},{id:'c',number:'3',name:'丙',party:'另党',officialElected:true}],unit={id:'u',countyCode:'63',county:'台北市',townCode:'t',town:'中正区',name:'某里',unitType:'village',votes:[['a',30],['b',20],['c',40]],statistics:{valid_votes:90,invalid_votes:10,ballots_cast:100,registered_voters:200}};
test('Village candidates and party aggregates use different leaders, never infer election status',()=>{let r=C.result(unit,candidates);assert.equal(r.chosen.id,'c');assert.equal(r.rows.find(r=>r.id==='a').officialElected,false);r=C.result(unit,candidates,{basis:'party'});assert.equal(r.chosen.party,'同党');assert.equal(r.chosen.votes,50);assert.equal(r.turnout,50);assert.equal(r.validRate,90)});
test('Village ties, actual zeros, empty electorates and inapplicable candidates remain distinct',()=>{let u={...unit,votes:[['a',45],['b',0],['c',45]]};assert.equal(C.result(u,candidates).status,'tie');assert.equal(C.result(u,candidates,{candidate:'unknown'}).chosen,undefined);u={...unit,votes:[['a',0],['b',0],['c',0]],statistics:{valid_votes:0,invalid_votes:2,ballots_cast:2,registered_voters:20}};assert.equal(C.result(u,candidates).status,'zero-votes');assert.equal(C.result(u,candidates).chosen,undefined);const ineligible=C.result({...u,statistics:{valid_votes:0,invalid_votes:0,ballots_cast:0,registered_voters:0}},candidates);assert.equal(ineligible.status,'ineligible');const summary=C.summary([C.result(u,candidates),ineligible]);assert.equal(summary.zero,1);assert.equal(summary.ineligible,1)});
test('Village source units reject duplicate votes, missing values and inconsistent totals',()=>{const base={schemaVersion:1,year:2024,countyCode:'63',candidates,units:[unit]};assert.deepEqual(C.validate(base),[]);assert.ok(C.validate({...base,units:[{...unit,votes:[['a',null]]}]}).length);assert.ok(C.validate({...base,units:[{...unit,votes:[['a',45],['a',45]]}]}).length);assert.ok(C.validate({...base,units:[unit,unit]}).length)});
test('Combined units are not mapped or counted as individual villages',()=>{const combined={...unit,id:'combined',unitType:'combined',name:'甲村、乙村'};assert.equal(C.referenceMatch(combined,[{county:'台北市',town:'中正区',name:'甲村、乙村'}]),null);const s=C.summary([C.result(unit,candidates),C.result(combined,candidates)]);assert.equal(s.villages,1);assert.equal(s.combined,1);assert.equal(s.total,2)});
test('Reference matches do not certify historical identity; ambiguous names are rejected',()=>{const f={county:'台北市',town:'中正区',name:'某里'};assert.deepEqual(C.referenceMatch(unit,[f]),{feature:f,status:'reference',comparable:false});assert.equal(C.referenceMatch(unit,[f,f]),null);assert.equal(C.comparable({id:'u',year:2020},{id:'u',year:2024}),false);assert.equal(C.comparable({id:'u',year:2020},{id:'u',year:2024},[{from:'u',fromYear:2020,to:'u',toYear:2024,kind:'rename',verified:true,evidence:['official_notice']}]),true)});
test('Village trends keep only parties strictly above one percent in some selected source result',()=>assert.deepEqual([...C.rateParties([{parties:[{party:'exact',share:1},{party:'above',share:1.01}]}])],['above']));
test('Reference name decoding handles only explicit bracketed glyphs, preserving unresolved components and historical uncertainty',()=>{assert.equal(C.referenceName('瓦[磘]里'),'瓦磘里');assert.equal(C.referenceName('[獇]寮里'),'獇寮里');assert.equal(C.referenceName('石[曹]里'),'石[曹]里');const f={county:'台北市',town:'中正区',name:'瓦[磘]里'};assert.equal(C.referenceMatch({...unit,name:'瓦磘里'},[f])?.status,'reference');assert.equal(C.referenceMatch({...unit,name:'瓦磘里'},[f])?.comparable,false)});
test('Every published village shard validates and manifest counts match actual source units',()=>{const root=path.resolve(__dirname,'..'),m=JSON.parse(fs.readFileSync(path.join(root,'assets/village-elections/manifest.json')));assert.ok(m.datasets.length>=7);for(const d of m.datasets){assert.ok(d.unitCount>0);let units=0,cells=0;for(const entry of d.counties){const s=JSON.parse(fs.readFileSync(path.join(root,entry.file)));assert.deepEqual(C.validate(s),[],entry.file);assert.equal(s.year,d.year);assert.equal(s.ballot,d.ballot);assert.equal(s.office,d.office);assert.equal(s.units.length,entry.units);units+=s.units.length;cells+=s.units.reduce((n,u)=>n+u.votes.length,0)}assert.equal(units,d.unitCount);assert.equal(cells,d.candidateVoteCells)}});

test('Village formal election status never turns unknown into defeat or non-applicability',()=>{
 assert.equal(C.electionStatus({officialElected:true}),'elected');
 assert.equal(C.electionStatus({officialElected:false}),'not-elected');
 assert.equal(C.electionStatus({officialElected:null}),'unverified');
 assert.equal(C.electionStatus({}),'unverified');
 assert.equal(C.electionStatus({listBallot:true,officialElected:null}),'not-applicable');
});
test('Village trend points omit absent denominators but retain actual zero share',()=>{
 const h=[{year:2016,parties:[{party:'甲',share:10}]},{year:2020,parties:[{party:'甲',share:null}]},{year:2024,parties:[{party:'甲',share:0}]}];
 assert.deepEqual(C.trendPoints(h,'甲'),[{index:0,year:2016,share:10},{index:2,year:2024,share:0}]);
 assert.deepEqual(C.trendPoints(h,'乙'),[]);
});

test('Explicit reference aliases require both original labels, code and scope; collisions stay unmatched',()=>{
 const u={id:'a',unitType:'village',sourceCode:'100091800016',county:'云林县',town:'四湖乡',name:'萡子村'},f={id:'10009180016',county:'云林县',town:'四湖乡',name:'[萡]子村'};
 assert.equal(C.referenceMatches([u],[f]).get('a'),f);
 assert.equal(C.referenceMatch(u,[f]).comparable,false);
 assert.equal(C.referenceMatches([{...u,sourceCode:null}],[f]).size,0);
 assert.equal(C.referenceMatches([{...u,sourceCode:'wrong'}],[f]).size,0);
 assert.equal(C.referenceMatches([u,{...u,id:'b',name:'[萡]子村'}],[f]).size,0);
 assert.equal(C.referenceMatches([u,{...u,id:'b'}],[f]).size,0);
 assert.equal(C.referenceMatches([u],[f,{...f,id:'other',name:'萡子村'}]).size,0);
 assert.equal(C.referenceMatches([{...u,unitType:'combined'}],[f]).size,0);
});

test('Historical village geometry uses actual election date, ingested files and county scope, never a future snapshot',()=>{
 const v=(date,county='63000')=>({version:'nlsc-'+date,date,available:true,status:'historical_reference',source:'https://data.gov.tw/dataset/130549',sha256:'a'.repeat(64),countyFiles:{[county]:'assets/village-history/'+date+'/'+county+'.json'}});
 const reference={version:'current',date:'2026-11-26',countyParts:{'63000':[1,2],'10002':[3]}};
 const r={reference,versions:[v('2024-09-28'),v('2023-09-28'),{...v('2023-12-01'),available:false},{...v('2024-01-01'),sha256:''}]};
 assert.equal(C.geometrySelection(r,'2024-01-13','63000').date,'2023-09-28');
 assert.equal(C.geometrySelection(r,'2024-10-01','63000').date,'2024-09-28');
 assert.equal(C.geometrySelection(r,'2024-01-13','10002').status,'current_reference');
 assert.equal(C.geometrySelection(r,'2020-01-11','63000').status,'current_reference');
 assert.equal(C.geometrySelection(r,'2024-02-31','63000').status,'current_reference');
 assert.equal(C.geometrySelection(r,'2026-11-28','63000').status,'current_reference');
 assert.equal(C.geometrySelection(r,'2024-01-13','63000').status,'historical_reference');
 assert.match(C.geometryLabel(C.geometrySelection(r,'2024-01-13','63000')),/历史参考边界 2023-09-28/);
});

test('Matsu combined returns keep one feature per original group, never paint partial or ambiguous membership',()=>{
 const {units}=require('../assets/village-elections/2024-president-regional/09007.json');
 const fs=require('../assets/village-history/2023-09-28/09007.json');
 const groups=C.combinedReferences(units,fs),one=units[1];
 assert.equal(groups.size,8);
 assert.equal(C.referenceMatches(units,fs).size,1);
 assert.equal(new Set([...groups.values()].flatMap(f=>f.memberIds)).size,21);
 assert.equal(C.combinedReferences(units,fs.filter(f=>f.name!=='福沃村')).has(one.id),false);
 assert.equal(C.combinedReferences(units,[...fs,fs.find(f=>f.name==='复兴村')]).has(one.id),false);
 assert.equal(C.combinedReferences([...units,{...one,id:'other',unitType:'village',name:'福沃村'}],fs).has(one.id),false);
 assert.equal(C.combinedReferences([{...one,memberSourceCodes:['wrong']}],fs).size,0);
});

test('2026 bracketed labels require an exact dated station assignment and preserve null source codes',()=>{
 const s=require('../assets/village-elections/2026-mayor-regional/10009.json');
 const u=s.units.find(u=>u.name==='萡子村');
 const f={id:'10009180016',county:'云林县',town:'四湖乡',name:'[萡]子村'};
 assert.equal(u.sourceCode,null);
 assert.equal(C.referenceMatches([u],[f]).get(u.id),f);
 for(const bad of [{id:'2022-11-26:mayor'},{stationIds:['0203']},{townCode:'10009190'},{sourceCode:'wrong'}])
  assert.equal(C.referenceMatches([{...u,...bad}],[f]).size,0);
});

test('Village survey events distinguish namesakes, correction dates and split dates',()=>{
 const registry=require('../assets/village-geography.json');
 const {records,allowVoteAllocation,geometryCertified}=require('../assets/village-history/changes-202511-202604.json');
 assert.equal(records.length,884);
 assert.equal(new Set(records.map(r=>r.release+'/'+r.nlscCode+'/'+r.surveyDate)).size,884);
 const modern=records.filter(r=>['2026-06','2026-08','2026-12'].includes(r.release));
 assert.equal(modern.length,64);
 assert.deepEqual(Object.fromEntries(['2026-06','2026-08','2026-12'].map(m=>[m,modern.filter(r=>r.release===m).length])),{'2026-06':60,'2026-08':2,'2026-12':2});
 assert.ok(modern.every(r=>r.legalEventDate===null));
 const chang=modern.find(r=>r.nlscCode==='65000010055');
 assert.deepEqual([chang.name,chang.surveyDate,chang.label2024],['長壽里','2026-11-26','65:000:01:010:0055']);
 assert.equal(allowVoteAllocation||geometryCertified,false);
 const change=records.find(r=>r.nlscCode==='10002070001');
 assert.deepEqual([change.surveyDate,change.legalEventDate],['2026-01-19','2026-03-01']);
 for(const key of ['2024-president-regional','2026-mayor-regional']){
  const units=require('../assets/village-elections/'+key+'/10002.json').units;
  const names=units.filter(u=>u.name==='员山村');
  assert.equal(names.length,2);
  for(const u of names)assert.deepEqual(C.divisionChanges(registry,u).map(e=>e.effectiveFrom),u.town==='员山乡'?['2026-03-01']:[]);
 }
});
test('Village 2026 reviewed display aliases require the exact ballot row and actual station',()=>{
 const proof=require('../sources/villages/2026-reference-review.json'),registry=require('../assets/village-geography.json'),crypto=require('node:crypto');
 const officialPath='sources/history-expansion/research/2026-new-taipei-ris-cec-official-code-2070/evidence.json',official=require('../'+officialPath),identity={kind:'official_ris_cec_election_period',proofFile:officialPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'};
 const pins=new Map([['2026-11-28:mayor:65000:瑞芳區:濓新里','65000120027'],['2026-11-28:mayor:65000:瑞芳區:濓洞里','65000120028'],['2026-11-28:council:65000:10:瑞芳區:濓新里','65000120027'],['2026-11-28:council:65000:10:瑞芳區:濓洞里','65000120028']]);
 const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),pack=v=>Buffer.from(JSON.stringify(v)+'\n'),oldShards=new Map(),seen=new Set();
 assert.equal(blob(fs.readFileSync(path.join(__dirname,'..',officialPath))),'6ffe66923c40701366a4a981382ce9d674bf8d2f');
 for(const [office,q] of Object.entries(official.ballots)){
  const current=require('../'+q.path),old=structuredClone(current),rows=new Map(q.acceptedRows.map(r=>[r[0],r])),holds=new Set(q.heldRows.map(r=>r.id));
  assert.equal(current.office,office);assert.equal(blob(pack(current)),q.newBlob);assert.equal(rows.size,1035);assert.equal(holds.size,4);
  for(const u of old.units){const row=rows.get(u.id);if(!row){assert.ok(holds.has(u.id));assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'not_in_source_pending');assert.equal(u.sourceCodeEvidence,undefined);continue}
   assert.deepEqual([u.sourceCode,u.townOfficial,u.nameOfficial,u.stationIds,u.sourceGrain],[row[1],row[2],row[3],row[6],row[7]]);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');assert.deepEqual(u.sourceCodeEvidence,identity);
   u.sourceCode=null;u.sourceCodeStatus='not_in_source_pending';delete u.sourceCodeEvidence;
  }
  assert.equal(blob(pack(old)),q.oldBlob);oldShards.set(q.path,old);
 }
 const indigenousPath='sources/history-expansion/research/2026-new-taipei-indigenous-ris-cec-code/evidence.json',indigenous=require('../'+indigenousPath),indigenousIdentity={...identity,proofFile:indigenousPath};
 assert.equal(blob(fs.readFileSync(path.join(__dirname,'..',indigenousPath))),'e89732abbd646bcf050c335bcf663a7043de17eb');
 const indigenousPins=new Map([['2026-11-28:council:65000:12:瑞芳區:濓新里','65000120027']]);
 const indigenousRows=new Map();
 for(const q of indigenous.shards){
  const current=require('../'+q.path),prior=C.newTaipei2026IndigenousCodesPrior(current),accepted=new Map(q.accepted.map(r=>[r.id,r])),held=new Set(q.held.map(r=>r.id));
  assert.ok(prior);assert.equal(blob(fs.readFileSync(path.join(__dirname,'..',q.path))),q.newBlob);assert.equal(blob(Buffer.from(JSON.stringify(prior)+q.suffix)),q.oldBlob);
  assert.deepEqual([accepted.size,held.size],q.ballot==='plains'?[925,125]:[850,221]);assert.equal(current.units.length,accepted.size+held.size);
  for(const u of current.units){const old=prior.units.find(x=>x.id===u.id),row=accepted.get(u.id);assert.ok(old);if(!row){assert.ok(held.has(u.id));assert.equal(u.sourceCode,null);assert.deepEqual(u,old);continue}
   assert.equal(u.sourceCode,row.code);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');assert.deepEqual(u.sourceCodeEvidence,indigenousIdentity);assert.equal(old.sourceCode,null);assert.deepEqual(u.votes,old.votes);assert.deepEqual(u.statistics,old.statistics);
   if(indigenousPins.has(u.id)){assert.equal(row.code,indigenousPins.get(u.id));assert.equal(q.ballot,'plains');indigenousRows.set(u.id,{q,row});}
  }
  oldShards.set(q.path,prior);
 }
 assert.deepEqual([...indigenousRows.keys()],[...indigenousPins.keys()]);
 let checked=0,officialChecked=0,indigenousChecked=0;
 for(const pair of proof.pairs){
  const code=pair.feature.slice(0,5);
  const feature=registry.reference.countyParts[code].flatMap(n=>require('../assets/map-villages-current-'+n+'.json')).find(f=>f.id===pair.feature);
  for(const d of require('../assets/village-elections/manifest.json').datasets.filter(d=>d.year===2026)){
   const sh=d.counties.find(c=>c.code===code);
   if(!sh)continue;
   for(const u of require('../'+sh.file).units.filter(u=>pair.unitIds.includes(u.id))){
    assert.ok(!seen.has(u.id));seen.add(u.id);
    let old=u;
    if(pins.has(u.id)){
     const q=official.ballots[require('../'+sh.file).office],rows=q.acceptedRows.filter(r=>r[0]===u.id);assert.equal(sh.file,q.path);assert.equal(rows.length,1);assert.deepEqual(rows[0].slice(1,4),[pins.get(u.id),pair.town,pair.name]);assert.deepEqual(rows[0][6],[pair.station]);
     assert.equal(u.sourceCode,pins.get(u.id));assert.equal(u.sourceCode,pair.feature);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');assert.deepEqual(u.sourceCodeEvidence,identity);
     old=oldShards.get(sh.file).units.find(x=>x.id===u.id);assert.ok(old);assert.deepEqual(u.votes,old.votes);assert.deepEqual(u.statistics,old.statistics);
     assert.equal(C.referenceMatch(u,[feature])?.feature,feature);
     for(const change of [{stationIds:['9999']},{id:'another'},{unitType:'unresolved'},{nameOfficial:'other'},{sourceCode:'65000120000'},{sourceCodeEvidence:{...identity,proofFile:'other'}},{votes:u.votes.map((v,i)=>i?[...v]:[v[0],v[1]+1])},{statistics:{...u.statistics,valid_votes:u.statistics.valid_votes+1}}])assert.equal(C.referenceMatch({...u,...change},[feature]),null);
     officialChecked++;
    }else if(indigenousPins.has(u.id)){
     const {q,row}=indigenousRows.get(u.id),current=require('../'+sh.file);assert.equal(sh.file,q.path);assert.equal(row.code,pair.feature);assert.equal(u.sourceCode,pair.feature);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');assert.deepEqual(u.sourceCodeEvidence,indigenousIdentity);
     assert.deepEqual([row.cecTown,row.cecVillage,row.rows.length,row.rows[0].station,row.rows[0].cecRows],['120','027',1,pair.station,[[pair.town,pair.name,'120','027',pair.name]]]);
     assert.deepEqual(u.stationIds,[pair.station]);assert.equal(row.rows[0].statistics.valid_votes,u.statistics.valid_votes);assert.equal(row.rows[0].statistics.registered_voters,u.statistics.registered_voters);
     old=oldShards.get(sh.file).units.find(x=>x.id===u.id);assert.ok(old);assert.deepEqual(u.votes,old.votes);assert.deepEqual(u.statistics,old.statistics);
     assert.equal(C.referenceMatch(u,[feature]),null);assert.equal(C.referenceMatches([u],[feature]).size,0);
     assert.equal(C.shardReferenceMatches(current,[feature]).get(u.id),feature);assert.deepEqual(C.shardReferenceMatches(current,[feature]),C.shardReferenceMatches(oldShards.get(sh.file),[feature]));
     // Newly assigned official codes are admitted only under the whole exact current/old scope proof, not by weakening the original null-alias controls below.
     for(const change of [{stationIds:['9999']},{id:'another'},{unitType:'unresolved'},{nameOfficial:'other'},{sourceCode:'65000120000'},{sourceCodeEvidence:{...indigenousIdentity,proofFile:'other'}},{votes:u.votes.map((v,i)=>i?[...v]:[v[0],v[1]+1])},{statistics:{...u.statistics,valid_votes:u.statistics.valid_votes+1}}]){
      const bad={...current,units:current.units.map(x=>x.id===u.id?{...x,...change}:x)};assert.equal(C.newTaipei2026IndigenousCodesPrior(bad),null);
     }
     indigenousChecked++;
    }else {assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeEvidence,undefined);}
    assert.equal(old.sourceCode,null);
    assert.equal(C.referenceMatch(old,[feature])?.feature,feature);
    for(const change of [{stationIds:['9999']},{id:'another'},{unitType:'unresolved'},{nameOfficial:'other'}])
     assert.equal(C.referenceMatch({...old,...change},[feature]),null);
    checked++;
   }
  }
 }
 assert.equal(checked,12);assert.equal(officialChecked,4);assert.equal(indigenousChecked,1);assert.deepEqual([...pins.keys(),...indigenousPins.keys()].filter(id=>!seen.has(id)),[]);
});

 test('legend totals include votes from nonpainted units and do not merge independent candidates',()=>{const candidates=[{id:'a',name:'甲',party:'无党籍',number:1},{id:'b',name:'乙',party:'无党籍',number:2}];const unit=(id,a,b)=>({id,statistics:{valid_votes:a+b,invalid_votes:0,ballots_cast:a+b,registered_voters:a+b},votes:[['a',a],['b',b]]});const rs=[C.result(unit('one',60,40),candidates),C.result(unit('two',10,90),candidates)];const t=C.legendVoteTotals(rs,'candidate',(_,c)=>c.id);assert.equal(t.total,200);assert.equal(t.share('a'),35);assert.equal(t.share('b'),65);assert.deepEqual(C.canvasInsetBox([20,160,140,220],[42,172,130,239]),[20,160,140,244]);});

test('offshore caption fitting respects both dimensions without enlarging text',()=>{assert.equal(C.fitCaptionFont(30,60,30,120,17),17);assert.equal(C.fitCaptionFont(24,72,16,36,20),12);assert.equal(C.fitCaptionFont(12,24,12,90,17),12);});

test('Regional village legend scope uses county and constituency identity, never district number alone',()=>{const one={countyCode:'63000',districtCode:'01'};assert.equal(C.legislativeVillageCandidateScope([one,{...one}]),true);assert.equal(C.legislativeVillageCandidateScope([one,{...one,districtCode:'02'}]),false);assert.equal(C.legislativeVillageCandidateScope([one,{...one,countyCode:'65000'}]),false);assert.equal(C.legislativeVillageCandidateScope([one,{countyCode:'63000'}]),false);assert.equal(C.legislativeVillageCandidateScope([]),false)});
