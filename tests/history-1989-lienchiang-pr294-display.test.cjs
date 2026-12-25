const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-candidate-archive.js'),E=require('../history-early-workspace.js'),n=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),proof=require('../reports/research-handoffs/20261223-lienchiang1989-town-map.json'),features=require('../assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json');
const reviewPath='reports/research-handoffs/20261224-pr294-scope-replay/review.json';
async function loadWith(variant){
 const original=global.fetch;
 try{
  global.fetch=async u=>{
   if(u===reviewPath&&variant==='missing')return {ok:false};
   const x=JSON.parse(await fs.readFile(path.resolve(__dirname,'..',String(u).split('?')[0]),'utf8'));
   if(u===reviewPath&&variant==='tampered')x.sourceControls.find(x=>x.id==='kinmenChronicle').sha256='0'.repeat(64);
   return {ok:true,json:async()=>x};
  };
  return await A.records('legislative',1989);
 }finally{global.fetch=original}
}
function joint(rows){return rows.filter(r=>r.ballot==='regional'&&r.county.includes('金門縣')&&r.county.includes('連江縣'))}
test('incumbent is verified only for the exact joint-district candidate, without changing separately certified initial winner or recommendation',async()=>{
 const rows=await loadWith('normal'),base=await loadWith('missing'),candidate=joint(rows).find(r=>r.number===2),old=joint(base).find(r=>r.number===2);
 assert.equal(candidate.name,'黃武仁');assert.equal(candidate.votes,10736);assert.equal(old.incumbent,null);assert.equal(candidate.incumbent,true);
 assert.equal(candidate.elected,true);assert.equal(candidate.reportedElected,true);assert.equal(candidate.bulletinRecommendation,old.bulletinRecommendation);
 assert.equal(joint(rows).filter(r=>r.incumbent===true).length,1);
 for(let i=0;i<rows.length;i++){const {incumbent,incumbentSource,sourceStatus,...rest}=rows[i];const {incumbent:bi,incumbentSource:bis,sourceStatus:bss,...before}=base[i];assert.deepEqual(rest,before);if(rows[i]!==candidate)assert.deepEqual(rows[i],base[i]);}
 const rejected=await loadWith('tampered');assert.deepEqual(rejected,base);
});
test('county-only original stats and local votes remain separate from joint district and 4-town rows',()=>{
 const base=A.stagedRecords(raw,'legislative',1989);const jointRows=joint(base).map(r=>({...r,county:n(r.county),name:n(r.name),party:n(r.party)})),q=E.lienchiang1989TownData(proof,jointRows,features,n),o=E.overview(q.rows);
 assert.deepEqual(q.countyReport.statistics,{registered_voters:2846,ballots_cast:2101,valid_votes:null,invalid_votes:null});assert.equal(q.countyReport.turnout,73.82);assert.equal(q.countyReport.candidateVoteSum,2065);
 assert.deepEqual(q.countyReport.candidates.map(c=>[c.name,c.votes]),[['陈永财',188],['黄武仁',1611],['杨成家',94],['翁明志',172]]);
 assert.deepEqual(q.countyReport.candidates.map(c=>c.elected),[null,null,null,null]);assert.deepEqual(q.rows.map(t=>t.votes),proof.towns.flatMap(t=>t.votes));
 assert.equal(o.statistics.registered_voters.value,null);assert.equal(o.statistics.ballots_cast.value,null);assert.equal(o.statistics.invalid_votes.value,null);
 assert.equal(o.statistics.valid_votes.value,2065);assert.deepEqual(jointRows.map(r=>r.votes),[2109,10736,6463,560]);
});
