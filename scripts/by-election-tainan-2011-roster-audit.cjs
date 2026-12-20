'use strict';
const file="reports/research-handoffs/20261220-tainan-2011-crosswalk/crosswalk.json",returns="assets/historical-by-election-returns/2011-tainan-d4-village-results.json",id='by:legislative:2011-03-05:台南市:4';
const expected={安平區:['67000360','10021070',15],南區:['67000330','10021020',39],東區:['67000320','10021010',45]};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function verify(d,p){
 if(d?.date!=='2011-03-05'||d.contestId!==id||d.mapRenderable!==false||d.units?.length!==99||
  p?.contest!==id||p.exact!==99||p.total!==99||p.geometryCertified!==false||p.mapRenderable!==false||
  p.held?.length!==0||p.unused?.length!==0||p.returnsGitBlob!=='19d69ec340c1486b9c667ee389dbdd0b76c36409'||
  p.source?.sha256!=='6f4b360697b8718dddf188cbb8fe582a23b39471c8c2c9f841e9cd01462a76ac'||
  p.source?.url!=='https://www.ris.gov.tw/documents/data/8/4/8eb1a621-aeaa-43e2-bdcc-d9b902f5fa34.pdf'||!eq(p.source.pages,[14,15,16,19])||p.rows?.length!==99)throw Error('2011 Tainan: invalid dated roster inputs');
 const rows=new Map(d.units.map(x=>[x.townNameAsPrinted+'|'+x.villageNameAsPrinted,x.sourceKey])), codes=new Set(), oldCodes=new Set(), counts={};
 for(const [code,town,name,old,page,key] of p.rows){
  const e=expected[town],id=town+'|'+name;
  if(!e||typeof name!=='string'||!/^\d{11}$/.test(code)||!/^\d{11}$/.test(old)||!code.startsWith(e[0])||!old.startsWith(e[1])||
    codes.has(code)||oldCodes.has(old)||!p.source.pages.includes(page)||!rows.has(id)||!eq(rows.get(id),key))throw Error('2011 Tainan: invalid roster entry '+id);
  rows.delete(id);codes.add(code);oldCodes.add(old);counts[town]=(counts[town]||0)+1;
 }
 if(rows.size||codes.size!==99||!Object.entries(expected).every(([t,e])=>counts[t]===e[2]))throw Error('2011 Tainan: incomplete scope');
 return {file,fields:['election_date_roster'],administrativeUnits:99,scope:'matched_post_merger_official_codes',mapRenderable:false};
}
function apply(read,special){
 const r=special.find(x=>x.id==='village:'+id);
 if(r?.verifiedVillageReturns?.units!==99||r?.verifiedActualScope?.administrativeUnits!==99)throw Error('2011 Tainan: require scope and returns accepted first');
 r.verifiedElectionRoster=verify(read(returns),read(file));
}
module.exports={file,returns,id,verify,apply};