'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),archive='sources/history-expansion/provincial-council-yilan-1989-1998-official.json';
const expected='官方候选人及乡镇得票、该补缺席位的现任身份已核；投票概况及历史法定范围待核。',pending='官方候选人及乡镇得票已核；投票概况及现任身份待核。',partial='会议确认两名候选人及唯一当选人、选举人数和实投；正式票表及下级统计待补。';
test('1998 Yilan archive note matches exact verified vacancy; no promotion for altered evidence',()=>{
 const original=read(archive),v=H.provincialCouncilByElectionCoverage(original,norm),r=v.records.find(r=>r.date==='1998-01-24');a.equal(r.sourceReview,'verified');a.deepEqual(r.candidates.map(c=>[c.name,c.incumbent]),[['文祖湘',false],['陳歐珀',false]]);
 a.equal(H.provincialByElectionArchiveNote(r),expected);a.equal(v.results[0].all.status,'core');a.deepEqual(H.provincialByElectionAudit(original,null,norm).tasks.map(x=>x.field).sort(),['district_scope','town_turnout','turnout']);
 a.deepEqual([r.statistics.registered_voters,r.statistics.ballots_cast,r.statistics.valid_votes,r.statistics.invalid_votes],[null,null,199292,null]);
 for(const change of [q=>q.date='1996-05-12',q=>q.sourceReview='pending',q=>q.office='national-assembly',q=>q.candidates[0].incumbent=null,q=>q.candidates[1].incumbent=true,q=>q.candidates[0].name='別人',q=>q.candidates[0].votes++,q=>q.vacancyReview.sha256='wrong',q=>delete q.townVotes]){const bad=structuredClone(r);change(bad);a.equal(H.provincialByElectionArchiveNote(bad),pending);}
 a.equal(H.provincialByElectionArchiveNote({...r,tickets:'pending'}),partial);
 const source=fs.readFileSync('history-coverage.js','utf8');a.match(source,/entry\.provincialArchive\?provincialByElectionArchiveNote\(r\)/);a.match(source,/c\.incumbent===true\?'是':c\.incumbent===false\?'':'—'/);
});
test('narrow coverage note cache is consistent across both public entries and Miaoli source remains',()=>{
 const l=fs.readFileSync('history-loader.js','utf8'),pages=['index.html','map-v60.html'].map(p=>fs.readFileSync(p,'utf8').match(/history-loader[.]js[?]v=([^"]+)/)[1]);a.equal(pages[0],pages[1]);a.ok(pages[0].endsWith('-yilan1998-incumbency-note-v1-hsinchu2026-township-original-source-v1-changhua2026-township-original-source-v1-pingtung2026-township-original-source-v1-hsinchu-city2012-north-group-v1'));a.ok(l.includes("versions['history-coverage.js']+='-yilan1998-incumbency-note-v1-hsinchu2026-township-original-source-v1-changhua2026-township-original-source-v1-pingtung2026-township-original-source-v1'"));a.ok(l.includes("versions['history-coverage.js']+='-miaoli2026-township-original-source-v1'"));a.ok(fs.readFileSync('history-coverage.js','utf8').includes('miaoli2026TownshipProofPath'));
});
