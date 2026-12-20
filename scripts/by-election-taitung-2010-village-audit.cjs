'use strict';
const id="by:legislative:2010-01-09:台东县:all",file="assets/historical-by-election-returns/2010-01-09-taitung-village-results.json",evidence="reports/research-handoffs/20261220-2010-taitung-d3-form8/partial-candidate-glyph-corroborated.json",archive="reports/research-handoffs/20261207-legislative-by-election-20100109-acceptance.json";
const heldIds=[69,70,71,72,122,125,143,144,159,164,165,166,167,168];
const combined=[[69,['和平里','忠仁里']],[71,['忠仁里','忠智里']],[122,['慶豐村','大坡村']],[125,['錦園村','萬安村']],[144,['三間村','樟原村']],[159,['大鳥村','大竹村']]];
const glyphs=[{"town":"關山鎮","name":"里壠里","code":"10014030005","bytes":"a8bd83e3a8bd","lines":[5757,5759],"ids":[78,79]},{"town":"綠島鄉","name":"公舘村","code":"10014110001","bytes":"a4bd8146a7f8","lines":[5817,5819],"ids":[162,163]}];
const fields=['electorate','ballots','valid','invalid'], af=['registered','cast','valid','invalid'];
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),num=x=>Number.isSafeInteger(x)&&x>=0;
function check(ok,why){if(!ok)throw Error('2010 Taitung Form 8 check: '+why);}
function verify(c,d,e,r){
 check(c?.id===id&&c.date==='2010-01-09'&&c.nature==='by-election'&&c.electorate==='regional'&&c.office==='legislative'&&c.town_results?.length===16,'fixed election and formal geography');
 check(d?.schemaVersion===1&&d.contestId===id&&d.date===c.date&&d.nature===c.nature&&d.office===c.office&&d.ballot===c.electorate&&d.mapRenderable===false&&d.publicationStatus==='official-form8-partial-village-results','partial village data: not geometry');
 check(eq(d.source,{"url":"https://web.cec.gov.tw/api/file/8270c140-dd66-44df-a019-94a2ac25b1bc.pdf","sha256":"e76a6670cbc4b8cc57b6a3f0c1888db4158592ecc6c2fc7c689e09c177f86711","physicalPages":9})&&eq(d.ballotOrder,c.candidates.map(q=>({number:q.number,name:q.name})))&&d.ballotOrder.length===3,'official original and ballot order');
 check(e?.mapRenderable===false&&e.units?.length===110&&d.units?.length===110&&eq(e.heldStations?.map(q=>q.station).sort((a,b)=>a-b),heldIds)&&eq(e.combined?.map(q=>[q.station,q.combined]),combined),'partial scope and explicit holds');
 check(e.glyphCorroboration?.sha256==='78a53459ac359e2e1c79e29ea32751b5fd46e8241fa068dcd7f6fd41108e9242'&&eq(e.glyphCorroboration?.evidence,glyphs),'two decoded name proofs');
 check(r?.researchPR===313&&r.researchHead==='7cc4f55920b451400b265d1c36c3478274c6cef5'&&r.precincts?.length===168,'prior merged receipt #315');
 const index=new Map(r.precincts.map(x=>[x.precinct_number,x])),names=new Map(c.town_results.map(x=>[x.name,'10014'+x.code])),src=new Map(e.units.map(x=>[x.townNameAsPrinted+'|'+x.villageNameAsPrinted,x]));
 const ids=new Set(),codes=new Set(),keys=new Set();
 const total=(rs,k)=>rs.reduce((v,q)=>v+q[k],0);
 for(const u of d.units){
  const key=u.townNameAsPrinted+'|'+u.villageNameAsPrinted,k=src.get(key);
  check(k&&names.has(u.townNameAsPrinted)&&/^[0-9]{11}$/.test(u.villageOfficialCode)&&u.villageOfficialCode.slice(0,8)===names.get(u.townNameAsPrinted)&&k.historicalVillageCode===u.villageOfficialCode&&!codes.has(u.villageOfficialCode)&&!keys.has(key)&&eq(k.originalRowReferences,u.originalRowReferences),'unique contemporaneous code and roster');
  codes.add(u.villageOfficialCode);keys.add(key);
  check(/[村里]$/.test(u.villageNameAsPrinted)&&u.ballotVotes?.length===3&&u.ballotVotes.every(num)&&Object.keys(u.turnout??{}).length===4&&fields.every(x=>num(u.turnout[x])),'separate numeric controls');
  check(u.originalRowReferences?.length>0,'source row required');
  const rs=u.originalRowReferences.map(z=>{const a=index.get(z.id);check(a&&a.town===u.townNameAsPrinted&&a.book_pdf_page===z.pdfPage+128&&!ids.has(z.id)&&!heldIds.includes(z.id),'receipt row, page, uniqueness, no joint reporting');ids.add(z.id);return a;});
  check(eq(u.ballotVotes,[1,2,3].map(i=>total(rs,'vote_'+i)))&&fields.every((f,i)=>u.turnout[f]===total(rs,af[i])),'each vote from original rows');
  check(u.ballotVotes.reduce((s,n)=>s+n,0)===u.turnout.valid&&u.turnout.valid+u.turnout.invalid===u.turnout.ballots&&u.turnout.ballots<=u.turnout.electorate,'village sums');
 }
 for(const g of glyphs){const u=d.units.find(x=>x.villageOfficialCode===g.code);check(u?.villageNameAsPrinted===g.name&&u.townNameAsPrinted===g.town&&eq(u.originalRowReferences.map(x=>x.id),g.ids),'printed historic name and location');}
 for(const u of e.heldStations){const a=index.get(u.station);check(a&&!ids.has(u.station)&&a.town===u.town&&a.book_pdf_page===u.page+128&&eq(u.votes,[a.vote_1,a.vote_2,a.vote_3])&&eq(u.stats,af.map(x=>a[x])),'verify held data separately');ids.add(u.station);}
 check(index.size===168&&ids.size===168,'every row accounted for');
 const matches=(rows,p)=>p.candidates.every((x,i)=>x.votes===total(rows,'vote_'+(i+1)))&&fields.every((f,i)=>p.turnout[f]===total(rows,af[i]));
 check(matches(r.precincts,c)&&c.town_results.every(t=>matches(r.precincts.filter(x=>x.town===t.name),t)),'all upper totals stay unchanged');
 return {file,units:110,voteCells:330,statisticsFields:440,fields:[],partialCoverage:true,grain:'official_form8_historical_village',mapRenderable:false};
}
function apply(read,by,special){
 const c=by.contests.find(x=>x.id===id),row=special.find(x=>x.id==='village:'+id);
 check(row?.status,'existing stable task key');row.state='partial';row.verifiedVillageReturns=verify(c,read(file),read(evidence),read(archive));
}
module.exports={id,file,evidence,archive,verify,apply};
