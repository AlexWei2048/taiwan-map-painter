'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-early-seat-map.js'),C=require('../history-candidate-archive.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('1989 provincial archived seats distinguish county and cross-county ballots',async()=>{
 const rows=await A.loadProvincial(fetcher),m=A.model(rows,'provincial-council');
 assert.equal(rows.length,157);assert.equal(m.counties.length,21);assert.equal(m.special.length,3);
 assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),73);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),4);
 // Replay the pre-notice baseline, then prove every new confirmation comes from the exact notice row.
 const rawPath='sources/history-expansion/provincial-council-1989-secondary-staging.json',raw=JSON.parse(await fs.readFile(path.join(__dirname,'..',rawPath),'utf8')),notice=raw.localResearch.initialWinnerNotice;
 const priorRaw=structuredClone(raw);delete priorRaw.localResearch.initialWinnerNotice;
 const before=await A.loadProvincial(async p=>p===rawPath?{ok:true,json:async()=>priorRaw}:fetcher(p)),beforeMap=A.model(before,'provincial-council');
 assert.equal(beforeMap.counties.reduce((n,g)=>n+g.confirmed,0),7);assert.equal(beforeMap.counties.reduce((n,g)=>n+g.confirmedParty,0),2);assert.equal(before.filter(r=>r.gender!==null).length,44);
 assert.equal(m.counties.reduce((n,g)=>n+g.confirmed,0),73);assert.equal(m.counties.reduce((n,g)=>n+g.confirmedParty,0),11);
 assert.deepEqual(m.special.map(g=>[g.seats,g.confirmed,g.confirmedParty]),[[1,1,1],[1,1,0],[2,1,0]]);
 assert.equal(rows.filter(r=>r.gender!==null).length,99);assert.equal(rows.filter(r=>r.registrationRecommendationVerified).length,16);assert.equal(rows.filter(r=>r.votesVerified).length,28);
 const invariant=r=>[r.county,r.district,r.ballot,r.number,r.name,r.votes,r.party,r.listedParty,r.recommendationAsPrinted,r.registrationRecommendationVerified,r.votesVerified,r.reportedElected,r.statistics];
 assert.deepEqual(rows.map(invariant),before.map(invariant));assert.equal(rows.filter(r=>r.elected===false).length,6);assert.equal(rows.filter(r=>r.elected===null).length,75);
 const reviewed=rows.filter(r=>r.initialElectedEvidence);assert.equal(reviewed.length,76);
 for(const r of reviewed){const original=notice.rows.find(x=>x.accepted&&x.number===r.number&&x.name===r.name&&x.ballot===r.ballot&&x.votes===r.votes);assert.ok(original);assert.equal(r.gender,original.gender);assert.equal(r.elected,true)}
 assert.deepEqual(rows.filter(r=>r.ballot!=='regional'&&r.elected===true).map(r=>[r.name,r.votes]),[['楊仁福',21513],['陳建年',15307],['林春德',19821]]);
 const held=rows.find(r=>r.ballot==='mountain'&&r.number===5);assert.equal(held.name,'曾華德');assert.equal(held.votes,20575);assert.equal(held.elected,null);assert.equal(held.initialElectedEvidence,undefined);assert.equal(notice.rows.find(x=>!x.accepted).votes,20567);
 const t=rows.find(r=>r.county==='台北县'&&r.number===13);assert.equal(t.gender,'男');assert.equal(t.recommendationAsPrinted,null);assert.equal(t.listedParty,true);assert.equal(t.elected,null);
 assert(!m.counties.some(g=>['台北市','高雄市','金门县','连江县'].includes(g.name)));
});
test('1991 assembly county map never assigns minority seats or unverified old list positions to counties',async()=>{
 const rows=await C.load1991(fetcher),m=A.model(rows,'national-assembly');
 assert.equal(m.counties.length,25);assert.equal(m.counties.reduce((n,g)=>n+g.districts,0),56);
 assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),219);assert.equal(m.counties.reduce((n,g)=>n+g.confirmed,0),90+71+3+2+5+44);
 const reviewed=rows.filter(r=>r.initialElectedEvidence);assert.equal(reviewed.length,43+71+3+3+5+50);assert.equal(reviewed.filter(r=>r.elected===true).length,42+71+3+2+5+50);assert.equal(reviewed.filter(r=>r.elected===false).length,2);assert.equal(reviewed.filter(r=>r.ballot==='regional').length,169);assert.equal(rows.filter(r=>r.ballot==='regional'&&r.elected===true&&!r.initialElectedEvidence).length,48);
 const southeast=require('../sources/history-expansion/research/1991-assembly-original-elected-south-east/runtime-adoption-review.json');
 const picked=southeast.entries.map(x=>{const hits=reviewed.filter(r=>r.ballot===x.ballot&&r.county===x.county&&r.district===x.district&&r.number===x.number&&r.name===x.name&&r.votes===x.votes&&r.sourcePath===x.sourcePath);assert.equal(hits.length,1);const r=hits[0];assert.equal(r.elected,true);assert.equal(r.initialElectedEvidence,x.proofPath);assert.equal(r.initialElectedNotice,southeast.noticeNumber);return r});
 assert.equal(new Set(picked).size,50);assert.deepEqual(['regional','plains','mountain'].map(b=>picked.filter(r=>r.ballot===b).length),[44,3,3]);
 assert(m.counties.every(g=>g.ballot==='regional'&&g.rows.every(r=>r.ballot==='regional'&&r.county)));
 assert.deepEqual(rows.filter(r=>r.ballot==='regional'&&r.elected===null&&r.reportedElected===true).map(r=>r.name).sort(),['宋煦光','王百棋','唐碧娥','曹啟鴻'].sort());
 const holds=[['宋煦光','臺南縣',2,2,null],['王百棋','臺南市',1,2,null],['唐碧娥','臺南市',1,3,null],['曹啟鴻','屏東縣',2,8,null],['陳三思','高雄縣',1,3,true],['盧文峰','高雄縣',3,8,true]];
 for(const [name,county,district,number,elected] of holds){const hit=rows.filter(r=>r.name===name&&r.county===county&&r.district==='第'+district+'选区'&&r.number===number);assert.equal(hit.length,1);assert.equal(hit[0].elected,elected);assert.equal(hit[0].initialElectedEvidence,undefined);assert(!picked.includes(hit[0]));}
  const added=[['桃園縣',3,3,'林熺厚',29772],['臺中縣',3,5,'楊嘉猷',38472],['臺中縣',4,2,'林金泗',37346],['南投縣',1,5,'陳啟吉',39755],['臺北市',1,2,'曾憲棨',38611]];
 for(const [county,district,number,name,votes] of added){const hits=reviewed.filter(r=>r.county===county&&r.district==='第'+district+'选区'&&r.number===number&&r.name===name&&r.votes===votes);assert.equal(hits.length,1);assert.equal(hits[0].elected,true);}
 const chiayi=reviewed.filter(r=>r.initialElectedEvidence==='reports/research-handoffs/20261218-515-chiayi-initial-winners.json');
 assert.deepEqual(chiayi.map(r=>[r.number,r.name,r.votes,r.elected]).sort((a,b)=>a[0]-b[0]),[[1,'蔡啟芳',20114,true],[2,'江義雄',36733,true],[3,'張炳文',17555,true]]);
 assert.equal(m.special.length,2);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),6);assert.deepEqual(m.special.map(g=>[g.ballot,g.seats,g.confirmed,g.confirmedParty]),[['plains',3,3,0],['mountain',3,3,0]]);
 assert(m.special.every(g=>g.geographicKey===null&&g.members.length===0&&g.rows.every(r=>!r.county&&r.ballot===g.ballot)));
 assert.deepEqual(m.special.flatMap(g=>g.rows.filter(r=>r.elected===true).map(r=>[r.ballot,r.number,r.name,r.votes])),[['plains',2,'林榮輝',16935],['plains',3,'林正二',13343],['plains',4,'林忠信',8010],['mountain',1,'江吉明',17006],['mountain',3,'翁文德',14859],['mountain',5,'陳正德',19436]]);
});
test('ties and unknown party remain distinct',()=>{
 const base={office:'provincial-council',county:'甲县',district:'甲县',ballot:'regional',elected:null,reportedElected:true,listedParty:true};
 const m=A.model([{...base,name:'甲',number:1,party:'甲党'},{...base,name:'乙',number:2,party:''}],'provincial-council');
 assert.equal(m.counties[0].leaders.length,2);assert(m.counties[0].leaders.includes('政党待核'));assert.equal(m.counties[0].confirmed,0);
});

