'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const prefix='assets/village-precincts/2026-council-reporting-63000-';
const file='assets/village-precincts/2026-council-reporting-extension-786.json';
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const counts=['rows','statisticsFields','stationRows','controls','zero','combined','noPriorPartial'];
const root=path.resolve(__dirname,'..');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(root,f))).digest('hex');
const canon=s=>s.normalize('NFC').replaceAll('糖\ue02d里','糖廍里').trim();
const members=s=>[...new Set(s.split(/[、,，\n]+/u).map(canon).filter(Boolean))].sort();
const key=(t,n)=>JSON.stringify([canon(t),[...n].map(canon).sort()]);
function audit(read,prior){
 const m=read(file),groups={},totals=Object.fromEntries(counts.map(x=>[x,0]));
 a.equal(m.researchPR,786);a.equal(m.grain,'original_printed_reporting_unit_not_legal_village_mapping');
 a.equal(m.researchHead,'5abf8d40f1c930caaddbe0190bfefe4bb7407aed');
 a.equal(m.date,'2026-11-28');a.equal(m.office,'council');
 a.deepEqual([m.newVotes,m.newVillageMappings,m.newBoundaries],[0,0,0]);
 a.equal(m.files.length,2);assertProof(m);
 for(const f of m.files){
  const ballot=f.ballot, k='63000:'+ballot, n={plains:'07',mountain:'08'}[ballot];
  a.ok(n&&!groups[k],'Taipei 786 ballot');a.equal(f.file,prefix+ballot+'-workbook-786-expanded.json');
  a.equal(f.baseFile,prefix+ballot+'-positive-expanded.json');a.equal(prior.groups[k].file,f.baseFile);
  a.equal(f.controlFile,'assets/village-precincts/2026-council-'+ballot+'.json');
  for(const [p,h] of [[f.file,f.sha256],[f.baseFile,f.baseSha256],[f.controlFile,f.controlSha256]])a.equal(hash(p),h);
  const base=read(f.baseFile),full=read(f.file), ctrl=read(f.controlFile).stations.filter(r=>r.countyCode==='63000'&&r.contestId==='council:63000:'+n);
  const by=new Map(ctrl.map(r=>[r.station,r])), exact=new Map();
  a.equal(by.size,1790);a.equal(ctrl.length,1790);
  for(const r of ctrl) if(r.statistics.registered_voters>0) {
   const k=key(r.townOfficial,members(r.originalVillageLabel));
   if(!exact.has(k))exact.set(k,[]);exact.get(k).push(r.station);
  }
  a.deepEqual({...full,units:base.units},base);a.deepEqual(full.units.slice(0,f.oldRows),base.units);
  a.equal(base.units.length,f.oldRows);a.equal(f.oldRows,ballot==='plains'?13:16);
  const seen=new Set(base.units.map(r=>key(r.townOfficial,r.originalMembers))), stationSeen=new Set(base.units.flatMap(r=>r.stationEvidence.map(s=>s.station)));
  const ids=new Set(base.units.map(r=>r.reportingKey)), batch=Object.fromEntries(counts.map(n=>[n,0]));
  for(const u of full.units.slice(f.oldRows)){
   const kk=key(u.townOfficial,u.originalMembers);
   a.ok(!seen.has(kk)&&!ids.has(u.reportingKey),'Taipei 786 duplicate group');
   a.ok(u.unitId===null&&u.mappingNotProposed===true&&u.boundaryNotProposed===true,'Taipei 786 mapping claim');
   a.equal(u.scopeStatus,m.grain);a.equal(u.scopeType,'original_single_village_reporting_unit');a.equal(u.researchPR,786);a.equal(u.researchHead,m.researchHead);
   a.equal(u.originalMembers.length,1);a.equal(u.contestId,'council:63000:'+n);a.equal(u.ballot,ballot);
   const stations=u.stationEvidence.map(s=>s.station);a.ok(stations.length&&new Set(stations).size===stations.length,'Taipei 786 invalid stations');
   a.deepEqual([...stations].sort(),[...(exact.get(kk)||[])].sort());
   const sv=Object.fromEntries(fields.map(k=>[k,0])),votes={};
   for(const e of u.stationEvidence){
    const r=by.get(e.station);a.ok(r&&!stationSeen.has(e.station),'Taipei 786 repeated/missing station');stationSeen.add(e.station);
    a.equal(r.unitId,null);a.equal(canon(r.townOfficial),canon(u.townOfficial));a.equal(e.sheet,r.sourceSheet);
    a.deepEqual(e.rows,[r.sourceRow,...r.continuationRows]);a.deepEqual(e.originalLabelLines,r.originalVillageLabel.split('\n'));
    for(const f of fields){a.ok(Number.isSafeInteger(r.statistics[f])&&r.statistics[f]>=0);sv[f]+=r.statistics[f];}
    for(const [id,,v] of r.votes){a.ok(Number.isSafeInteger(v)&&v>=0);votes[id]=(votes[id]??0)+v;}
   }
   a.deepEqual(sv,u.statisticsAfter);a.deepEqual(votes,u.candidateVotesControlOnly);
   a.equal(sv.valid_votes, Object.values(votes).reduce((n,v)=>n+v,0));a.equal(sv.ballots_cast,sv.valid_votes+sv.invalid_votes);a.ok(sv.registered_voters>0&&sv.registered_voters>=sv.ballots_cast);
   seen.add(kk);ids.add(u.reportingKey);batch.rows++;batch.statisticsFields+=4;batch.stationRows+=stations.length;batch.controls+=Object.keys(votes).length;batch.noPriorPartial++;
  }
  a.equal(batch.rows,f.newRows);a.equal(f.newRows,ballot==='plains'?435:429);
  a.equal(full.units.length,ballot==='plains'?448:445);
  a.deepEqual([...stationSeen].filter(x=>by.get(x)?.statistics.registered_voters>0).sort(),ctrl.filter(r=>r.statistics.registered_voters>0).map(r=>r.station).sort());
  groups[k]={...prior.groups[k],file:f.file};for(const x of counts){groups[k][x]=(groups[k][x]??0)+batch[x];totals[x]+=batch[x];}
 }
 a.deepEqual([totals.rows,totals.statisticsFields,totals.combined],[864,3456,0]);
 return {file,groups,...totals};
}
function assertProof(m){
 a.equal(m.candidate.sha256,'e9d7792b55be10fdb90cf60e80646eb625ab16ee0e3ea43be58b7c53498f9c8c');
 a.equal(hash(m.candidate.file),m.candidate.sha256);a.equal(hash(m.sourceProof.file),m.sourceProof.sha256);
}
module.exports={audit,prefix};
