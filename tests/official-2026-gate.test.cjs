const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash,webcrypto}=require('node:crypto');
const Core=require('../history-core.js');
function fixture(){
 const offices=['mayor','council','township'];
 const directory={districts:offices.map(type=>({id:type,type,county:'甲县',name:type==='township'?'甲县乙乡':type==='council'?'第1选区':'甲县',seats:1,candidateIds:[type+'1',type+'2']})),candidates:offices.flatMap(type=>[1,2].map(number=>({id:type+number,districtId:type,type,number,name:'候选人'+number,party:'甲党',county:'甲县'})))};
 const snapshot={schemaVersion:2,year:2026,completeness:'full',publicationStatus:'provisional',elections:directory.districts.map(d=>({office:d.type,year:2026,election_id:'2026-'+d.type})),contests:directory.districts.map(d=>({contest_id:d.id,election_id:'2026-'+d.type,seats:1,county_name:d.county,district_name:d.type==='township'?'乙乡':d.name,electorate:'regional',valid_votes:100,registered_voters:150,ballots_cast:105,invalid_votes:5})),candidacies:directory.candidates.map(c=>({candidate_id:c.id,contest_id:c.districtId,ballot_number:String(c.number),candidate_name:c.name,party_name:c.party,votes:c.number===1?60:40,elected_official:c.number===1})),rows:directory.candidates.map(c=>({candidateId:c.id,type:c.type,level:{mayor:'county',council:'district',township:'town'}[c.type],number:String(c.number),county:c.county,name:c.name,party:c.party,electorate:'regional',district:c.type==='council'?'第1选区':'',town:c.type==='township'?'乙乡':'',votes:c.number===1?60:40,elected:c.number===1}))};
 const bytes=Buffer.from(JSON.stringify(snapshot));
 const manifest={schemaVersion:1,year:2026,status:'published',resultStatus:'provisional',file:'assets/history-2026.json',candidateCount:6,districtCount:3,sha256:createHash('sha256').update(bytes).digest('hex')};
 return {directory,snapshot,bytes,manifest};
}
test('2026 publication requires exact checksum and full reconciled result',async()=>{
 const {directory,snapshot,bytes,manifest}=fixture();
 assert.deepEqual(await Core.decodeOfficial2026(bytes,manifest,directory,webcrypto),snapshot);
 await assert.rejects(Core.decodeOfficial2026(Buffer.concat([bytes,Buffer.from(' ')]),manifest,directory,webcrypto),/校验值不一致/);
 await assert.rejects(Core.decodeOfficial2026(bytes,manifest,directory,null),/HTTPS/);
 assert.equal(Core.official2026Manifest({...manifest,status:'awaiting_results'},directory),false);
 assert.equal(Core.official2026Manifest({...manifest,file:'assets/other.json'},directory),false);
});
test('2026 result gate rejects inconsistent district, candidate, vote and town rows',()=>{
 const mutations=[s=>s.candidacies[0].votes++,s=>s.candidacies[0].elected_official=false,s=>s.candidacies[0].candidate_id=s.candidacies[1].candidate_id,s=>s.candidacies[0].ballot_number='3',s=>s.rows[0].votes++,s=>s.rows.pop(),s=>s.contests[0].valid_votes++,s=>s.contests[0].ballots_cast=99,s=>s.contests[0].seats=2,s=>s.publicationStatus='certified',s=>s.rows.push({...s.rows[0],level:'town',town:'甲',votes:60}),s=>s.rows.push({...s.rows[0]})];
 for(const mutate of mutations){const {snapshot,manifest,directory}=fixture();mutate(snapshot);assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/校验失败/)}
});

test('2026 gate rejects geography and party/name metadata drift and invalid town profiles',()=>{
 const mutations=[
  s=>s.contests[0].county_name='其他县',
  s=>s.contests[1].electorate='mountain',
  s=>s.contests[1].district_name='第2选区',
  s=>s.candidacies[0].candidate_name='其他人',
  s=>s.candidacies[0].party_name='其他党',
  s=>s.rows[0].county='其他县',
  s=>s.rows[0].party='其他党',
  s=>s.rows[2].district='第2选区',
  s=>s.rows[4].town='其他乡',
  s=>s.townProfiles=[{office:'mayor',county:'甲县',town:'乙乡',registered_voters:100,ballots_cast:80,valid_votes:75,invalid_votes:5}]
 ];
 for(const mutate of mutations){const {snapshot,manifest,directory}=fixture();mutate(snapshot);assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/校验失败/)}
});
test('2026 gate accepts complete town details and reconciled mayor turnout',()=>{
 const {snapshot,manifest,directory}=fixture();
 snapshot.rows.push(...snapshot.rows.slice(0,2).map(row=>({...row,level:'town',town:'乙乡'})));
 snapshot.townProfiles=[{office:'mayor',county:'甲县',town:'乙乡',registered_voters:150,ballots_cast:105,valid_votes:100,invalid_votes:5}];
 assert.equal(Core.validateOfficial2026(snapshot,manifest,directory),snapshot);
 snapshot.townProfiles[0].valid_votes=99;snapshot.townProfiles[0].invalid_votes=6;
 assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/乡镇有效票/);
});

