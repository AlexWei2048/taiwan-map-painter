'use strict';
// 1998 Kinmen: verify the effective candidate set, vote counts, and all 16
// winners against the original tally and published county chronicle.
// Never mutate the site or derive winners from a candidate registration mark.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const n=v=>norm(String(v??'').normalize('NFKC')).replaceAll('臺','台').trim();
const proof=read('sources/history-1998-kinmen-winner-reconciliation-20261202.json');
function verify(ds,cs){
 const expected=new Map(proof.records.map(r=>[r[0],r]));
 const tally=proof.rawTallyRows.map(r=>r.split(',').map(x=>x.trim()));
 const winners=tally.filter(r=>['*','!'].includes(r[9])).map(r=>Number(r[6])).sort((a,b)=>a-b);
 const names=cs.filter(c=>c.elected_official===true).map(c=>n(c.candidate_name_official||c.candidate_name)).sort();
 const certified=proof.gazette.normalizedWinnerNames.map(n).sort();
 const actual=cs.filter(c=>c.elected_official===true).map(c=>Number(c.ballot_number)).sort((a,b)=>a-b);
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const valid=ds.length===1&&ds[0].contest_id===proof.contestId&&ds[0].seats===16&&ds[0].valid_votes===26310&&cs.length===44&&expected.size===44&&new Set(cs.map(c=>Number(c.ballot_number))).size===44&&cs.every(c=>{const r=expected.get(Number(c.ballot_number));return r&&n(c.candidate_name_official||c.candidate_name)===n(r[1])&&c.votes===r[2]&&typeof c.elected_official==='boolean'})&&cs.reduce((s,c)=>s+c.votes,0)===26310&&winners.length===16&&equal(winners,actual)&&equal(names,certified);
 return {valid,winners:actual,countyChronicleNames:certified,records:cs.length};
}
if(require.main===module){const s=read('assets/history-local-1998.json');const r=verify(s.contests.filter(d=>d.contest_id===proof.contestId),s.candidacies.filter(c=>c.contest_id===proof.contestId));console.log('KINMEN_1998_RECONCILIATION '+JSON.stringify({...r,applied:false,reason:'No election data mutation; original tally retained'}));}
module.exports={verify};
