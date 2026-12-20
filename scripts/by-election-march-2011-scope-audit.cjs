'use strict';
const file="reports/research-handoffs/20261220-2011-march-legal-scope/manifest.json";
const specs=[{"id":"by:legislative:2011-03-05:台南市:4","seats":1,"returns":["assets/historical-by-election-returns/2011-tainan-d4-village-results.json","19d69ec340c1486b9c667ee389dbdd0b76c36409"],"districtEvidence":"https://web.cec.gov.tw/api/file/24b36265-8957-4a0e-a342-ad482c2b523d.pdf#page=1","confirmedWholeTowns":["安平區","南區","東區"],"returnsSubtotals":{"安平區":{"units":15,"turnout":{"electorate":46186,"ballots":10776,"valid":10732,"invalid":44},"votes":[87,6949,3696]},"南區":{"units":39,"turnout":{"electorate":102221,"ballots":30433,"valid":30278,"invalid":155},"votes":[197,19173,10908]},"東區":{"units":45,"turnout":{"electorate":143181,"ballots":39175,"valid":38999,"invalid":176},"votes":[219,22880,15900]}}},{"id":"by:legislative:2011-03-05:高雄市:4","seats":1,"returns":["assets/historical-by-election-returns/2011-kaohsiung-d4-village-results.json","304c47e7a0364a41362298998e80fac584fb6989"],"districtEvidence":"https://web.cec.gov.tw/api/file/02376b52-e8ed-456b-bb18-6aac4f68ac5b.pdf#page=1","confirmedWholeTowns":["仁武區","鳥松區","大寮區","林園區"],"returnsSubtotals":{"仁武區":{"units":16,"turnout":{"electorate":55694,"ballots":17364,"valid":17270,"invalid":94},"votes":[4186,13084]},"鳥松區":{"units":7,"turnout":{"electorate":34556,"ballots":11402,"valid":11327,"invalid":75},"votes":[3288,8039]},"大寮區":{"units":25,"turnout":{"electorate":85034,"ballots":30251,"valid":30048,"invalid":203},"votes":[9608,20440]},"林園區":{"units":24,"turnout":{"electorate":53521,"ballots":18713,"valid":18597,"invalid":116},"votes":[6327,12270]}}}];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function verify(spec,c,d,p){
 const fail=x=>{throw Error('2011 March by-election scope '+spec.id+': '+x)};
 if (!(c?.id===spec.id&&c.date==='2011-03-05'&&c.seats===1&&c.nature==='by-election'&&c.office==='legislative'&&c.electorate==='regional'))fail('formal contest');
 if (!(p?.date===c.date&&p.mapRenderable===false&&p.geometryCertified===false&&equal(p.fields,['actual_scope'])&&p.scopeSource?.sha256==='f81e502b20e1eed97e1f66a7fbbc0b04b80e67eb7c1ae876e3c0fde0a72c3f32'&&p.scopeSource?.url==='https://web.cec.gov.tw/api/file/40ef86f0-2ee0-4c53-ac7d-75642705b533.pdf'&&p.scopeSource?.page===1&&p.scopeSource?.notice==='中選務字第1003150007號'&&p.scopeSource?.issued==='2011-01-05'&&equal(p.contests,specs)))fail('official notice and fixed evidence');
 if(!(d?.contestId===c.id&&d.date===c.date&&d.mapRenderable===false&&Array.isArray(d.units)&&d.ballotOrder?.length===c.candidates.length&&d.ballotOrder.every((o,i)=>o.number===c.candidates[i].number&&o.name===c.candidates[i].name)))fail('formal returns');
 const stats=['electorate','ballots','valid','invalid'],got=Object.fromEntries(spec.confirmedWholeTowns.map(t=>[t,{units:0,turnout:Object.fromEntries(stats.map(k=>[k,0])),votes:c.candidates.map(()=>0)}]));
 const keys=new Set();
 for(const row of d.units){
  const t=row.townNameAsPrinted,k=t+'|'+row.villageNameAsPrinted;
  if(!Object.hasOwn(got,t)||keys.has(k)||typeof row.villageNameAsPrinted!=='string'||row.ballotVotes?.length!==c.candidates.length||!row.ballotVotes.every(n=>Number.isInteger(n)&&n>=0)||!stats.every(n=>Number.isInteger(row.turnout?.[n])&&row.turnout[n]>=0)||row.ballotVotes.reduce((s,v)=>s+v,0)!==row.turnout.valid||row.turnout.valid+row.turnout.invalid!==row.turnout.ballots||row.turnout.electorate<row.turnout.ballots)fail('unique and reconciled village result');
  keys.add(k);got[t].units++;stats.forEach(k=>{got[t].turnout[k]+=row.turnout[k]});row.ballotVotes.forEach((v,i)=>{got[t].votes[i]+=v});
 }
 if(!equal(got,spec.returnsSubtotals)||!stats.every(k=>Object.values(got).reduce((s,t)=>s+t.turnout[k],0)===c.turnout[k])||!c.candidates.every((v,i)=>Object.values(got).reduce((s,t)=>s+t.votes[i],0)===v.votes))fail('notice coverage and formal totals');
 return {file,fields:['actual_scope'],administrativeUnits:keys.size,scope:'dated_cec_whole_town_legal_coverage',mapRenderable:false};
}
function apply(read,by,special){
 const p=read(file);
 for(const spec of specs){
  const c=by.contests.find(x=>x.id===spec.id),r=special.find(x=>x.id==='village:'+spec.id);
  if(!r?.verifiedVillageReturns)throw Error('Already accepted village returns required: '+spec.id);
  r.verifiedActualScope=verify(spec,c,read(spec.returns[0]),p);
 }
}
module.exports={file,specs,verify,apply};
