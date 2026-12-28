'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),M=require('../history-early-seat-map.js'),E=require('../history-export-core.js'),norm=x=>String(x??''),o=require('../sources/history-expansion/national-assembly-by-elections-staging.json'),proof=require('../reports/research-handoffs/20261227-pr463-464-archive-visible-witness-replay.json'),official=require('../sources/history-expansion/research/1993-taichung-na-d3-official-winners/evidence.json');
const snapshot=()=>C.assemblyByElectionCoverage(structuredClone(o),norm),find=(x,date)=>x.records.find(r=>r.date===date);
test('1993 two already official winner rows export the same verified recommendation and elected status',()=>{
 const result=snapshot(),r=find(result,'1993-10-02'),m=M.specialByElectionModel(r,norm),before=structuredClone(r);
 a.equal(m.official,false);a.equal(m.complete,false);a.deepEqual(m.towns,[]);
 a.deepEqual(m.records.map(c=>[c.name,c.party,c.gender,c.votes,c.elected,c.listedParty,c.number,c.incumbent,c.share]),official.officialWinnerRows.map(c=>[c.candidate_name,c.party_name,c.gender,c.votes,true,false,null,null,null]));
 a.deepEqual(r,before);a.equal(r.rosterComplete,false);a.deepEqual(r.statistics,{registered_voters:null,ballots_cast:null,valid_votes:null,invalid_votes:null});a.equal(r.townsEvidence.geometryVerified,false);
 const lines=E.archiveCsv(m.records,norm).replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(s=>s.replace(/^"|"$/g,'').split('","'));
 const header=lines[0];a.deepEqual(lines.slice(1).map(c=>[c[header.indexOf('姓名')],c[header.indexOf('政党核验')],c[header.indexOf('得票数')],c[header.indexOf('号次')],c[header.indexOf('得票率（%）')],c[header.indexOf('已核当选')]]),[['蘇秀姃','按现有证据收录','36278','','','是'],['周家齊','按现有证据收录','34566','','','是']]);
 for(const modify of [x=>x.winnerNotice.sha256='0'.repeat(64),x=>x.winnerNotice.number+='異',x=>x.candidates[0].votes++,x=>x.candidates[0].party='別黨',x=>x.candidates[1].elected=false,x=>x.date='1993-10-03',x=>x.sources=[]]){const bad=structuredClone(r);modify(bad);a.ok(M.specialByElectionModel(bad,norm).records.every(c=>c.elected===null&&c.listedParty));}
 for(const [date,county,district,expected] of proof.unchangedModels){const c=result.records.find(x=>x.date===date&&x.county===county&&x.district===district);a.deepEqual(M.specialByElectionModel(c,norm),expected);}
});
test('1990 official date, reported-only witness and all formal unknowns stay separate',()=>{
 const result=snapshot(),r=find(result,'1990-06-16'),before=structuredClone(r),w=C.assemblyByElectionReportedWitness(r,norm);
 a.deepEqual(w,{label:'同期文献报载（非正式名册）',name:'陳濬全',party:'中國國民黨',note:'报载当选及党别，不等于正式当选公告或推荐；《台湾文献》原页日标17，中选会大事记确认投票日6月16日。'});
 a.deepEqual(r,before);a.equal(r.seats,null);a.deepEqual(r.candidates,[]);a.deepEqual(r.statistics,{registered_voters:null,ballots_cast:null,valid_votes:null,invalid_votes:null});a.equal(r.reportedWinners[0].elected_official,null);a.equal(r.reportedWinners[0].party_formal,null);
 a.deepEqual(M.specialByElectionModel(r,norm).records,[]);a.ok(!E.archiveCsv([],norm).includes('陳濬全'));a.equal(result.records.filter(x=>C.assemblyByElectionReportedWitness(x,norm)).length,1);
 for(const modify of [x=>x.date='1990-06-17',x=>x.reportedWinners[0].name='別人',x=>x.reportedWinners[0].party_formal='中國國民黨',x=>x.reportedWinners[0].elected_official=true,x=>x.seats=1,x=>x.statistics.registered_voters=0,x=>x.sources=[]]){const bad=structuredClone(r);modify(bad);a.equal(C.assemblyByElectionReportedWitness(bad,norm),null);}
});