test('1991 quota groups and non-geographic list totals stay separate from county candidate seats',async()=>{
 const rows=await C.load1991(fetcher),m=A.model(rows,'national-assembly');const q=require('../sources/history-expansion/research/1991-assembly-women-legal-quota/quota-evidence.json'),l=require('../reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json').nationalList;
 const quota={year:1991,regional:q.regionalGroups.map(g=>({group_id:g.groupId,seats:g.seats,shared_across_districts:g.sharedCountyGroup,reserved_seats:g.status==='quota-derived-from-official-seat-source'?g.womenReservedSeatsDerived:null,provisional_reserved_seats:g.status==='quota-derived-from-official-seat-source'?null:g.womenReservedSeatsDerived,districts:g.districts.map(d=>({reserved_seats:g.sharedCountyGroup?null:d.independentDistrictQuota}))})),lists:q.lists.groups.map(g=>({ballot:g.ballot,party:g.party,seats:g.electedSeatsReference,provisional_reserved_seats:g.womenReservedSeatsDerived}))};
 const result=A.assemblySummary(m,quota,{groups:[...l.groups,...l.overseasGroups],officialRosterVerified:false});assert.equal(result.byCounty.size,25);assert.equal([...result.byCounty.values()].reduce((n,g)=>n+g.reserved_seats,0),19);assert.ok([...result.byCounty.values()].every(g=>g.reserved_seats!==null));assert.equal(result.lists.length,8);assert.equal(result.lists.reduce((n,g)=>n+g.seats,0),100);assert.equal(m.counties.reduce((n,g)=>n+g.seats,0),219);assert.equal(m.special.reduce((n,g)=>n+g.seats,0),6);
 assert.throws(()=>A.assemblySummary(m,{...quota,regional:quota.regional.slice(1)},{groups:[...l.groups,...l.overseasGroups],officialRosterVerified:false}),/尚未载入/);
});

