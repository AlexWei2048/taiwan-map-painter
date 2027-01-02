'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'],root=path.resolve(__dirname,'..'),pdir='reports/research-handoffs/';
const Xi=pdir+'20270102-changhua-xiabu-two-ballots/proof.json',E=pdir+'20270102-changhua-871-eight-original-scopes/proof.json',W=pdir+'20270102-changhua-783-six-whole-original-scopes/proof.json',D=pdir+'20270102-changhua-xiabu-two-ballots/official-directory.json',N=pdir+'20261224-changhua-combined-notice/notice-scope-all.json';
const arch=b=>'assets/village-precincts/2026-council-reporting-10007-'+b+'-783-glyph-expanded.json',control=b=>'assets/village-precincts/2026-council-'+b+'.json',file=b=>'assets/village-elections/2026-council-'+b+'/10007.json';
const sourceKeys={plains:['61c0cb298897b1e5b0d06b2b','590f8888769a48cae22dcaf9'],mountain:['d009663b41348dbd421a4f9e','945fcca65372d1f97bc1386e','0797c6a7aa3f6021d01bde01','1a6fc38287d57b7a91ca2b2d','e1ee86092fd7326649167b79']};
const pin={
 [Xi]:'7f616aadf4d4a4b3d5d97bffb7411685ae414f46',[E]:'ca1a28d3a162e4b181c304993e1abc6e5767d2fe',[W]:'0ffdc3db645815d0a2c2f4bbd778d326591938fc',[D]:'7d9ae5140c025791cd74d2c7900c71c269373d55',[N]:'58aef6a835d699d55121239c7f22d0a5e021552c',
 [arch('plains')]:'32792f6bdf80f3bca58bf57532f29cac3ce19299',[arch('mountain')]:'e2872965afcb3660e3660eb2721614f69983f990',
 [control('plains')]:'f7af696e4f17acad8227fcef6578ca215ecb9f8f',[control('mountain')]:'dbe70d913b94d3e96cc98af3c53a2599b007a71d'
};
const xls='sources/history-expansion/research/2026-changhua-council-original/official-precinct-workbook-10007.xls.gz',cdc='sources/history-expansion/research/2026-ris-cec-two-pua-village-code/cdc-village-code.json.gz',geo='assets/village-history/2026-11-26-council-canonical/10007.json',nlscdir='sources/history-expansion/research/2026-changhua-ris-cec-official-village-code-1773/';
Object.assign(pin,{[xls]:'34720170c6d89b11db68e086baf33c16acfc4653',[cdc]:'5ca910c8a475e01789b261df01d2387a53847114',[geo]:'6ec3a9b4358757e3f24203b260f7c9de1c4b5b23',[nlscdir+'nlsc-N01.xml']:'1b606d52734f6ff10fbfae761ce1418155dee1c7',[nlscdir+'nlsc-N16.xml']:'381baa0827d35dd0a7f86e4b3604e513cf0711dc'});
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),git=x=>crypto.createHash('sha1').update('blob '+x.length+'\0').update(x).digest('hex'),sort=x=>[...x].sort(),same=(a,b)=>A.deepEqual(sort(a),sort(b)),sum=(x,f)=>x.reduce((n,v)=>n+f(v),0),pairs=x=>Object.fromEntries(x.map(v=>[v[0],v.length===4?v[2]:v[1]])),raw=(p,h=pin[p])=>{const b=fs.readFileSync(path.join(root,p));A.equal(git(b),h,p);return b},j=p=>JSON.parse(raw(p));
let sourceMemo;
function originals(){
 // Source bytes pinned independently of any injected typed reader/cache. No write or scope replacement.
 if(sourceMemo)return sourceMemo;
 const xi=j(Xi),e=j(E),w=j(W),o=xi.originalRecords;A.equal(sha(zlib.gunzipSync(raw(xls))),o.memberSha256);
 for(const p of [o.signedODS,o.signedPDF,o.tvOriginal,o.cecDirectory])A.equal(sha(raw(p.path,p.blob)),p.sha256,p.path);
 const tv=JSON.parse(zlib.gunzipSync(raw(o.tvOriginal.path,o.tvOriginal.blob))),scope=j(N),directory=j(D).depts,cdcRows=JSON.parse(zlib.gunzipSync(raw(cdc))).concept;
 const features=j(geo),ris=new Map();
 for(const a of o.ris.archives){const b=raw(a.file,a.git);A.equal(sha(b),a.sha256);const body=zlib.gunzipSync(b).toString();if(a.file.endsWith('/11509.gz'))for(const line of body.trimEnd().split('\n')){const [code,tail,name]=line.split(',');if(ris.has('11509:'+code))throw Error('RIS duplicate code');ris.set('11509:'+code,{tail,name});}else for(const v of JSON.parse(body).responseData){const key=v.statistic_yyymm+':'+v.district_code;A.ok(!ris.has(key));ris.set(key,{name:v.village,parent:v.site_id});}}
 const xmlByTown=new Map([['彰化市',raw(nlscdir+'nlsc-N01.xml').toString()],['埔鹽鄉',raw(nlscdir+'nlsc-N16.xml').toString()]]);
 return sourceMemo={xi,e,w,o,tv,scope,directory,cdcRows,features,ris,xmlByTown};
}
function noChange(s){return {base:s,rows:[],archiveRows:0,freshRows:0,checks:0,links:[],independentIds:[]}}
function check(read,s,main){
 const marked=['changhua2026XiabuSingleReference','changhua2026EightOriginalReference','changhua2026SixWholeOriginalReference'].map(k=>Object.hasOwn(s,k));
 if(!marked.some(Boolean)){A.ok(!s.units.some(u=>['20270102-changhua-xiabu-two-ballots','20270102-changhua-871-eight-original-scopes','20270102-changhua-783-six-whole-original-scopes'].includes(u.sourceId)));return noChange(s);}
 A.ok(marked.every(Boolean),'All three fixed cumulative scopes required');const C=require('../history-village-core.js'),b=s.ballot,cid='council:10007:'+(b==='plains'?'09':'10');
 A.ok(['plains','mountain'].includes(b));const beforeThird=C.changhua2026SixWholePrior(s),beforeSecond=C.changhua2026EightPrior(beforeThird),base=C.changhua2026XiabuPrior(beforeSecond);A.ok(base&&C.changhua2026OfficialCodesPrior(base));A.equal(base.units.length,b==='plains'?439:460);
 const {xi,e,w,o,tv,scope,directory,cdcRows,features,ris,xmlByTown}=originals(),rx=xi.shards[b],first={unit:rx.unit,tv:rx.archivedTaiwanVotesRaw,originalRows:rx.parentControlRows,nonApplicableZeroRows:rx.nonApplicableOriginalZeroStations,geometryMembers:[{id:rx.unit.sourceCode,nameOfficial:rx.unit.nameOfficial}],path:Xi};
 const stages=[{before:base,after:beforeSecond,rows:[first],proof:Xi},{before:beforeSecond,after:beforeThird,rows:e.scope[b].rows.map(r=>({...r,path:E})),proof:E},{before:beforeThird,after:s,rows:w.scope[b].rows.map(r=>({...r,path:W})),proof:W}];
 const rows=stages.flatMap(z=>z.rows);A.equal(rows.length,b==='plains'?9:7);
 const controlRaw=j(control(b));A.deepEqual(read(control(b)),controlRaw);A.equal(controlRaw.source.sha256,o.zip.sha256);A.equal(controlRaw.source.counties.find(x=>x.code==='10007').workbookSha256,o.memberSha256);
 const ctrl=controlRaw.stations.filter(x=>x.countyCode==='10007'&&x.contestId===cid),by=new Map(ctrl.map(z=>[z.station,z]));A.equal(ctrl.length,1087);A.equal(by.size,1087);
 const archive=j(arch(b)).units;A.deepEqual(read(arch(b)).units,archive);A.equal(archive.length,b==='plains'?489:501);
 const used=new Set(base.units.flatMap(u=>u.stationIds)),names=new Set(base.units.flatMap(u=>u.nameOfficial.split('、').map(n=>u.townOfficial+'|'+n))),ids=new Set(base.units.map(u=>u.id)),linked=new Set(),independentIds=[];
 let checks=0;
 function verifyIdentity(u,code,name){
  const dt=directory.filter(d=>d.deptName===u.townOfficial);A.equal(dt.length,1);const cec=dt[0].lis.filter(z=>z.liName===name);A.equal(cec.length,1);A.equal(code.slice(-3),cec[0].liCode);A.equal(dt[0].deptCode,u.cecTownId);
  const f=features.filter(f=>f.id===code);A.equal(f.length,1);A.equal(f[0].town,u.town);A.equal(f[0].townId,code.slice(0,8));A.equal(f[0].canonicalSource,'nlsc-2026-11-26-unsimplified');
  const sep=ris.get('11509:'+code),oct=ris.get('11510:'+code),nov=ris.get('11511:'+code);A.ok(sep&&oct&&nov);A.equal(sep.tail,code.slice(0,8));A.equal(oct.parent,'彰化縣'+u.townOfficial);A.equal(nov.parent,oct.parent);A.equal(sep.name,oct.name);A.equal(oct.name,nov.name);
  if(sep.name!==name){ // exact two code-specific official aliases; never global glyph substitution
   A.ok((code==='10007140010'&&name==='瓦磘村'&&sep.name==='瓦\u{FFFA8}村')||(code==='10007010030'&&name==='磚磘里'&&sep.name==='磚\u{FFFA8}里'));
   const bracket=name.replace('磘','[磘]'),pattern='<villageId>'+code+'</villageId>';const snippet=xmlByTown.get(u.townOfficial).split(pattern);A.equal(snippet.length,2);A.ok(snippet[1].split('</village>')[0].includes('<villageName>'+bracket+'</villageName>'));
  }
  if(code!=='10007010002'){const d=cdcRows.filter(x=>x.code===code);A.equal(d.length,1);A.equal(d[0].display,name);A.deepEqual(d[0].property,[{code:'district',valueString:'彰化縣'},{code:'city',valueString:u.townOfficial}]);}
 }
 for(const stage of stages){
  A.deepEqual(stage.after.units.slice(0,stage.before.units.length),stage.before.units);A.deepEqual(stage.after.units.slice(stage.before.units.length),stage.rows.map(r=>r.unit));
  for(const r of stage.rows){
   const u=r.unit,m=u.nameOfficial.split('、');A.ok(u.contestId===cid&&u.countyCode==='10007'&&!ids.has(u.id));ids.add(u.id);A.equal(u.verification,'source_and_parent_reconciled');A.equal(u.boundaryStatus,'missing');A.equal(u.comparability,'unverified');
   A.equal(u.unitType,m.length===1?'village':'combined');A.equal(u.sourceCode,m.length===1?r.geometryMembers[0].id:null);if(m.length===1)A.equal(u.sourceCodeEvidence.proofFile,r.path);else A.ok(!Object.hasOwn(u,'sourceCodeEvidence'));
   for(const n of m){const k=u.townOfficial+'|'+n;A.ok(!names.has(k),k);names.add(k);}
   same(r.geometryMembers.map(x=>x.nameOfficial),m);for(const g of r.geometryMembers)verifyIdentity(u,g.id,g.nameOfficial);
   const signed=Object.entries(scope).filter(([n,x])=>x.town===u.townOfficial&&x[b].some(v=>m.includes(v)));same(signed.map(([n])=>n),u.stationIds);A.ok(signed.every(([n,x])=>x[b].every(v=>m.includes(v))));same(new Set(signed.flatMap(([n,x])=>x[b])),m);
   const actual=u.stationIds.map(n=>{A.ok(!used.has(n));used.add(n);const z=by.get(n);A.ok(z&&z.townOfficial===u.townOfficial);return z;});A.deepEqual(actual,r.originalRows);A.deepEqual(u.sourceRows,actual.flatMap(z=>[z.sourceRow,...z.continuationRows]).sort((a,b)=>a-b));
   for(const [i,z] of actual.entries()){
    const q=u.stationEvidence[i],sc=scope[z.station];A.equal(q.id,z.station);A.equal(q.sourceFile,r.path);A.equal(q.originalWorkbookSha256,o.memberSha256);A.equal(q.worksheet,z.sourceSheet);A.deepEqual(q.workbookRows,[z.sourceRow,...z.continuationRows]);const sheet={彰化市:['01彰化市投開票所',0],埔鹽鄉:['14埔鹽鄉投開票所',1072],員林市:['10員林市投開票所',756],北斗鎮:['19北斗鎮投開票所',1315]}[u.townOfficial];A.ok(sheet);A.ok(q.signedScopeRows.every(t=>(t.sheet??t.worksheet)===sheet[0]));A.deepEqual(q.signedScopeRows.map(t=>[t.row+sheet[1],t.ballot,t.village]),sc.records.filter(t=>t.ballot===b).map(t=>[t.row,t.ballot,t.village]));checks+=K.length+u.votes.length;
   }
   for(const z of r.nonApplicableZeroRows){A.deepEqual(z,by.get(z.station));A.ok(!scope[z.station][b].length&&Object.values(z.statistics).every(n=>n===0)&&z.votes.every(v=>v[2]===0));}
   A.deepEqual(u.printedVillageLabels,[...new Set(actual.flatMap(z=>z.originalVillageLabel.split('、')).filter(Boolean))]);
   for(const k of K)A.equal(sum(actual,z=>z.statistics[k]),u.statistics[k]);for(const [id,v] of u.votes)A.equal(sum(actual,z=>pairs(z.votes)[id]),v);
   A.equal(u.statistics.valid_votes,sum(u.votes,v=>v[1]));A.equal(u.statistics.ballots_cast,u.statistics.valid_votes+u.statistics.invalid_votes);
   const t=tv.filter(t=>t.electorate===b&&t.town===u.townOfficial&&t.rawVillageLabel===u.nameOfficial);A.equal(t.length,1);A.deepEqual(t[0],r.tv);A.deepEqual(t[0].mappedStationNumbers,u.stationIds);A.deepEqual(t[0].candidateVotes,pairs(u.votes));A.deepEqual(t[0].fullyMappedStatistics??t[0].mappedPrecinctStatistics,u.statistics);
   const ar=archive.filter(q=>q.townOfficial===u.townOfficial&&(q.originalMembers.join('、')===u.nameOfficial||q.stationEvidence.some(v=>u.stationIds.includes(v.station))));
   if(ar.length){A.equal(ar.length,1);const q=ar[0];A.ok(sourceKeys[b].includes(q.reportingKey)&&!linked.has(q.reportingKey));linked.add(q.reportingKey);A.deepEqual(q.originalMembers,m);same(q.stationEvidence.map(z=>z.station),u.stationIds);A.deepEqual(q.statisticsAfter,u.statistics);A.deepEqual(q.candidateVotesControlOnly,pairs(u.votes));}
   else independentIds.push(u.id);
   checks+=K.length+u.votes.length;
  }
  // All parent residuals exactly reproduce the frozen old/new proof, never simply county total nonnegative.
  const byTown=new Set(stage.rows.map(r=>r.unit.townOfficial));for(const town of byTown){
   const src=ctrl.filter(z=>z.townOfficial===town),old=stage.before.units.filter(z=>z.townOfficial===town),now=stage.after.units.filter(z=>z.townOfficial===town),stats=Object.fromEntries(K.map(k=>[k,sum(src,z=>z.statistics[k])])),vkeys=Object.keys(pairs(src[0].votes)),votes=Object.fromEntries(vkeys.map(id=>[id,sum(src,z=>pairs(z.votes)[id])]));
   const rest=(uu)=>({statistics:Object.fromEntries(K.map(k=>[k,stats[k]-sum(uu,z=>z.statistics[k])])),votes:Object.fromEntries(vkeys.map(id=>[id,votes[id]-sum(uu,z=>pairs(z.votes)[id]??0)]))});
   const a=rest(old),z=rest(now);A.ok(Math.min(...Object.values(a.statistics),...Object.values(a.votes),...Object.values(z.statistics),...Object.values(z.votes))>=0);
   if(stage.proof===Xi){const q=rx.parentControl;A.equal(q.officialWorkbookPrintedTown,town);A.deepEqual(stats,q.officialStatistics);A.deepEqual(votes,q.officialVotes);A.deepEqual(a.statistics,q.oldUnassignedRemainder.statistics);A.deepEqual(a.votes,q.oldUnassignedRemainder.candidateVotes);A.deepEqual(z.statistics,q.newUnassignedRemainder.statistics);A.deepEqual(z.votes,q.newUnassignedRemainder.candidateVotes);}
   else {const q=(stage.proof===E?e:w).scope[b].parents[town];A.equal(src.length,q.sourceStationCount);A.deepEqual(stats,q.originalStatistics);A.deepEqual(votes,q.originalCandidateVotes);A.deepEqual(a.statistics,q.oldResidualStatistics);A.deepEqual(a.votes,q.oldResidualVotes);A.deepEqual(z.statistics,q.newResidualStatistics);A.deepEqual(z.votes,q.newResidualVotes);}
  }
 }
 same(linked,sourceKeys[b]);A.equal(independentIds.length,b==='plains'?7:2);
 if(main){const parent=main.contests.find(z=>z.contest_id===cid);A.ok(parent);for(const k of K){A.equal(sum(ctrl,z=>z.statistics[k]),parent[k]);A.ok(sum(s.units,z=>z.statistics[k])<=parent[k]);}for(const cand of main.candidacies.filter(z=>z.contest_id===cid)){A.equal(sum(ctrl,z=>pairs(z.votes)[cand.candidacy_id]),cand.votes);A.ok(sum(s.units,z=>pairs(z.votes)[cand.candidacy_id])<=cand.votes);}}
 return {base,rows:rows.map(r=>r.unit),archiveRows:linked.size,freshRows:independentIds.length,checks,links:sort(linked),independentIds};
}
module.exports={check};
