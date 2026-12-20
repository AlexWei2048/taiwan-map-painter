'use strict';
// An additive original-reporting annex, not mapping or ballot allocation.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),prefix='assets/village-precincts/2026-council-reporting-';
const file=prefix+'extension-783-positive.json',archive='sources/villages/2026-changhua-783-intake-station-evidence.json.gz';
const HEAD='edef440e629fae524a5ecfd80d02a526f4b1b07e', G='original_printed_reporting_unit_not_legal_village_mapping',date='2026-11-28';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'], sorted=x=>[...x].sort();
const norm=x=>x.normalize('NFC').trim().replaceAll('台','臺'), labs=x=>x.split(/[、，,\n]+/u).map(x=>x.trim()).filter(Boolean);
const key=(t,m)=>JSON.stringify([norm(t),sorted(m.map(norm))]);
const raw=f=>fs.readFileSync(path.resolve(root,f)),hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function audit(read,prior){
 const m=read(file),groups={},totals={};
 A.equal(m.archive.file,archive);A.equal(hash(raw(archive)),m.archive.sha256);
 A.equal(m.archive.sha256,'d86336684471c4070880ca136eb688291093d8e8c8aa5d100f1ad4410cd516cd');
 const evidence=JSON.parse(zlib.gunzipSync(raw(archive))), pinned=new Map(evidence.map(x=>[x.electorate+'|'+x.station,x]));
 A.equal(pinned.size,2174);
 A.deepEqual([m.researchPR,m.researchHead,m.countyCode??'10007',m.date,m.office,m.grain],[783,HEAD,'10007',date,'council',G]);
 A.deepEqual([m.newVotes,m.newVillageMappings,m.newBoundaries],[0,0,0]);
 A.deepEqual(m.heldNoticeScope,[{ballot:'mountain',stations:['0247'],town:'芬園鄉',workbookMembers:['中崙村','同安村','大竹村'],noticeMembers:['中崙村','大竹村'],reason:'cross_source_original_unit_member_difference_no_allocation'}]);
 A.deepEqual(m.files.map(x=>x.ballot),['plains','mountain']);
 for(const e of m.files){
  const b=e.ballot, k='10007:'+b, g=prior.groups[k], ext=b==='plains'?'':'-expanded', want=b==='plains'?243:330;
  A.equal(e.countyCode,'10007');A.equal(e.baseFile,prefix+'10007-'+b+ext+'.json');A.equal(g.file,e.baseFile);
  A.equal(e.file,prefix+'10007-'+b+'-783-positive-expanded.json');
  A.equal(e.controlFile,'assets/village-precincts/2026-council-'+b+'.json');
  for(const [p,v] of [[e.baseFile,e.baseSha256],[e.file,e.sha256],[e.controlFile,e.controlSha256]])A.equal(hash(raw(p)),v);
  const old=read(e.baseFile),now=read(e.file);
  A.equal(e.oldRows,g.rows);A.equal(e.oldRows,old.units.length);
  A.deepEqual({...now,units:old.units},old);A.deepEqual(now.units.slice(0,e.oldRows),old.units);
  const add=now.units.slice(e.oldRows);A.equal(add.length,want);
  const former=new Set(old.units.map(u=>key(u.townOfficial,u.originalMembers)));
  const scopeSeen=new Set(former), used=new Set(old.units.flatMap(u=>u.stationEvidence.map(w=>w.station))), reportingKeys=new Set(old.units.map(u=>u.reportingKey).filter(Boolean));
  const cid='council:10007:'+(b==='plains'?'09':'10');
  const by=new Map(read(e.controlFile).stations.filter(x=>x.countyCode==='10007'&&x.contestId===cid).map(x=>[x.station,x]));
  A.equal(by.size,1087);
  const delta={rows:0,statisticsFields:0,stationRows:0,controls:0,zero:0,combined:0,noPriorPartial:0};
  for(const x of add){
   A.deepEqual([x.electionDate,x.office,x.ballot,x.countyCode,x.contestId,x.scopeStatus,x.unitId,x.mappingNotProposed,x.boundaryNotProposed,x.researchPR,x.researchHead],[date,'council',b,'10007',cid,G,null,true,true,783,HEAD]);
   A.equal(x.taskId,'village:2026-council-'+b+':10007');
   A.equal(x.priorPartialStatistics,null);A.equal(x.fullyMappedStatisticsBefore,null);
   const expected=key(x.townOfficial,x.originalMembers);
   A.ok(!scopeSeen.has(expected));scopeSeen.add(expected);A.ok(!reportingKeys.has(x.reportingKey));reportingKeys.add(x.reportingKey);
   A.equal(x.reportingKey,hash(JSON.stringify([date,cid,x.townOfficial,sorted(x.originalMembers)])).slice(0,24));
   const st=Object.fromEntries(F.map(q=>[q,0])),v={},noticeMembers=new Set(),members=new Set();
   A.ok(x.stationEvidence.length);
   for(const w of x.stationEvidence){
    const row=by.get(w.station),n=pinned.get(b+'|'+w.station);
    A.ok(row&&n&&!used.has(w.station)&&row.unitId===null);used.add(w.station);
    A.ok(!(b==='mountain'&&w.station==='0247'));
    A.equal(n.scopeStatus,'explicit_scope_matches_original_unit');A.equal(norm(n.town),norm(x.townOfficial));A.equal(norm(row.townOfficial),norm(x.townOfficial));
    A.deepEqual([w.sheet,w.rows,w.originalLabelLines],[row.sourceSheet,[row.sourceRow,...row.continuationRows],labs(row.originalVillageLabel)]);
    A.deepEqual([w.noticePage,w.noticeSheet,w.noticeRow],[n.source.noticePdfPage,n.source.noticeSheet,n.source.noticeAnchorWorksheetRow]);
    A.deepEqual(n.statistics,row.statistics);
    for(const m of w.originalLabelLines)members.add(norm(m));for(const m of n.evidenceOnlyScopeVillages)noticeMembers.add(norm(m));
    for(const f of F){A.ok(Number.isSafeInteger(row.statistics[f])&&row.statistics[f]>=0);st[f]+=row.statistics[f];}
    for(const [id,,cnt] of row.votes){A.ok(Number.isSafeInteger(cnt)&&cnt>=0);v[id]=(v[id]??0)+cnt;}
   }
   A.deepEqual(key(x.townOfficial,[...members]),expected);A.deepEqual(key(x.townOfficial,[...noticeMembers]),expected);
   A.deepEqual(st,x.statisticsAfter);A.deepEqual(v,x.candidateVotesControlOnly);
   A.ok(st.registered_voters>0&&st.registered_voters>=st.ballots_cast);A.equal(st.ballots_cast,st.valid_votes+st.invalid_votes);
   A.equal(st.valid_votes,Object.values(v).reduce((i,j)=>i+j,0));
   delta.rows++;delta.statisticsFields+=4;delta.stationRows+=x.stationEvidence.length;delta.controls+=Object.keys(v).length;delta.combined+=+(x.originalMembers.length>1);delta.noPriorPartial++;
  }
  A.deepEqual(delta,e.counts);
  groups[k]={...g,file:e.file};for(const [p,v] of Object.entries(delta)){totals[p]=(totals[p]??0)+v;groups[k][p]=(groups[k][p]??0)+v;}
 }
 A.deepEqual(totals,{rows:573,statisticsFields:2292,stationRows:797,controls:3126,zero:0,combined:116,noPriorPartial:573});
 return {file,groups,...totals};
}
module.exports={audit};