test('1998 Yilan provincial by-election town returns close without inventing local seats',()=>{
 const r=require('../sources/history-expansion/provincial-council-yilan-1989-1998-official.json').records[1],v=A.specialByElectionModel({...r,office:'provincial-council',tickets:'verified',town:'verified'});assert.equal(v.towns.length,12);assert.equal(v.towns.reduce((n,t)=>n+t.valid,0),199292);assert.equal(v.towns.filter(t=>t.leaders[0].number===2).length,10);assert.equal(v.records.filter(c=>c.elected).length,1);assert.throws(()=>A.specialByElectionModel({...r,office:'provincial-council',tickets:'verified',town:'verified',townVotes:r.townVotes.slice(1)}),/范围不符/);
 const a=require('../sources/history-expansion/national-assembly-by-elections-staging.json').records[0],m=A.specialByElectionModel({...a,office:'national-assembly'});assert(m.locatable);assert.equal(m.towns.length,0);assert.equal(m.records.length,0);
 const p=A.specialByElectionModel({office:'provincial-council',date:'1996-05-12',county:null,candidates:[],statistics:{}});assert.equal(p.locatable,false);
});

test('1999 Yilan National Assembly by-election maps only six original-image-verified towns',()=>{
 const r=require('../sources/history-expansion/national-assembly-by-elections-staging.json').records.find(x=>x.date==='1999-03-27'&&x.county==='宜蘭縣'),v=A.specialByElectionModel({...r,office:'national-assembly',town:'verified'});
 assert.equal(v.towns.length,6);assert.equal(v.towns.reduce((s,r)=>s+r.valid,0),39621);assert.equal(v.towns.filter(t=>t.leaders[0].number===1).length,4);
 const rest=['羅東鎮','蘇澳鎮','冬山鄉','三星鄉','五結鄉','南澳鄉'],geo=[...r.towns,...rest].map(name=>({name,county:'宜蘭縣',d:'M0,0Z',box:[0,0,1,1]}));
 assert.deepEqual(A.matchArchiveTownShapes(geo,v).map(x=>x.name),r.towns);
 assert.throws(()=>A.matchArchiveTownShapes(geo.slice(1),v));
 assert.throws(()=>A.matchArchiveTownShapes([...geo,geo[0]],v));
 assert.throws(()=>A.specialByElectionModel({...r,townVotes:r.townVotes.slice(1),office:'national-assembly',town:'verified'}));
 assert.equal(A.specialByElectionModel({...r,officialReturnEvidence:{},office:'national-assembly',town:'verified'}).towns.length,0);
});
