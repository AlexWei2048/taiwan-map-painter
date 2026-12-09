const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');
const proof=require('../sources/history-expansion/research/1991-assembly-overseas-official-winners/evidence.json'),data=require('../sources/history-expansion/national-assembly-1991-list-text-review.json');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1991 overseas notice preserves nomination and personal-vote nulls and matches 20 records',()=>{
 const actual=data.officialOverseasWinnerEvidence.records;
 assert.equal(actual.length,20);assert.equal(new Set(actual.map(x=>x.recommendedParty+'|'+x.candidateName)).size,20);
 for(const r of proof.records){const x=actual.find(x=>x.candidateName===r.name&&x.recommendedParty===r.recommendedParty);assert(x);assert.equal(x.gender,r.gender);assert.equal(x.elected,true);assert.equal(x.nominationRank,null);assert.equal(x.votes,null);}
 assert.equal(data.groups.filter(g=>g.ballot==='overseas').flatMap(g=>g.rows).length,24);
 assert(data.groups.flatMap(g=>g.rows).every(r=>r.nominationRank===null&&r.elected===null));
});
test('1991 overseas notice adds only winner-name coverage',async()=>{
 const x=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);
 assert.equal(x.all.metrics.find(m=>m.label==='不分区／侨选当选人姓名').complete,20);
 assert.equal(x.all.metrics.find(m=>m.label==='不分区／侨选提名记录').complete,0);
 assert.equal(x.all.officialOverseasWinnerEvidence.completeCandidateRoster,false);
});
test('1991 overseas notice rejects changed name',async()=>{
 const bad=async p=>{const res=await fetcher(p);if(!p.includes('national-assembly-1991-list-text-review.json'))return res;const v=await res.json();v.officialOverseasWinnerEvidence.records[0].candidateName+='X';return {ok:true,json:async()=>v}};
 await assert.rejects(()=>C.loadExpansionCoverage('national-assembly',1991,norm,bad),/侨选当选公告补证不符/);
});
