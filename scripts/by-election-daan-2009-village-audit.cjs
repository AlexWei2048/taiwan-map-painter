'use strict';
const id="by:legislative:2009-03-28:台北市:6",file="assets/historical-by-election-returns/2009-03-28-taipei-d6-village-results.json",manifest="reports/research-handoffs/20261220-2009-taipei-d6-form9/manifest.json",candidate="reports/research-handoffs/20261220-2009-taipei-d6-form9/candidate.json",villageArchive="sources/history-expansion/research/2009-daan-precincts-2009-2011-sex-turnout/daan-villages.json",precinctArchive="sources/history-expansion/research/2009-daan-precincts-2009-2011-sex-turnout/daan-stations.json";
const names=['electorate','ballots','valid','invalid'],eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function check(a,x){if(!a)throw Error('2009 Daan Form 9: '+x);}
function verify(c,d,m,x,v,p){
 check(c?.id===id&&c.date==='2009-03-28'&&c.office==='legislative'&&c.nature==='by-election'&&c.electorate==='regional','fixed contest');
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===c.date&&d.office===c.office&&d.nature===c.nature&&d.ballot===c.electorate&&d.mapRenderable===false&&d.scope==='direct-official-form9-villages-independent-form8-replay'&&d.publicationStatus==='official-form8-village-results','source scope not a historic polygon');
 check(eq(d.source,{"url":"https://web.cec.gov.tw/api/file/489b612c-abf6-4935-a1be-5cf987007d70.pdf","sha256":"70d4c1c44b7c0fe4b70ac46b77fd9e4186ef77ee52758044d56966a720e80bd9"})&&m?.contestId===id&&m.geometryCertified===false&&m.sources?.form9?.sha256===d.source.sha256&&m.sources?.form8?.sha256==='91b4ecfaefe760ac2767c8fc3ac2a744bc0c6dc8a98c164c0d3089afd180cff5'&&m.sources?.bulletin?.sha256==='5cb36c247c1ca59f4ad9d6d1f3ea0705ca6c064d67c885950a02345d48509e5f','fixed Form 9, Form 8 and election bulletin');
 check(eq(m.sources.codebooks.map(r=>[r[0],r[2]]),[['2008-12','eb1cb6e031d8666b64fd2e7d68542e47ffe9d8ca8afd120c20b679f6683c515c'],['2009-06','4b6e4d8dba87ee315f2211583a93341b5b9566b1eea367832da1db0fd7abf7c2']]),'two bracketed official roster files');
 check(x.contestId===id&&x.mapRenderable===false&&d.units?.length===53&&x.units.length===53&&v.length===53&&p.length===163&&eq(d.ballotOrder,c.candidates.map(y=>({number:y.number,name:y.name})))&&d.ballotOrder.length===7,'fixed arrays');
 const orig=new Map(v.map(y=>[y[0],y])), stations=new Map(p.map(y=>[Number(y[0]),y])), codebook=new Map(x.units.map(y=>[y.villageNameAsPrinted,y])), seen=new Set(),codes=new Set(),rows=new Set();
 for(const u of d.units){
  const label=u.villageNameAsPrinted,a=orig.get(label),k=codebook.get(label);
  check(a&&k&&label!=='龍飛里'&&!rows.has(label)&&u.townNameAsPrinted==='大安區'&&k.historicalVillageCode===u.historicalVillageCode&&/^63000030\d{3}$/.test(u.historicalVillageCode)&&!codes.has(u.historicalVillageCode)&&eq(u.risLines,k.risLines)&&u.risLines.length===2&&u.risLines.every(i=>Number.isSafeInteger(i)&&i>0),'bounded, unique legal codes');
  rows.add(label);codes.add(u.historicalVillageCode);
  check(u.originalVillagePage===k.originalVillagePage&&[1,2,3].includes(u.originalVillagePage)&&eq(u.originalRowReferences,k.originalRowReferences)&&eq(u.originalRowReferences.map(q=>q.id),a[1].map(Number)),'whole Form 9 rows and all original station references');
  const raw=u.originalRowReferences.map(q=>{const p=stations.get(q.id);check(p&&p[1]===label&&p[17]===q.pdfPage&&!seen.has(q.id),'fixed precinct refs');seen.add(q.id);return p;});
  const sum=i=>raw.reduce((s,y)=>s+y[i],0);
  check(eq(u.ballotVotes,a.slice(2,9))&&u.ballotVotes.every((n,i)=>n===sum(i+2)),'each candidate tally');
  check(Object.keys(u.turnout??{}).length===4&&names.every((f,i)=>u.turnout[f]===a[[15,11,9,10][i]]&&u.turnout[f]===sum([15,11,9,10][i])),'all four statistics');
  check(u.ballotVotes.reduce((n,v)=>n+v,0)===u.turnout.valid&&u.turnout.invalid+u.turnout.valid===u.turnout.ballots&&u.turnout.ballots<=u.turnout.electorate,'village equations');
 }
 check(seen.size===163&&stations.size===163&&rows.size===53&&c.candidates.every((x,i)=>x.votes===d.units.reduce((n,u)=>n+u.ballotVotes[i],0))&&names.every(k=>c.turnout[k]===d.units.reduce((s,u)=>s+u.turnout[k],0)),'district totals unchanged');
 return {file,units:53,voteCells:371,statisticsFields:212,fields:['original_returns','statistics'],grain:'cec_direct_village_form9',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(z=>z.id===id),r=special.find(z=>z.id==='village:'+id);
 check(r?.status,'existing stable task');
 r.verifiedVillageReturns=verify(c,read(file),read(manifest),read(candidate),read(villageArchive),read(precinctArchive));
 r.state='partial';r.status.roster=r.status.votes=r.status.statistics='recorded';
 r.verifiedElectionRoster={file:manifest,fields:['election_date_roster'],administrativeUnits:53,scope:'two_dated_official_codebooks',mapRenderable:false};
 r.verifiedActualScope={file:manifest,fields:['actual_scope'],administrativeUnits:53,scope:'official_whole_daan_and_form9_coverage',mapRenderable:false};
}
module.exports={id,file,manifest,candidate,villageArchive,precinctArchive,verify,apply};
