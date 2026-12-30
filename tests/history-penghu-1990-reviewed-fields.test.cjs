'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),C=require('../history-coverage.js'),A=require('../history-early-local-archive.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(p.split('?')[0],'utf8'))});
test('1990 Penghu 24 reviewed fields and 10 council incumbencies survive public archive and audit without false completeness',async()=>{for(const office of ['council','township']){const out=await C.loadEarlyLocalCoverage(office,1990,norm,fetcher),p=out.counties.find(x=>x.county==='澎湖县'),rs=A.records(out,norm).filter(x=>x.county==='澎湖县');a.equal(rs.filter(x=>!x.listedParty&&x.party==='中国国民党').length,office==='council'?8:2);a.equal(rs.filter(x=>typeof x.incumbent==='boolean').length,office==='council'?29:10);a.ok(p.earlyAuditGaps.some(g=>g.field==='party'));a.equal(p.earlyAuditGaps.some(g=>g.field==='incumbent_at_election'),office==='township');if(office==='township'){a.equal(p.penghu1990Period.countyRegisteredVoters,61577);a.ok(rs.filter(x=>x.statistics).every(x=>x.statistics.ballots_cast===null&&x.statistics.valid_votes===null&&x.statistics.invalid_votes===null));a.ok(p.earlyAuditGaps.some(g=>g.field==='town_turnout'));}}});

const loadCouncil=async (mutate=()=>{})=>C.loadEarlyLocalCoverage('council',1990,norm,async path=>{
 const data=await (await fetcher(path)).json();
 if(path.endsWith('1990-penghu-period-election-tables/candidate-return-tables.json'))mutate(data);
 return {ok:true,json:async()=>data};
});
test('1990 Penghu checks sitting members across redistricting, including both defeated incumbents',async()=>{
 const out=await loadCouncil(),e=out.counties.find(x=>x.county==='澎湖县');
 const {districts,councilTenure:t}=e.penghu1990Period;
 const rows=districts.flatMap(d=>d.candidates),yes=rows.filter(x=>x.incumbent_at_election===true);
 a.deepEqual(yes.map(x=>x.candidate_name),['藍俊昇','黃建築','洪榮郎','許南豐','張再扶','許麗音','陳評論','劉陳昭玲','歐中慨','張啓明']);
 a.deepEqual(yes.filter(x=>!x.period_result_elected_mark).map(x=>x.candidate_name),['陳評論','張啓明']);
 a.equal(yes.at(-1).incumbent_at_election_evidence.member,'張啟明');
 a.equal(rows.filter(x=>x.incumbent_at_election===false).length,19);
 a.equal(rows.filter(x=>x.party_name!==null).length,8);
 a.equal(rows.reduce((s,x)=>s+x.votes,0),42785);
 a.equal(t.date,'1990-01-20');
 a.equal(t.previous.end,'1990-02-28');
 a.equal(t.next.start,'1990-03-01');
 for(const v of [out.all,e]){
  a.deepEqual(v.metrics.filter(x=>x.label==='澎湖投票日现任身份').map(x=>[x.complete,x.total]),[[29,29]]);
  a.ok(!v.coverageNotes.some(s=>s.includes('其余21名及现任仍待查')));
 }
 const archive=A.records(out,norm).filter(x=>x.county==='澎湖县');
 a.equal(archive.filter(x=>x.incumbent===true&&x.incumbentSource===t.previous.url).length,10);
 a.equal(archive.filter(x=>x.incumbent===false&&x.incumbentSource===t.previous.url).length,19);
 a.equal(e.earlyAuditGaps.some(g=>g.field==='incumbent_at_election'),false);
 a.deepEqual(t.roll.flat().sort(),[...t.previous.members].sort());
 a.deepEqual(t.continued,['藍俊昇','黃建築','洪榮郎','許南豐','張再扶','許麗音','劉陳昭玲','歐中慨']);
 a.equal(t.study.reported,7);
 a.equal(rows.filter(c=>!c.incumbent_at_election&&c.period_result_elected_mark).length,11);
 a.ok(t.departures.every(([n])=>!rows.some(r=>r.candidate_name===n)));
 a.equal(e.status,'partial_verified');
});
test('1990 Penghu rejects changed name, district, ballot, vote split and Qimei evidence',async()=>{
 const get=p=>p.districts_and_towns[0].candidates;
 for(const change of [
  p=>get(p)[1].candidate_name='謝明章',
  p=>p.sources['90-18'].sha256='0'.repeat(64),
  p=>get(p)[13].candidate_name='陳評倫',
  p=>get(p)[13].district_number=2,
  p=>get(p)[13].ballot_number=15,
  p=>{const cs=get(p);for(const i of [13,14]){
    cs[i].votes+=i===13?1:-1;cs[i].vote_share_from_summed_candidate_votes=100*cs[i].votes/24868;
    p.districts_and_towns[0].parallel_printed_total_by_ballot_number[i]=cs[i].votes;
  }},
  p=>p.sources['91-10'].sha256='0'.repeat(64)
 ])await a.rejects(loadCouncil(change),/1990澎湖/);
});