test('2026 partial official town electorates do not invent turnout',()=>{
 const {snapshot,manifest,directory}=fixture();
 snapshot.rows.push(...snapshot.rows.slice(0,2).map(row=>({...row,level:'town',town:'乙乡'})));
 snapshot.townProfiles=[{office:'mayor',county:'甲县',town:'乙乡',profile_status:'registered_and_valid_only',registered_voters:150,registered_voters_male:70,registered_voters_female:80,ballots_cast:null,valid_votes:100,invalid_votes:null,source_url:'https://web.cec.gov.tw/api/file/test.pdf'}];
 assert.equal(Core.validateOfficial2026(snapshot,manifest,directory),snapshot);
 snapshot.townProfiles[0].ballots_cast=105;
 assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/乡镇部分统计/);
});

 test('reported Matsu electorates require four exact town profiles, provenance and county reconciliation',()=>{
 const {snapshot,manifest,directory}=fixture();
 const d=directory.districts[0];d.id='mayor:09007';d.county='连江县';d.name='连江县';
 snapshot.contests[0].contest_id=d.id;snapshot.contests[0].county_name=d.county;snapshot.contests[0].district_name=d.name;snapshot.contests[0].registered_voters=150;
 for(const c of directory.candidates.slice(0,2)){c.districtId=d.id;c.county=d.county;}
 for(const c of snapshot.candidacies.slice(0,2))c.contest_id=d.id;
 for(const r of snapshot.rows.slice(0,2))r.county=d.county;
 const names=['南竿乡','北竿乡','莒光乡','东引乡'];
 for(const town of names)snapshot.rows.push(...snapshot.rows.slice(0,2).map(r=>({...r,level:'town',town,votes:r.votes/4})));
 snapshot.townProfiles=names.map((town,i)=>({office:'mayor',county:d.county,town,profile_status:'registered_and_valid_only',source_kind:'reported_election_commission_electorate_pending_original',registered_voters:[40,40,35,35][i],registered_voters_male:null,registered_voters_female:null,ballots_cast:null,valid_votes:25,invalid_votes:null,source_url:'https://www.matsu-news.gov.tw/news/article/246433'}));
 assert.equal(Core.validateOfficial2026(snapshot,manifest,directory),snapshot);
 snapshot.townProfiles[0].registered_voters++;
 assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/全县对账/);
 snapshot.townProfiles[0].registered_voters--;snapshot.townProfiles[0].source_url='https://example.com';
 assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/乡镇部分统计/);
 });

 test('Yilan station partial profiles accept only the documented complete station intervals',()=>{
 const {snapshot,manifest,directory}=fixture();const d=directory.districts[0];d.id='mayor:10002';d.county='宜兰县';d.name='宜兰县';
 snapshot.contests[0].contest_id=d.id;snapshot.contests[0].county_name=d.county;snapshot.contests[0].district_name=d.name;
 for(const c of directory.candidates.slice(0,2)){c.districtId=d.id;c.county=d.county;}
 for(const c of snapshot.candidacies.slice(0,2))c.contest_id=d.id;
 for(const r of snapshot.rows.slice(0,2))r.county=d.county;
 snapshot.rows.push(...snapshot.rows.slice(0,2).map(r=>({...r,level:'town',town:'壮围乡'})));
 snapshot.townProfiles=[{office:'mayor',county:d.county,town:'壮围乡',profile_status:'registered_and_valid_only',source_kind:'official_station_electorate_partial_transcription',source_url:'https://web.cec.gov.tw/api/file/afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf',registered_voters:150,registered_voters_male:null,registered_voters_female:null,ballots_cast:null,invalid_votes:null,valid_votes:100,station_first:252,station_last:275,station_count:24}];
 assert.equal(Core.validateOfficial2026(snapshot,manifest,directory),snapshot);
 snapshot.townProfiles[0].station_count=23;assert.throws(()=>Core.validateOfficial2026(snapshot,manifest,directory),/乡镇部分统计/);
 });

