const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=process.env.NTPC_TEST_BASE||path.resolve(__dirname,'..');
const json=p=>JSON.parse(fs.readFileSync(path.join(base,p)));
const registry=json('assets/village-geography.json');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(process.env.NTPC_TEST_UI||path.join(base,'history-villages.js'),'utf8'),ctx);
const warn=ctx.HistoryVillages.newTaipei2026PartialTransferNotice;
const eventId='ntpc-2026-07-01-borough-reorganization';
const note='2026-07-01 区划调整（仅原件列明的局部邻级关系），跨年范围不可直接比较';
const expected=new Map([['林口區',new Set(['湖南里','南勢里','新林里','力行里','頭湖里','文湖里'])],['板橋區',new Set(['懷翠里','福翠里'])],['三重區',new Set(['五谷里','德厚里'])]]);
const old=json('assets/village-elections/2024-president-regional/65000.json'),current=json('assets/village-elections/2026-mayor-regional/65000.json');
const matches=(s,u)=>(expected.get(u.townOfficial)?.has(u.nameOfficial)??false)&&u.unitType==='village';
test('2024/2026 actual raw all county units match exactly 6 old / 10 current village warnings, no other village gets new notice',()=>{
 for(const [s,num] of [[old,6],[current,10]]){const before=JSON.stringify(s.units);const passed=s.units.filter(u=>warn(registry,u,s.electionDate));A.equal(passed.length,num);for(const u of s.units)A.equal(warn(registry,u,s.electionDate),matches(s,u)?note:'',`${s.electionDate} ${u.townOfficial} ${u.nameOfficial}`);A.equal(JSON.stringify(s.units),before);}
});
test('display note refuses wrong period, county, group, original name and tampered source event',()=>{
 const u=current.units.find(u=>u.townOfficial==='林口區'&&u.nameOfficial==='新林里');A.equal(warn(registry,u,current.electionDate),note);
 for(const d of ['2024-01-13','2022-11-26','2026-07-01','2026-11-29',null])A.equal(warn(registry,u,d),'');
 for(const changed of [{countyCode:'64000'},{townOfficial:'淡水區'},{nameOfficial:'東林里'},{unitType:'combined'}])A.equal(warn(registry,{...u,...changed},current.electionDate),'');
 for(const modify of [e=>e.effectiveFrom='2026-07-02',e=>e.geometryStatus='certified',e=>e.linkouNeighborhoodTransferEvidence.exactGeometry=true,e=>e.linkouNeighborhoodTransferEvidence.legalPrecinctMapping=true,e=>e.linkouNeighborhoodTransferEvidence.transferVotes=true,e=>e.linkouNeighborhoodTransferEvidence.observedRelationCount=154,e=>e.newVillages['林口區'].新林里=['湖南里']]){const g=structuredClone(registry);modify(g.administrativeEvents.find(e=>e.id===eventId));A.equal(warn(g,u,current.electionDate),'');}
 const b=current.units.find(u=>u.townOfficial==='板橋區'&&u.nameOfficial==='懷翠里');for(const modify of [e=>e.additionalNeighborhoodTransferEvidence.transferVotes=true,e=>e.additionalNeighborhoodTransferEvidence.groups.find(g=>g.town==='板橋區').researchPR=835,e=>e.boundaryAdjustments['板橋區']=[['懷翠里','五谷里']]]){const g=structuredClone(registry);modify(g.administrativeEvents.find(e=>e.id===eventId));A.equal(warn(g,b,current.electionDate),'');}
});
