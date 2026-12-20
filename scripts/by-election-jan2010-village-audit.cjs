'use strict';
const specs=[
  {
    "id": "by:legislative:2010-01-09:桃園县:2",
    "asset": "assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json",
    "evidence": "reports/research-handoffs/20261220-2010-taoyuan-d2-village-scope-gate.json",
    "held": 6,
    "units": 93,
    "stations": 177,
    "order": 3,
    "proof": "2010-01-01",
    "townCodes": {
      "大園鄉": "10003060",
      "觀音鄉": "10003120",
      "新屋鄉": "10003110",
      "楊梅鎮": "10003040"
    },
    "sourceFingerprint": "c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e"
  },
  {
    "id": "by:legislative:2010-01-09:台中县:3",
    "asset": "assets/historical-by-election-returns/2010-01-09-taichung-county-d3-village-results.json",
    "evidence": "reports/research-handoffs/20261220-2010-taichung-d3-accepted-candidate.json",
    "held": 0,
    "units": 64,
    "stations": 170,
    "order": 2,
    "proof": "0983100303",
    "townCodes": {
      "太平市": "10006190",
      "大里市": "10006200"
    },
    "sourceFingerprint": "c230aad44e40869ab6197dd7b298bd9bc345a68711d266f9dbe60e7d987dc625"
  }
];
const archive='reports/research-handoffs/20261207-2010-byelection-505-returns-acceptance.json';
const fields=['electorate','ballots','valid','invalid'], af=['registered','cast','valid','invalid'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),nn=x=>Number.isSafeInteger(x)&&x>=0;
function check(ok,why){if(!ok)throw Error('2010 January by-election verification: '+why)}
function verify(c,d,e,a,s){
 check(c?.id===s.id&&c.date==='2010-01-09'&&c.nature==='by-election'&&c.electorate==='regional'&&c.office==='legislative','fixed election');
 check(d?.contestId===c.id&&d.date===c.date&&d.schemaVersion===1&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.mapRenderable===false&&d.publicationStatus===(s.held?'official-form8-partial-village-results':'official-form8-village-results'),'historic map not certified');
 check(d.source?.sha256===s.sourceFingerprint&&/^https:\/\/web.cec.gov.tw\/api\/file\//.test(d.source?.url),'official original fingerprint');
 check(d.ballotOrder?.length===s.order&&eq(d.ballotOrder,c.candidates.map(x=>({number:x.number,name:x.name})))&&eq(d.ballotOrder,e.ballotOrder),'ballot order');
 check(a?.researchPR===314&&a.researchHead==='b36a3e6d47f6bb49211faf6bb27e397c24fd85aa'&&e.contestId===c.id&&e.mapRenderable===false&&e.units?.length===s.units&&d.units?.length===s.units,'fixed research and coverage');
 const archived=a.stations.filter(x=>x.contest_id===c.id),index=new Map(archived.map(x=>[x.station,x])),used=new Set(),codes=new Set(),villageKeys=new Set();
 check(archived.length===s.stations&&index.size===s.stations,'fixed distinct original rows');
 function replay(u){
  check(Object.hasOwn(s.townCodes,u.townNameAsPrinted)&&typeof u.villageNameAsPrinted==='string'&&/[里村]$/.test(u.villageNameAsPrinted)&&u.ballotVotes?.length===s.order&&u.ballotVotes.every(nn)&&Object.keys(u.turnout??{}).length===4&&fields.every(k=>nn(u.turnout[k])),'valid geographic and vote fields');
  check(u.originalRowReferences?.length>0,'nonempty original evidence');
  const src=u.originalRowReferences.map(r=>{const x=index.get(r.id);check(x&&x.town===u.townNameAsPrinted&&x.village===u.villageNameAsPrinted&&x.pdf_page===r.pdfPage&&!used.has(r.id),'exact source label, location and unique row');used.add(r.id);return x;});
  check(eq(u.ballotVotes,Array.from({length:s.order},(_,k)=>src.reduce((v,r)=>v+r['vote_'+(k+1)],0)))&&fields.every((k,i)=>u.turnout[k]===src.reduce((v,r)=>v+r[af[i]],0)),'numeric replay');
  check(u.ballotVotes.reduce((v,n)=>v+n,0)===u.turnout.valid&&u.turnout.valid+u.turnout.invalid===u.turnout.ballots&&u.turnout.ballots<=u.turnout.electorate,'rows reconcile');
 }
 const byKey=new Map(e.units.map(x=>[x.townNameAsPrinted+'|'+x.villageNameAsPrinted,x]));
 for(const u of d.units){
  const k=u.townNameAsPrinted+'|'+u.villageNameAsPrinted,r=byKey.get(k);
  check(r&&!villageKeys.has(k)&&/^\d{11}$/.test(u.villageOfficialCode)&&u.villageOfficialCode.slice(0,8)===s.townCodes[u.townNameAsPrinted]&&u.villageOfficialCode===r.historicalVillageCode&&!codes.has(u.villageOfficialCode)&&eq(r.originalRowReferences,u.originalRowReferences),'single historical code and evidence');
  codes.add(u.villageOfficialCode);villageKeys.add(k);replay(u);
 }
 const held=e.held??[];
 check(held.length===s.held,'do not silently drop held source rows');
 if(s.held){
  const p=e.municipalSplit?.parentsToChildren;
  check(e.municipalSplit?.effective===s.proof&&eq(Object.keys(p??{}).sort(),held.map(u=>u.villageNameAsPrinted).sort())&&held.every(u=>u.townNameAsPrinted==='楊梅鎮'&&!villageKeys.has(u.townNameAsPrinted+'|'+u.villageNameAsPrinted)),'six pre-split parent units retained separately');
  check(e.glyphAuthority?.sha256==='8d6462b2349bd50e8e69125b6dc697010e5f9c4e9208fd27bdd52ee660cedcc1','historical code glyph corroboration');
  for(const u of held)replay(u);
 }else{
  const l=c.legal_scope_evidence;
  check(l?.originalNoticeNumber===s.proof&&eq(l.whole,['太平市'])&&l.partialCity==='大里市'&&eq(l.partialVillages.slice().sort(),d.units.filter(z=>z.townNameAsPrinted==='大里市').map(z=>z.villageNameAsPrinted).sort())&&d.units.filter(z=>z.townNameAsPrinted==='太平市').length===39,'legal scope for 39 plus 25 villages');
 }
 check(used.size===s.stations,'every original row counted exactly once');
 const totals=[...d.units,...held];
 const match=(rows,p)=>p&&fields.every(k=>rows.reduce((v,x)=>v+x.turnout[k],0)===p.turnout[k])&&p.candidates.every((x,i)=>rows.reduce((v,r)=>v+r.ballotVotes[i],0)===x.votes);
 check(match(totals,c)&&c.town_results?.length===Object.keys(s.townCodes).length&&c.town_results.every(t=>Object.hasOwn(s.townCodes,t.name)&&match(totals.filter(x=>x.townNameAsPrinted===t.name),t)),'district and all towns reconciled with held rows');
 return {file:s.asset,units:s.units,voteCells:s.units*s.order,statisticsFields:s.units*4,fields:s.held?[]:['original_returns','statistics'],partialCoverage:!!s.held,grain:'official_form8_historical_village',mapRenderable:false};
}
function apply(read,by,special,s){
 for(const x of s?[s]:specs){
  const c=by.contests.find(q=>q.id===x.id),row=special.find(r=>r.id==='village:'+x.id);
  check(row?.status,'stable task key');
  row.verifiedVillageReturns=verify(c,read(x.asset),read(x.evidence),read(archive),x);
  row.state='partial';
  if(!x.held){
   row.status.votes=row.status.statistics=row.status.roster='recorded';
   row.verifiedElectionRoster={file:x.evidence,administrativeUnits:x.units,fields:['election_date_roster'],scope:'two_dated_official_codebooks',mapRenderable:false};
   row.verifiedActualScope={file:x.evidence,administrativeUnits:x.units,fields:['actual_scope'],scope:'election_day_legal_coverage',mapRenderable:false};
  }
 }
}
module.exports={specs,archive,verify,apply};