test('signed winner notices are scoped to their actual county, office and candidate',()=>{
 const {snapshot,manifest,directory}=fixture();
 const winner=snapshot.candidacies.find(w=>w.candidate_id==='township1');winner.gender='女';
 const notice={office:'township',county:'甲县',date:'2026-12-04',documentNumber:'甲選一字第11531503021號',articleUrl:'https://web.cec.gov.tw/ptec/article/66566',pdfUrl:'https://web.cec.gov.tw/api/file/6dbd220d-4331-457b-9f6d-81779e4915a5.pdf',sha256:'a'.repeat(64),winners:[{contestId:'township',candidateId:'township1',name:'候选人1',gender:'女',party:'甲党',votes:60,page:1}]};
 snapshot.provenance={winnerNotices:[notice]};
 assert.equal(Core.validateOfficial2026(snapshot,manifest,directory),snapshot);
 assert.equal(snapshot.publicationStatus,'provisional');
 assert.deepEqual(Core.official2026WinnerNoticeSummary(snapshot,'township','甲县'),{notices:[notice],count:1,total:1});
 assert.equal(Core.official2026WinnerNoticeSummary(snapshot,'township','乙县'),null);
 assert.equal(Core.official2026WinnerNoticeSummary(snapshot,'mayor','甲县'),null);
 for(const mutate of [n=>{n.office='mayor'},n=>{n.county='丙县'},n=>{n.date='2026-11-28'},n=>{n.winners[0].votes++},n=>{n.winners[0].candidateId='township2'},n=>{n.winners[0].name='其他人'},n=>{n.winners[0].page=0},n=>{n.pdfUrl='https://example.invalid/test.pdf'},n=>{n.winners.push(n.winners[0])}]){
  const copy=structuredClone(snapshot);mutate(copy.provenance.winnerNotices[0]);assert.throws(()=>Core.validateOfficial2026(copy,manifest,directory),/当选公告/);
 }
});

test('checked-in signed notices attach to the current main vote snapshot without changing it',()=>{
 const snapshot=require('../assets/history-2026.json');
 const archive=require('../assets/history-2026-winner-notices.json');
 const after=Core.attach2026WinnerNotices(snapshot,archive);
 assert.equal(snapshot.provenance.winnerNotices,undefined);
 assert.equal(after.rows,snapshot.rows);
 assert.equal(after.contests,snapshot.contests);
 assert.equal(after.candidacies,snapshot.candidacies);
 assert.equal(after.publicationStatus,'provisional');
 assert.equal(archive.winnerNotices.length,61);
 const central=archive.winnerNotices.filter(n=>n.documentNumber==='中選務字第1153150417號');
 assert.equal(central.length,44);
 assert.equal(central.filter(n=>n.office==='mayor').flatMap(n=>n.winners).length,22);
 assert.equal(central.filter(n=>n.office==='council').flatMap(n=>n.winners).length,919);
 for(const [office,count] of [['mayor',22],['council',221]]){
  const summary=Core.official2026WinnerNoticeSummary(after,office,'');
  assert.equal(summary.count,count);
  assert.equal(summary.total,count);
 }
 const divergent=structuredClone(archive);
 divergent.winnerNotices.find(n=>n.documentNumber==='中選務字第1153150417號').sha256='b'.repeat(64);
 assert.throws(()=>Core.attach2026WinnerNotices(snapshot,divergent),/当选公告来源/);
 const duplicate=structuredClone(archive);
 duplicate.winnerNotices.push(duplicate.winnerNotices.at(-1));
 assert.throws(()=>Core.attach2026WinnerNotices(snapshot,duplicate),/当选公告来源/);
 const hualien=Core.official2026WinnerNoticeSummary(after,'mayor','花莲县');
 assert.equal(hualien.notices[0].winners[0].votes,63013);
 assert.equal(hualien.notices[0].winners[0].page,2);
 const detached=archive.winnerNotices.find(n=>n.office==='township'&&n.county==='新北市');
 const forged=structuredClone(archive);
 delete forged.winnerNotices.find(n=>n.office==='township'&&n.county==='新北市').noticeSha256;
 assert.throws(()=>Core.attach2026WinnerNotices(snapshot,forged),/当选公告来源/);
 assert.notEqual(detached.noticePdfUrl,detached.pdfUrl);
 const shifted=structuredClone(archive);
 const changed=shifted.winnerNotices.flatMap(n=>n.winners).find(w=>w.openingNameAsStored);
 changed.name='其他人';
 assert.throws(()=>Core.attach2026WinnerNotices(snapshot,shifted),/当选公告与候选人/);
 for(const [county,count] of [['屏东县',33],['台东县',16],['桃园市',1],['新北市',1],['台中市',1],['',204]]){
  const summary=Core.official2026WinnerNoticeSummary(after,'township',county);
  assert.equal(summary.count,count);
  assert.equal(summary.total,county?count:204);
 }
});

 test('Published 2026 results omit obsolete pending-announcement title suffix without upgrading verification',()=>{
 const {snapshot,manifest}=fixture();
 assert.equal(Core.official2026Label(snapshot),'');
 assert.equal(snapshot.publicationStatus,'provisional');
 assert.equal(manifest.resultStatus,'provisional');
 assert.equal(Core.official2026Label({...snapshot,publicationStatus:'certified'}),'正式公告结果');
 assert.equal(Core.official2026Label({...snapshot,year:2022}),'');
 });
