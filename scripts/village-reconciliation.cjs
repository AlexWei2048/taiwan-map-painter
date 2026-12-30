'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
const cache=new Map(),verifiedRawByteCache=new Map();
// Only these exact post-admission source blobs add a trailing map-reference
// annotation. Reconstruct and verify the previous bytes against the original
// unchanged 1993 bracket proof. No vote, roster or original map pin is relaxed.
function verifiedMayor1993BracketSource(bytes,county,cycle,expected){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
 const actual=hash(bytes);
 if(actual===expected)return JSON.parse(bytes);
 const additions={
  '1992-legislative-regional':['73bcddcee816f83165b85b42f8f380fadc0331a621b4a48b7bdb762f7a3eb191','18660b3ab30a7df1d2e9e5658b2e8dc88b4149ee90209f93197aa67780029771'],
  '1994-governor-regional':['539a3d18cfcd0ff669f419e9e06ef4e24d461ca60b93dc54ed32b9b29277c7e6','63f353a1fff3de1f112957c1ac9a9cad0cf4f5508d6270f297a9cb3873cad780']
 };
 // Exact later map-only supplements: verify current and restored archived source bytes.
 const glyphPins={"10001:1992-legislative-regional":["df9d4815811d0803998edccb155a337bdb698aac3791e7b97617ca3989211265","3de9713adc61b9db197a693debb476f312ab464a2efdd1bd17e1bac4eae97a82","taipei1992HistoricalGlyphReference"],"10001:1994-governor-regional":["c722c28ba7e09a53c46b10d6ae0b1c0ecd45dc4dd17b48e330ed8107801b1f25","4f65583963e87c27e9bbcfca72ffe5fb028d65425916344f3a6640d361a66785","provincial1994HistoricalGlyphReference"],"10007:1994-governor-regional":["696397527b9b2aa8f8a4bb49a857066c9f27ee30ed06785150bfe2493df59c64","e507f9539c2ffe41e6634e73192daa21af5d45731352552c3d9efc3d3358b266","provincial1994HistoricalGlyphReference"],"10009:1994-governor-regional":["cecdceaf476f62f3d0328d2d3dc967819f6c5839abc62fe8222d7dd815f38ac0","0b0dd6c3f6f37ff56fb736cad2f1cffe3a8dd100051edf52c4cf6696f86f8413","provincial1994HistoricalGlyphReference"],"10011:1994-governor-regional":["4a83b11e93751ad372ec7736e32ac32368a1ff13755fafdeb95125d3f443398f","634a1839f2f201f1687ed15f03353f5b828c3f665202705916d9a2294fc671fa","provincial1994HistoricalGlyphReference"],"10013:1992-legislative-regional":["6f7fb0cf9ecddda44d158ae4d70d6b378ed57d627699a671579b58cfffb9928f","c8872ced22aa785ef200453c8bc8822350e79e0f1eee62f36d1df5f47afdc088","pingtungWayaoNccuReference"],"10013:1994-governor-regional":["759dbf5b9f86213ec07addb36de620acd765c07137dc0aaf9611b64f0beb8dda","9b87599a7138a3520e189528cb8e6d5d5011a686766760fae05979759024ab71","pingtungWayaoNccuReference"]};
 const gp=glyphPins[county+':'+cycle];
 if(gp&&expected===gp[0]&&actual===gp[1]){const marker=Buffer.from(',"'+gp[2]+'":'),offset=bytes.lastIndexOf(marker);if(offset<0)throw Error('1993 bracketed glyph supplement missing');const prior=Buffer.concat([bytes.subarray(0,offset),Buffer.from('}\n')]);if(hash(prior)!==expected)throw Error('1993 bracketed source digest');return JSON.parse(prior);}
 const pin=additions[cycle];
 if(county!=='10016'||!pin||expected!==pin[0]||actual!==pin[1])throw Error('1993 bracketed source digest');
 const marker=Buffer.from(',"penghuShiliReferenceSupplement":'),offset=bytes.lastIndexOf(marker);
 if(offset<0)throw Error('1993 bracketed source supplement missing');
 const prior=Buffer.concat([bytes.subarray(0,offset),Buffer.from('}\n')]);
 if(hash(prior)!==expected)throw Error('1993 bracketed source digest');
 return JSON.parse(prior);
}

function read(key,fn){
 if(!cache.has(key))cache.set(key,fn(path.resolve(__dirname,'..',key)));
 return cache.get(key);
}
// The first ten columns of these two archived files are numeric codes or counts.
// Preserve leading zeros, and retain district splits within a township.
function archive(file){
 return read(file,p=>{
  const rows=new Map();
  const csv=zlib.gunzipSync(fs.readFileSync(p)).toString('utf8').replace(/^\uFEFF/,'');
  for(const line of csv.trim().split(/\r?\n/)){
   const r=line.replaceAll('"','').split(',');
   if(!['0','0000'].includes(r[5])||r[4]!=='0000')continue;
   const key=r.slice(0,4).join(':');
   if(!rows.has(key))rows.set(key,{});
   const target=rows.get(key);
   const add=(k,v)=>{
    if(Object.hasOwn(target,k)||!/^\d+$/.test(v))throw Error('重复或无效小计 '+file+' '+key+' '+k);
    target[k]=Number(v);
   };
   if(file.endsWith('elprof.csv.gz'))fields.forEach((k,i)=>add(k,r[6+i]));
   else add(r[6],r[7]);
  }
  return rows;
 });
}
function compare(units,candidates,profile,votes){
 const stats={},actual={},issues=[];
 for(const u of units){
  for(const k of fields){const x=u.statistics?.[k];stats[k]=stats[k]===null||!Number.isSafeInteger(x)?null:(stats[k]??0)+x;}
  for(const [id,n] of u.votes||[]){
   const no=candidates.get(id);
   actual[no]=(actual[no]??0)+n;
  }
 }
 let checks=0;
 const check=(field,n,expected)=>{
  if(!Number.isSafeInteger(expected)||n===null)issues.push({field,state:'unknown'});
  else if(n!==expected)issues.push({field,state:'conflict',actual:n??null,expected});
  else checks++;
 };
 for(const k of fields)check(k,stats[k],profile?.[k]);
 if(votes)for(const n of new Set([...Object.keys(actual),...Object.keys(votes)]))check('votes:'+n,actual[n],votes[n]);
 return {checks,issues};
}
function keelungScopeEvidence(s,u,e,id){
 if(s.year!==2026||s.countyCode!=='10017'||s.ballot!=='regional'||!['mayor','council'].includes(s.office)||e.sourcePR!==757||e.voterCode!=='01'||e.scopeSource!=='0110017.json')return false;
 const m=/^depts\[(\d+)\]\.lis\[(\d+)\]\.tboxs\[(\d+)\]$/.exec(e.scopeJsonPath||'');
 if(!m)return false;
 const p='sources/history-expansion/research/2026-keelung-council-village-returns/voter-scope/0110017.json';
 if(!fs.existsSync(path.resolve(__dirname,'..',p)))return false;
 const scope=read(p,p=>JSON.parse(fs.readFileSync(p)));
 const d=scope.depts[Number(m[1])],v=d?.lis[Number(m[2])],z=v?.tboxs[Number(m[3])];
 return d?.deptCode===u.cecTownId&&v?.liCode===u.cecVillageId&&v?.liName===u.nameOfficial&&z?.tboxNo===id&&z.ScopeLiName===v.liName&&z.neighbor===e.neighborhoodsOfficial;
}
// A village opening return never inherits a later township-only recount.
function datongVersionParents(s,c,units,roster,parent){
 const id='township:10002:10002110',authority='https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html';
 if(s.year!==2026||s.electionDate!=='2026-11-28'||s.office!=='township'||s.ballot!=='regional'||s.countyCode!=='10002'||c.contest_id!==id||
  c.turnout_source?.kind!=='court_recount_with_prior_cec_overview')return null;
 const meta=c.turnout_source,proof=parent.provenance?.datongCourtRecount20261207;
 const evidence=read('sources/history-expansion/research/2026-datong-recount/evidence.json',p=>JSON.parse(fs.readFileSync(p)));
 const previous={valid_votes:3870,invalid_votes:66,ballots_cast:3936,registered_voters:4796};
 const current={valid_votes:3866,invalid_votes:70,ballots_cast:3936,registered_voters:4796};
 const legalStations=Array.from({length:10},(_,i)=>String(420+i).padStart(4,'0'));
 const actual=units.flatMap(x=>x.stationIds||[]).sort();
 if(evidence.contestId!==id||evidence.source?.url!==authority||evidence.source?.date!=='2026-12-07'||
  evidence.source.precinctCount!==10||evidence.source.precinctFirst!==420||evidence.source.precinctLast!==429||
  proof?.researchPR!==377||proof.source?.url!==authority||proof.source?.date!=='2026-12-07'||
  meta.url!==authority||meta.sourceDate!=='2026-12-07'||meta.commissionRevisionPending!==true||
  units.length!==10||units.some(x=>x.unitType!=='village'||x.townCode!=='10002110'||x.sourceGrain!=='explicit_station_village_mapping'||x.stationIds?.length!==1)||
  actual.length!==legalStations.length||legalStations.some((x,i)=>x!==actual[i])||
  fields.some(k=>c[k]!==current[k]||meta.priorValues?.[k]!==previous[k]||evidence.turnout?.prior?.[k]!==previous[k]||
   evidence.turnout?.recount?.[k]!==current[k]||proof.priorTurnout?.[k]!==previous[k]||proof.recountTurnout?.[k]!==current[k]))return null;
 const votes={'1':1934,'2':1936}, now={'1':1932,'2':1934};
 if(roster.length!==2||new Set(roster.map(r=>String(r.ballot_number))).size!==2||roster.some(r=>{
  const n=String(r.ballot_number),v=evidence.candidates?.find(x=>String(x.ballotNumber)===n),p=proof.changes?.find(x=>x.id===r.candidate_id);
  return !Object.hasOwn(votes,n)||r.votes!==now[n]||r.elected_official!==(n==='2')||
   v?.priorVotes!==votes[n]||v.recountVotes!==now[n]||v.electedUnchangedValue!==r.elected_official||
   p?.before!==votes[n]||p.after!==now[n]||p.elected!==r.elected_official;
 }))return null;
 return {profile:previous,votes,metadata:{scope:id,villageVersion:'opening_count',townshipVersion:'court_recount',source:authority,stationCount:10,precinctRecountAvailable:false}};
}
// Contemporary Matsu county commission returns preserved in the 1991 newspaper.
function reconcileMatsu1992(s){
 const issues=[],fail=(scope,field)=>issues.push({scope,field,state:'conflict'}),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),json=p=>read(p,f=>JSON.parse(fs.readFileSync(f)));
 const p=json('reports/research-handoffs/20261225-matsu1992-village-returns.json'),v=p.sourceReplay,formal=json('assets/history-legislative-1992.json'),local=json('assets/history-legislative-1992-local.json').ballots.regional,county=local.districts.find(d=>d.county==='连江县'),cand=formal.candidacies.filter(c=>c.contest_id==='legislative:1992:regional:连江县:连江县').sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number)),scope=formal.contests.find(c=>c.contest_id==='legislative:1992:regional:连江县:连江县'),raw=local.matsuArchive.raw.flatMap(x=>x.polls);
 const hash='6c3c87298b2bc80e22660f9f0fde2e078cdc0d56087c22562109ee53b43398cb',missing=['registered_voters','ballots_cast','invalid_votes'];
 if(s.year!==1992||s.electionDate!=='1992-12-19'||s.office!=='legislative'||s.ballot!=='regional'||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县'||s.coverageScope!=='matsu1992_contemporary_village_group_returns'||s.units.length!==13||!same(v.parent.towns,county.towns)||raw.length!==13||v.originalRows.length!==13||v.documents.length!==4||!v.documents.every(x=>x.sha256===hash)||!same(v.countyMixedBallots.regional,[3739,2851,2807,44])||!same(v.countyMixedBallots.mountain,[3,2,2,0])||scope?.valid_votes!==2807||cand.length!==2||s.candidates.length!==2||!cand.every((x,i)=>x.candidacy_id===s.candidates[i].id&&x.candidate_name===s.candidates[i].name&&x.ballot_number===s.candidates[i].number&&x.party_name===s.candidates[i].party&&x.elected_official===s.candidates[i].officialElected))return {checks:0,issues:[{scope:s.county,field:'matsu1992_scope',state:'conflict'}]};
 let checks=0;const totals=[0,0],towns=new Map();
 for(const [i,u] of s.units.entries()){const r=v.originalRows[i],nums=u.votes.map(x=>x[1]),rv=Object.values(r.raw),cv=Object.values(r.corrected);
  if(u.id!=='matsu:1992:legislative:'+String(i+1).padStart(4,'0')||u.sourceRow!==r.row||u.sourcePage!==39||u.town!==r.town||u.nameOfficial!==r.nameRaw||u.unitType!==r.unitType||!same(u.originalExplicitMemberNames??null,r.explicitMembers)||!same(Object.values(u.originalRawCandidateVotes),rv)||!same(raw[i].slice(1),rv)||!same(nums,cv)||u.votes.length!==2||!u.votes.every(([id],j)=>id===cand[j].candidacy_id)||u.statistics.valid_votes!==nums[0]+nums[1]||missing.some(k=>u.statistics[k]!==null)||!same(u.missingStatisticsFields,missing)||u.statisticsCoverage!=='partial_original'||u.sourceId!==v.documents[0].id||u.sourceCode!==null||(i===6?u.correctionEvidence?.sha256!==hash||!same(Object.values(u.correctionEvidence.correctedCandidateVotes),[138,171]):!!u.correctionEvidence)){fail(u.id,'matsu1992_original_group');continue;}
  checks+=3;const t=towns.get(r.town)||[0,0];nums.forEach((n,j)=>{t[j]+=n;totals[j]+=n});towns.set(r.town,t);
 }
 for(const [town,nums,stat] of county.towns){const x=towns.get(town);if(!same(x,nums)||x.reduce((a,b)=>a+b,0)!==stat[2])fail(town,'matsu1992_town_total');else checks+=3;for(const k of missing)issues.push({scope:town,field:k,state:'unknown'});}
 if(!same(totals,cand.map(x=>x.votes))||!same(totals,[1159,1648])||totals.reduce((a,b)=>a+b,0)!==scope.valid_votes)fail(s.county,'matsu1992_county_total');else checks+=3;
 return {checks,issues};
}
function reconcileMatsu1991(s){
 const issues=[],fail=(scope,field)=>issues.push({scope,field,state:'conflict'});
 const p=read('sources/history-expansion/research/1991-lienchiang-assembly-local-returns/evidence.json',p=>JSON.parse(fs.readFileSync(p)));
 const names=['劉秋貴','楊綏生','王慈官'],nos=['1','2','3'],order=['2','3','1'],fields=['registered_voters','ballots_cast','invalid_votes'];
 const ctx=s.year===1991&&s.electionDate==='1991-12-21'&&s.office==='national-assembly'&&s.ballot==='regional'&&s.nature==='regular'&&s.countyCode==='09007'&&s.county==='连江县'&&s.units.length===13&&s.candidates.length===3&&p.contest.date===s.electionDate&&p.contest.county==='連江縣'&&p.contest.office===s.office&&p.stations.length===13;
 if(!ctx||!nos.every((n,i)=>s.candidates.some(c=>String(c.number)===n&&c.nameOfficial===names[i]&&c.id==='national-assembly:1991:regional:09007:'+n)))return {checks:0,issues:[{scope:s.county,field:'matsu1991_scope',state:'conflict'}]};
 const ep=read('reports/research-handoffs/20261223-lienchiang1991-page45-electorates.json',p=>JSON.parse(fs.readFileSync(p)));
 const expectedRegistered={"matsu:1991:assembly:0007":378,"matsu:1991:assembly:0008":69,"matsu:1991:assembly:0009":69,"matsu:1991:assembly:0011":178,"matsu:1991:assembly:0012":138,"matsu:1991:assembly:0013":449};if(ep?.source?.sha256!==p.source.sha256||ep?.source?.pdfPage!==45||ep?.candidateRows?.length!==6||ep?.countyPrintedElectorate!==3162||ep?.crosscheck?.townRegisteredSum!==3162||ep?.crosscheck?.southernGroupPrintedSum!==1729||ep?.crosscheck?.southernTownPrinted!==1727||p.registeredVoterSource?.originalTownTotalVerified!==true||p.registeredVoterSource?.officialTownTotalVerified!==false||JSON.stringify(p.towns.map(t=>t.registeredVoters))!=='[1727,670,316,449]')return {checks:0,issues:[{scope:s.county,field:'matsu1991_electorate_evidence',state:'conflict'}]};
 const ids=new Map(s.candidates.map(c=>[c.id,String(c.number)])),towns=new Map(),all=[0,0,0];let checks=0;
 for(let i=0;i<13;i++){
  const u=s.units[i],r=p.stations[i],n=u.votes.map(([id,v])=>[ids.get(id),v]),actual=Object.fromEntries(n);
  const nums=order.map(n=>actual[n]);const valid=nums.reduce((a,b)=>a+b,0);
  if(u.id!=='matsu:1991:assembly:'+String(i+1).padStart(4,'0')||u.sourceRow!==i+1||u.townOfficial!==r.town||u.nameOfficial!==r.asPrintedScope||u.sourceCode!==null||u.sourceGrain!=='original_village_group_return'||u.statisticsCoverage!=='partial_original'||n.length!==3||JSON.stringify(nums)!==JSON.stringify(r.candidateVotes)||u.statistics.valid_votes!==valid||u.statistics.registered_voters!==(expectedRegistered[u.id]??null)||fields.slice(1).some(k=>u.statistics[k]!==null)||JSON.stringify(u.missingStatisticsFields)!==JSON.stringify(expectedRegistered[u.id]===undefined?fields:fields.slice(1))||JSON.stringify(order.map(n=>u.originalRawCandidateVotes[n]))!==JSON.stringify(r.rawCandidateVotes)||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(i===7?['national-assembly:1991:regional:09007:1']:[])){fail(u.id,'matsu1991_original_group');continue}
  if(expectedRegistered[u.id]!==undefined){const ev=ep.candidateRows.filter(z=>z.unitId===u.id);if(ev.length!==1||ev[0].label!==u.nameOfficial||ev[0].town!==u.townOfficial||ev[0].registeredVoters!==u.statistics.registered_voters||ev[0].validVotes!==valid||ev[0].sourcePage!==45||u.registeredVotersEvidence?.sha256!==ep.source.sha256||u.registeredVotersEvidence?.value!==u.statistics.registered_voters){fail(u.id,'matsu1991_registered_voters');continue}checks++;}
  checks+=4;const t=towns.get(r.town)||[0,0,0];nums.forEach((v,j)=>{t[j]+=v;all[j]+=v});towns.set(r.town,t);
 }
 for(const t of p.towns){const vals=towns.get(t.town);if(!vals||JSON.stringify(vals)!==JSON.stringify(t.candidateVotes)||vals.reduce((a,b)=>a+b,0)!==t.validVotes)fail(t.town,'matsu1991_town_total');else checks+=4}
 if(JSON.stringify(all)!==JSON.stringify(p.county.candidateVotes)||all.reduce((a,b)=>a+b,0)!==p.county.validVotes||p.county.ballotsCast-p.county.invalidVotes!==p.county.validVotes)fail(s.county,'matsu1991_county_total');else checks+=4;
 // Unknown voter/cast/invalid counts remain explicit and independent of matched candidate votes.
 for(const t of p.towns)for(const k of fields.slice(1))issues.push({scope:t.town,field:k,state:'unknown'});
 return {checks,issues};
}
function reconcileTaipei2001Ind(s){
 const fail=(scope,field)=>({checks:0,issues:[{scope,field,state:'conflict'}]}),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),readJson=p=>read(p,f=>JSON.parse(fs.readFileSync(f)));
 const base='reports/research-handoffs/20261223-taipei2001-indigenous-preflight/',p=readJson(base+'taipei2001-proof.json'),map=readJson(base+'taipei2001-map-proof.json'),formal=readJson('assets/history-legislative-2001.json'),reg=readJson('assets/village-elections/2001-legislative-regional/63000.json'),geo=readJson('assets/village-history/2011-01-01/63000-2008-reference.json');
 const b=s.ballot,n=b==='mountain'?12:9,off=b==='mountain'?0:12,expected=b==='mountain'?412:372,missing=['registered_voters','ballots_cast','invalid_votes'],a=s.historicalReferenceScope,m=a?.unitCodes??{},comb=a?.combinedCodes??{};
 if(!['plains','mountain'].includes(b)||s.year!==2001||s.office!=='legislative'||s.electionDate!=='2001-12-01'||s.nature!=='regular'||s.countyCode!=='63000'||s.county!=='台北市'||s.coverageScope!=='taipei2001_indigenous_official_scope'||s.units.length!==expected||s.candidates.length!==n||p.candidates[b].length!==expected||Object.keys(p.stations).length!==1182||p.sha256!=='56623f8166e93a8495a6262d492b0b55784e658499a0d6b6a9e740dc081c7b92'||s.provenance?.[0]?.sha256!==p.sha256||s.provenance?.[0]?.url!==p.source||a.version!=='atlas-segis-201101-2001-taipei-indigenous-corroborated'||a.date!=='2011-01-01'||Object.keys(m).length!==56||Object.keys(comb).length!==4||s.mapRenderable!==false)return fail(s.county,'taipei2001_scope');
 const c=formal.contests.find(x=>x.electorate===b),cands=formal.candidacies.filter(x=>x.contest_id===c.contest_id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 if(cands.length!==n||!cands.every((x,i)=>s.candidates[i].id===x.candidacy_id&&s.candidates[i].name===x.candidate_name&&s.candidates[i].number===x.ballot_number&&s.candidates[i].party===x.party_name&&s.candidates[i].officialElected===x.elected_official))return fail(s.county,'taipei2001_roster');
 const official=b==='mountain'?['高金素梅','李文來','何信軍','余夢蝶','伊掃魯刀','全文盛','瓦歷斯‧貝林','高揚昇','林文生','林春德','巴燕‧達魯','曾華德']:['章仁香','莊金生','李泰康','楊仁福','林正二','楊德金','楊仁煌','廖國棟','陳義信'];
 if(!same(s.candidates.map(c=>c.nameOfficial),official))return fail(s.county,'taipei2001_printed_roster');
 const proofUnits=new Map(p.candidates[b].map(u=>['taipei:2001:'+b+':'+String(Math.min(...u.stationIds)).padStart(4,'0'),u])),mapRows=new Map(map.references[b].map(u=>['taipei:2001:'+b+':'+String(Math.min(...u.stationIds)).padStart(4,'0'),u])),ri=new Map(reg.units.map(u=>[u.id,u])),gi=new Map(geo.map(g=>[g.id,g]));
 const towns=new Map(reg.units.map(x=>[x.townOfficial,[x.town,x.townCode]])),usedStations=new Set,usedUnits=new Set,usedRefs=new Set,parents=new Map,issues=[];let checks=0;
 for(const u of s.units){
  const z=proofUnits.get(u.id),mr=mapRows.get(u.id),ids=u.sourceStationIds,stats=u.statistics,code=towns.get(u.townOfficial);
  if(!z||usedUnits.has(u.id)||!same(ids,z.stationIds)||!same(u.originalVillageMembers,z.villages)||u.nameOfficial!==z.villages.join('、')||u.townOfficial!==z.district||!same([u.town,u.townCode],code)||u.unitType!==z.unitType||u.sourceCode!==null||u.originalReportingCode!==null||u.originalReportingKey!==null||u.contestId!==c.contest_id||u.sourceReportSHA256!==p.sha256||u.sourceId!=='taipei-cec-2001-legislative-report'||u.statisticsCoverage!=='partial_original'||!same(u.missingStatisticsFields,missing)||missing.some(k=>stats[k]!==null)||u.validVotesBasis!=='sum of complete candidate roster'||u.missingStatisticsBasis!=='not printed at village or polling station grain')return fail(u.id,'taipei2001_row_scope');
  const v=Array(n).fill(0),members=new Set;
  for(const i of ids){let src=p.stations[i];if(!src||usedStations.has(i)||src.district!==z.district||!z.villages.includes(src.village)||src.rawVotes.length!==21)return fail(u.id,'taipei2001_station_scope');usedStations.add(i);members.add(src.village);
   if(src.mergeTo&&(!ids.includes(src.mergeTo)||src.rawVotes.some(x=>x!==0)))return fail(u.id,'taipei2001_merged_station');
   for(let j=0;j<n;j++){let num=src.rawVotes[off+j];if(num===null){if(b!=='plains'||i!==110||j!==7)return fail(u.id,'taipei2001_blank');num=0}if(!Number.isSafeInteger(num)||num<0)return fail(u.id,'taipei2001_vote_value');v[j]+=num}
  }
  if(!same([...members].sort(),z.villages.slice().sort())||!same(v,z.votes)||!same(u.votes,v.map((num,i)=>[cands[i].candidacy_id,num]))||stats.valid_votes!==v.reduce((x,y)=>x+y,0)||stats.valid_votes!==z.derivedValidVotes||!same(u.derivedVoteZeros,b==='plains'&&ids.includes(110)?[{station:110,candidateNumber:8}]:[]))return fail(u.id,'taipei2001_vote_replay');
  if(mr){const refs=u.unitType==='village'?[m[u.id]]:comb[u.id];if(!same(refs,mr.referenceIds)||!same(u.referenceMemberNames,z.villages)||!same(u.sameDateRegionalUnitIds,mr.sameDateRegionalUnitIds)||!same(mr.stationIds,ids)||!same(mr.villages,z.villages)||mr.district!==z.district)return fail(u.id,'taipei2001_map_scope');
   for(let i=0;i<refs.length;i++){const r=ri.get(mr.sameDateRegionalUnitIds[i]),f=gi.get(refs[i]);if(usedRefs.has(refs[i])||!r||r.nameOfficial!==z.villages[i]||r.townOfficial!==z.district||r.townCode!==u.townCode||reg.historicalReferenceScope.unitCodes[r.id]!==refs[i]||!f||!f.d||f.nameOfficial!==r.nameOfficial||f.townId!==r.townCode||f.townOfficial!==r.townOfficial)return fail(u.id,'taipei2001_map_pin');usedRefs.add(refs[i])}
  }else if(Object.hasOwn(m,u.id)||Object.hasOwn(comb,u.id)||u.historicalHouseholdVillageCode!==undefined)return fail(u.id,'taipei2001_unproven_map');
  usedUnits.add(u.id);let parent=parents.get(z.district)||Array(n).fill(0);v.forEach((x,i)=>parent[i]+=x);parents.set(z.district,parent);checks+=n+2;
 }
 const exclusion=b==='plains'?'中山區':null;
 if(usedRefs.size!==64||usedUnits.size!==expected||usedStations.size!==Object.values(p.stations).filter(x=>x.district!==exclusion).length||parents.size!==(exclusion?11:12))return fail(s.county,'taipei2001_coverage');
 for(const [d,v]of parents){const town=towns.get(d)[0],fr=cands.map(x=>formal.rows.filter(r=>r.level==='town'&&r.county==='台北市'&&r.town===town&&r.electorate===b&&r.number===x.ballot_number));if(fr.some(r=>r.length!==1)||!same(v,fr.map(r=>r[0].votes))||!same(v,p.printedDistrictVotes[d][b]))return fail(d,'taipei2001_parent');checks+=n;for(const f of missing)issues.push({scope:town,field:f,state:'unknown'})}
 if(exclusion){const h=p.held.find(x=>x.district===exclusion&&x.ballot===b);if(!h||!same(h.diff,[-3,0,0,0,0,0,0,0,0])||parents.has(exclusion)||!same(s.coverage.remainingTowns,['中山区']))return fail(exclusion,'taipei2001_held');issues.push({scope:'中山区',field:'candidate_votes',state:'unknown'})}
 return {checks,issues};
}

// The December result-file proofs predate two independently source-verified
// reference-only supplements. Authenticate both complete byte versions and the
// independent supplement; accept no generic JSON reserialization or field removal.
function restoreWestNorthDecemberSourceBytes(file,raw,expected){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),pin={"assets/village-elections/2004-legislative-regional/10001.json":{"old":"75267db249eead1303f700a5cc06a16c5b00aa06f7e2018b8ad01ea55fd4cdec","new":"53984245af83814a174e646883b6837637d8f91d2f9d2231a0846fa57f50bd75"},"assets/village-elections/2004-legislative-regional/10011.json":{"old":"bfbe5692702e0983a7a913a7f5b16b46dfb61c73c9f9d8c73b052228604332b7","new":"036297d37f88a137f303e0aaffdba1067a5113d9203efe5bbc7feb2a6dc6d138"}}[file];
 if(!pin||expected!==pin.old||hash(raw)!==pin.new)return raw;
 if(!checkedWestNorthLegislativeMayorProof(JSON.parse(raw)))throw Error('2004 exact December historical supplement proof mismatch');
 const at=raw.lastIndexOf(Buffer.from(',"westNorthLegislativeMayorReference":'));if(at<0)throw Error('2004 exact December historical supplement missing');
 const original=Buffer.concat([raw.subarray(0,at),Buffer.from('}\n')]);if(hash(original)!==expected)throw Error('2004 exact December original bytes not restored');return original;
}
// The earlier presidential reference proof pins the unannotated December Chiayi source.
// Authenticate both complete byte versions and its independently verified map proof;
// restore only this exact trailing descriptor, never generic JSON removal.
function restoreChiayi0405DecemberSourceBytes(file,raw,expected){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
 if(file!=='assets/village-elections/2004-legislative-regional/10010.json'||expected!=='e213f5d68c4df0e4885b63bed12c4a200e5ca19ff4b2c525db4b2aaa7b1e1278'||hash(raw)!=='be284d4a35ec946aebbd5c8f8d1f8bb65c7a3fc953e0fa3975e1cbadb633726c')return raw;
 if(!checkedCY0405Proof(JSON.parse(raw)))throw Error('2004 exact Chiayi December reference proof mismatch');
 const at=raw.lastIndexOf(Buffer.from(',"chiayi0405CountyGlyphReference":'));if(at<0)throw Error('2004 exact Chiayi December supplement missing');
 const original=Buffer.concat([raw.subarray(0,at),Buffer.from('}\n')]);if(hash(original)!==expected)throw Error('2004 exact Chiayi December original bytes not restored');return original;
}
function reconcilePresident2004Initial(s){
 const proof=read('reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
 const q=proof.counties[s.countyCode],mp=proof.mapProof.county[s.countyCode],H=read('assets/history-president-2004.json',p=>JSON.parse(fs.readFileSync(p)));
 const issues=[];let checks=0;
 const ok=(condition,scope,field)=>{if(condition)checks++;else issues.push({scope,field,state:'conflict'});};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), norm=x=>String(x).replaceAll('臺','台');
 if(!q||!mp||s.year!==2004||s.office!=='president'||s.ballot!=='regional'||s.electionDate!=='2004-03-20'||s.tallyBasis!=='initial_opening_2004_03_20'||s.judicialRecountLowerLevelAvailable!==false||s.county!==q.county)return {checks,issues:[{scope:s.county,field:'initial_count_scope',state:'conflict'}]};
 const con=H.contests.find(c=>c.county_name===s.county),ca=H.candidacies.filter(c=>c.contest_id===con?.contest_id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 const addSpec=read('reports/research-handoffs/20261224-president2004-wanli-zhongpu-reference/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='f45426044aaa33df8704706e5831e56a2a683a219ee1b728f0bc6af131ea6da8')throw Error('2004 Wanli/Zhongpu reference supplement proof hash mismatch');return JSON.parse(b)});
 const add=addSpec.counties[s.countyCode], extra=Object.fromEntries(Object.entries(add?.added||{}).map(([id,a])=>[id.split(':').slice(-2).join(':'),a]));
 const broadSpec=read('reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='ad1a1c2f7b94e2125b3ca86d314c156b3891db417a8905ee48a0d681dd006013')throw Error('2004 broad RIS reference proof hash mismatch');return JSON.parse(b)});
 const broad=broadSpec.counties[s.countyCode], broadRefs=Object.fromEntries(Object.entries(broad?.added||{}).map(([id,a])=>[id.split(':').slice(-2).join(':'),a]));
 const refs={...mp.refs,...extra,...broadRefs}, map=s.historicalReferenceScope?.unitCodes||{}, expectedStats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const towns=new Map(), seen=new Set(), matches=new Map();
 ok(ca.length===2&&s.candidates.length===2&&s.candidates.every((c,i)=>c.id===ca[i].candidacy_id&&c.number===ca[i].ballot_number&&c.nameOfficial===ca[i].candidate_name_official&&c.officialElected===ca[i].elected_official),s.county,'candidate_roster');
 ok(s.units.length===q.acceptedUnits&&s.coverage.includedOriginalUnits===q.acceptedUnits&&s.coverage.excludedOriginalUnits===q.heldOriginalUnits+q.nccuRejectedUnits&&same(s.coverage.remainingTowns,[...new Set([...Object.keys(q.held),...q.nccuHeldTowns])].sort()),s.county,'accepted_and_held_scope');
 ok(s.historicalReferenceScope?.version==='atlas-segis-201101-2004-presidential-initial-corroborated'&&s.historicalReferenceScope?.date==='2011-01-01'&&Object.keys(map).length===Object.keys(refs).length,s.county,'reference_scope');
 const dec=(Object.keys(refs).length||proof.pengChiayiOriginalAdjudication&&['10016','10020'].includes(s.countyCode)||proof.remaining2004OriginalAdjudication&&['64000','10010','10013','10015','10018'].includes(s.countyCode))?read('assets/village-elections/2004-legislative-regional/'+s.countyCode+'.json',p=>JSON.parse(fs.readFileSync(p))):null;
 const decUnits=new Map((dec?.units||[]).map(u=>[u.id,u]));
 const rosterSpec=proof.mapProof.rosterSupplement;
 if(rosterSpec){
  // The general cache can already contain parsed JSON from the same evidence file
  // during an all-dataset audit. Hash the original bytes in a separate typed cache.
  const verifyFile=(file,hash)=>{const k=file+'|'+hash;if(!verifiedRawByteCache.has(k)){const raw=fs.readFileSync(path.resolve(__dirname,'..',file));if(require('node:crypto').createHash('sha256').update(raw).digest('hex')!==hash)throw Error('2004 roster supplement proof hash mismatch');verifiedRawByteCache.set(k,raw);}return verifiedRawByteCache.get(k);};
  const rp=JSON.parse(verifyFile(rosterSpec.proofFile,rosterSpec.sha256)),r=rp.counties[s.countyCode];
  if(r){
   const original=JSON.parse(verifyFile('reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json',rp.sourceRosterProofSHA256));
   const ri=JSON.parse(zlib.gunzipSync(verifyFile('reports/research-handoffs/20261222-2004-legislative-regional/scope-index.json.gz',rp.sourceLegislativeIndexSHA256)));
   const byId=new Map(s.units.map(u=>[u.id,u]));
   ok(rp.exactElectionDayBoundary===false&&rp.tallyBasis===s.tallyBasis&&rp.sourceElection===s.electionDate&&r.mapsAfter===Object.keys(map).length-Object.keys(extra).length-Object.keys(broadRefs).length&&r.mapsAfter-r.mapsBefore===Object.keys(r.added).length&&rosterSpec.count===462&&Object.values(rp.counties).reduce((n,x)=>n+Object.keys(x.added).length,0)===462,s.county,'bracketed_roster_scope');
   for(const [id,a] of Object.entries(r.added)){
    const u=byId.get(id),v=decUnits.get(a.legislativeUnitId),old=ri[s.countyCode]?.[a.legislativeUnitId],t=original.towns[a.townCode],key=id.split(':').slice(-2).join(':');
    const march=s.units.filter(x=>x.townCode===a.townCode),readable=Object.entries(t?.rows||{}).filter(([k])=>!t.undecodable.includes(k)).map(([,x])=>x.name);
    ok(!!u&&u.unitType==='village'&&u.sourceCode===null&&u.nameOfficial===a.name&&u.townCode===a.townCode&&u.sameYearLegislativeUnitId===a.legislativeUnitId&&u.historicalHouseholdVillageCode===a.mapId&&map[id]===a.mapId&&same(refs[key],a)&&v?.nameOfficial===a.name&&v.townCode===a.townCode&&old?.[0]===a.name&&old?.[1]===a.townCode&&original.counties[s.countyCode]?.added[a.legislativeUnitId]===a.mapId&&t?.snapshotHashes&&Object.keys(t.snapshotHashes).length===13&&t.rows[a.mapId]?.name===a.name&&!t.undecodable.includes(a.mapId)&&march.length===Object.keys(t.rows).length&&march.every(x=>x.unitType==='village')&&new Set(march.map(x=>x.nameOfficial)).size===march.length&&readable.every(name=>march.some(x=>x.nameOfficial===name)),id,'bracketed_roster_exact_historical_reference');
   }
  }
 }

 if(add){
  const hash=require('node:crypto').createHash;
  const loadPinned=(file,sha)=>{const raw=fs.readFileSync(path.resolve(__dirname,'..',file));if(hash('sha256').update(raw).digest('hex')!==sha)throw Error('2004 Wanli/Zhongpu source hash mismatch');return raw;};
  const r=JSON.parse(loadPinned(addSpec.sourceRoster,addSpec.sourceRosterProofSHA256)),i=JSON.parse(zlib.gunzipSync(loadPinned(addSpec.sourceLegislativeIndex,addSpec.sourceLegislativeIndexSHA256)));
  const byId=new Map(s.units.map(u=>[u.id,u]));
  ok(addSpec.exactElectionDayBoundary===false&&addSpec.sourceElection===s.electionDate&&addSpec.tallyBasis===s.tallyBasis&&Object.keys(extra).length===(s.countyCode==='10001'?9:20)&&add.mapsBefore===Object.keys(mp.refs).length&&add.mapsAfter===Object.keys(map).length-Object.keys(broadRefs).length&&Object.keys(extra).every(k=>!Object.hasOwn(mp.refs,k)),s.county,'wanli_zhongpu_reference_scope');
  for(const [id,a] of Object.entries(add.added)){
   const u=byId.get(id),d=decUnits.get(a.legislativeUnitId),e=u?.northTaipeiOriginalEvidence||u?.remaining2004OriginalEvidence,t=r.towns[a.townCode],old=i[s.countyCode]?.[a.legislativeUnitId],whole=s.units.filter(x=>x.townCode===a.townCode);
   const names=new Set(whole.map(x=>x.nameOfficial));
   ok(!!u&&u.unitType==='village'&&u.sourceCode===null&&u.verification==='source_and_parent_reconciled'&&u.sourceGrain==='official_aggregate_village_record'&&e?.nccuName===a.name&&e.decRosterId===a.legislativeUnitId&&d?.nameOfficial===a.name&&d?.townCode===a.townCode&&d?.townOfficial===a.townOfficial&&d?.historicalHouseholdVillageCode===a.mapId&&old?.[0]===a.name&&old?.[1]===a.townCode&&r.counties[s.countyCode]?.added[a.legislativeUnitId]===a.mapId&&t?.snapshotHashes?.length===13&&t.rows[a.mapId]?.name===a.name&&!t.undecodable.includes(a.mapId)&&Object.keys(t.rows).length===whole.length&&names.size===whole.length&&whole.every(x=>x.unitType==='village')&&Object.entries(t.rows).filter(([k])=>!t.undecodable.includes(k)).every(([,v])=>names.has(v.name)),id,'wanli_zhongpu_original_reference');
  }
 }
 if(broad){
  const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
  let raw=fs.readFileSync(path.resolve(__dirname,'..',broad.decFile));if(broad.decFile==='assets/village-elections/2004-legislative-regional/10013.json'&&broad.decSHA256==='5158bb15cd2300007da71f1138282298c9c3b9870d675a9efadc938bbf3a8022'&&hash(raw)==='7584e6f6ab3c0f7c04df1076ff2cf2d0a0bc6efafe9fd2b8ee385ef3b1a06abe'){const at=raw.lastIndexOf(Buffer.from(',"pingtungEarlyWayaoReference":'));if(at<0)throw Error('2004 exact Pingtung supplement missing');raw=Buffer.concat([raw.subarray(0,at),Buffer.from('}\n')]);}raw=restoreWestNorthDecemberSourceBytes(broad.decFile,raw,broad.decSHA256);raw=restoreChiayi0405DecemberSourceBytes(broad.decFile,raw,broad.decSHA256);if(hash(raw)!==broad.decSHA256)throw Error('2004 broad RIS exact December source digest');
  const uids=new Map(s.units.map(u=>[u.id,u]));
  ok(broadSpec.exactElectionDayBoundary===false&&broadSpec.sourceElection===s.electionDate&&broadSpec.tallyBasis===s.tallyBasis&&broadSpec.sourcePins.length===13&&Object.keys(broadSpec.towns).length===55&&Object.values(broadSpec.counties).reduce((n,x)=>n+Object.keys(x.added).length,0)===672&&broad.mapsBefore===Object.keys(mp.refs).length+Object.keys(extra).length&&broad.mapsAfter===Object.keys(map).length&&Object.keys(broadRefs).every(k=>!Object.hasOwn(mp.refs,k)&&!Object.hasOwn(extra,k)),s.county,'broad_ris_reference_scope');
  for(const [id,a] of Object.entries(broad.added)){
   const u=uids.get(id),v=decUnits.get(a.legislativeUnitId),t=broadSpec.towns[a.townCode],whole=s.units.filter(x=>x.townCode===a.townCode),names=new Set(whole.map(x=>x.nameOfficial));
   const rawHash=t&&hash(Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(t.rows).sort(([k],[j])=>k.localeCompare(j)).map(([k,v])=>[k,v.rawHex])))));
   ok(!!u&&u.unitType==='village'&&u.sourceCode===null&&u.nameOfficial===a.name&&u.townCode===a.townCode&&u.townOfficial===a.townOfficial&&u.verification==='source_and_parent_reconciled'&&v?.unitType==='village'&&v?.nameOfficial===a.name&&v?.townCode===a.townCode&&norm(v?.townOfficial)===norm(a.townOfficial)&&v?.historicalHouseholdVillageCode===a.mapId&&dec?.historicalReferenceScope?.unitCodes?.[v.id]===a.mapId&&t?.snapshotHashes.length===13&&t.snapshotHashes.every((x,i)=>x[0]===broadSpec.sourcePins[i][0]&&x[1]===rawHash)&&t.rows[a.mapId]?.name===a.name&&!t.undecodable.includes(a.mapId)&&Object.keys(t.rows).length===whole.length&&names.size===whole.length&&whole.every(x=>x.unitType==='village')&&Object.entries(t.rows).filter(([k])=>!t.undecodable.includes(k)).every(([,v])=>names.has(v.name)),id,'broad_ris_bracketed_reference');
  }
 }
 const neihuProof=s.countyCode==='63000'?read('reports/research-handoffs/20261223-president2004-neihu-roster-adjudication/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==proof.neihuRosterAdjudication.sourceSHA256)throw Error('Neihu proof source hash mismatch');return JSON.parse(b)}):null;
 const nextYearUnits=neihuProof?new Map(read('assets/village-elections/2005-national-assembly-party/63000.json',p=>JSON.parse(fs.readFileSync(p))).units.map(u=>[u.id,u])):new Map();
 const northProof=s.countyCode==='10001'?read('reports/research-handoffs/20261223-2004-north-taipei-original-town-reconciliation/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==proof.northTaipeiOriginalTownAdjudication.sha256)throw Error('North Taipei original proof hash mismatch');return JSON.parse(b)}):null;
 const northRows=new Map(Object.values(northProof?.towns||{}).flatMap(x=>x.good).map(r=>[r.townCode.slice(-3)+':'+r.code,r]));
 if(northProof){const u=s.units.filter(u=>u.northTaipeiOriginalEvidence),g=u.filter(u=>u.unitType!=='village');
  ok(northRows.size===208&&u.length===208&&g.length===2&&g.some(u=>u.originalReportingCode==='0852'&&u.unitType==='unresolved')&&g.some(u=>u.originalReportingCode==='0853'&&u.unitType==='combined')&&s.coverage.status==='partial'&&s.coverage.excludedOriginalUnits===0&&s.coverage.remainingTowns.join(',')==='五股鄉'&&same(northProof.wuguOriginalScope.aggregateNccuAndTV,{votes:[1322,1182],stats:[3220,2545,2504,41]}),s.county,'north_taipei_whole_original_scope');
 }
 if(s.countyCode==='10020'&&s.chiayi2004HistoricalReferenceSupplement){
  const a=s.chiayi2004HistoricalReferenceSupplement,cp=read('reports/research-handoffs/20261223-2004-chiayi-stable-reference/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Chiayi 2004 reference proof hash mismatch');return JSON.parse(b)});
  const rows=new Map(s.units.map(u=>[u.id,u])),held=Object.keys(cp.held),links=a.unitCodes;
  ok(cp.exactElectionDayBoundary===false&&Object.keys(cp.matches).length===100&&held.length===8&&Object.keys(links).length===100&&same(a.unresolvedRosterNames,cp.rosterMissingIn2004Original)&&held.every(id=>rows.has(id)&&!Object.hasOwn(links,id)),s.county,'chiayi_2004_historical_reference_scope');
  for(const [id,v]of Object.entries(cp.matches)){const u=rows.get(id);ok(links[id]===v.mapId&&u?.nameOfficial===v.nameOfficial&&u.townCode===v.townCode&&u.townOfficial===v.townOfficial&&u.unitType==='village',id,'chiayi_2004_historical_reference_match');}
 }
 const multiSpec=proof.multiTownOriginalAdjudication;
 const multi=multiSpec&&['10009','10012','09020'].includes(s.countyCode)?read(multiSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==multiSpec.sha256)throw Error('multi town original proof hash mismatch');return JSON.parse(b)}).scopes[s.countyCode]:null;
 const multiRows=new Map((multi?.good||[]).map(r=>[r.code,r]));
 if(multi){const u=s.units.filter(u=>u.multiTownOriginalEvidence);ok(u.length===multiRows.size&&multiRows.size===(s.countyCode==='10009'?12:s.countyCode==='10012'?13:2)&&multi.held.length===(s.countyCode==='10012'?2:0)&&multi.held.every(r=>r.name==='葉厝村'&&['0293','0296'].includes(r.code)&&!s.units.some(u=>u.townOfficial===multi.town&&u.originalReportingCode===r.code)),s.county,'multi_town_held_scope');}
 const pcSpec=proof.pengChiayiOriginalAdjudication;
 const pc=pcSpec&&['10016','10020'].includes(s.countyCode)?read(pcSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==pcSpec.sha256)throw Error('Penghu Chiayi original proof hash mismatch');return JSON.parse(b)}).scopes:null;
 const pcScopes=Object.values(pc||{}).filter(x=>Object.hasOwn(pc,s.countyCode+':'+x.town));
 const pcRows=new Map(pcScopes.flatMap(x=>x.good.map(r=>[x.town+':'+r.code,r])));
 if(pc){const u=s.units.filter(u=>u.pengChiayiOriginalEvidence);ok(u.length===pcRows.size&&pcRows.size===(s.countyCode==='10016'?46:53)&&pcScopes.length===(s.countyCode==='10016'?3:1)&&pcScopes.every(x=>x.held.length===0),s.county,'peng_chiayi_full_original_scope');}
 const nttSpec=proof.nantouTainanTaitungOriginalAdjudication;
 const ntt=nttSpec&&['10008','10011','10014'].includes(s.countyCode)?read(nttSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==nttSpec.sha256)throw Error('Nantou Tainan Taitung original proof hash mismatch');return JSON.parse(b)}).scopes:null;
 const nttScopes=Object.values(ntt||{}).filter(x=>Object.hasOwn(ntt,s.countyCode+':'+x.town));
 const nttRows=new Map(nttScopes.flatMap(x=>x.good.map(r=>[x.town+':'+r.code,r])));
 if(ntt){const u=s.units.filter(u=>u.nantouTainanTaitungOriginalEvidence);ok(u.length===nttRows.size&&nttRows.size===({'10008':47,'10011':28,'10014':11})[s.countyCode]&&nttScopes.every(x=>x.held.length===0),s.county,'ntt_full_original_scope');}
 const gpSpec=proof.originalGroupTableAdjudication;
 const gp=gpSpec&&['10008','10011','10013','10014','10015'].includes(s.countyCode)?read(gpSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==gpSpec.sha256)throw Error('Original group table proof hash mismatch');return JSON.parse(b)}):null;
 const gpScopes=Object.values(gp?.scopes||{}).filter(x=>Object.hasOwn(gp.scopes,s.countyCode+':'+x.town));
 const gpRows=new Map(gpScopes.flatMap(x=>x.groups.map(r=>[x.town+':'+r.code,r])));
 if(gp){
  ok(same(gp.parentProofSha256,[proof.nttPartialOriginalAdjudication.sha256,proof.remaining2004OriginalAdjudication.sha256])&&s.units.filter(u=>u.groupOriginalEvidence).length===gpRows.size&&gpRows.size===({'10008':5,'10011':4,'10013':12,'10014':6,'10015':4})[s.countyCode],s.county,'original_group_table_proof');
  for(const x of gpScopes){
   const memberNames=new Set(x.groups.filter(r=>r.unitType==='combined').flatMap(r=>r.originalVillageMembers));
   for(const r of x.groups){
    const group=x.groups.filter(a=>r.aggregationCodes.includes(a.code));
    const sums=k=>group.reduce((a,b)=>a.map((v,i)=>v+b[k][i]),Array(r[k].length).fill(0));
    ok(group.length===r.aggregationCodes.length&&group.every(a=>a.nccuAggregationLabel===r.nccuAggregationLabel&&same(a.aggregationCodes,r.aggregationCodes))&&same(sums('votes'),r.nccuAggregateVotes)&&same(sums('stats'),r.nccuAggregateStats)&&same(r.originalVillageMembers,r.name.split('、'))&&(r.unitType==='combined'?r.originalVillageMembers.length>1:r.unitType==='unresolved'&&r.originalVillageMembers.length===1&&memberNames.has(r.name)),x.town+':'+r.code,'original_group_aggregation');
   }
  }
 }
 const heldNotAdmitted=(x,r)=>!gpRows.has(x.town+':'+r.code);
 const npSpec=proof.nttPartialOriginalAdjudication;
 const np=npSpec&&['10008','10011','10014'].includes(s.countyCode)?read(npSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==npSpec.sha256)throw Error('NTT partial proof hash mismatch');return JSON.parse(b)}).scopes:null;
 const npScopes=Object.values(np||{}).filter(x=>Object.hasOwn(np,s.countyCode+':'+x.town));
 const npRows=new Map(npScopes.flatMap(x=>x.good.map(r=>[x.town+':'+r.code,r])));
 if(np){const u=s.units.filter(u=>u.nttPartialOriginalEvidence);
  ok(u.length===npRows.size&&npRows.size===({'10008':31,'10011':9,'10014':10})[s.countyCode]&&s.coverage.status==='partial'&&npScopes.every(x=>s.coverage.remainingTowns.includes(x.town)&&x.held.length>0&&x.held.every(r=>!s.units.some(u=>u.townOfficial===x.town&&u.originalReportingCode===r.code&&(heldNotAdmitted(x,r)||u.unitType==='village')))&&x.good.every(r=>!x.held.some(h=>h.name.split('、').includes(r.name)))),s.county,'ntt_partial_original_scope');
 }
 const remSpec=proof.remaining2004OriginalAdjudication;
 const rem=remSpec&&['64000','10010','10013','10015','10018'].includes(s.countyCode)?read(remSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==remSpec.sha256)throw Error('Five county original proof hash mismatch');return JSON.parse(b)}).scopes:null;
 const remScopes=Object.values(rem||{}).filter(x=>Object.hasOwn(rem,s.countyCode+':'+x.town));
 const remRows=new Map(remScopes.flatMap(x=>x.good.map(r=>[x.town+':'+r.code,r])));
 if(rem){const u=s.units.filter(u=>u.remaining2004OriginalEvidence);
  ok(u.length===remRows.size&&remRows.size===({'64000':43,'10010':56,'10013':60,'10015':69,'10018':50})[s.countyCode]&&s.coverage.status==='partial'&&remScopes.every(x=>s.coverage.remainingTowns.includes(x.town)===(x.held.length>0)&&x.held.every(r=>!s.units.some(u=>u.townOfficial===x.town&&u.originalReportingCode===r.code&&(heldNotAdmitted(x,r)||u.unitType==='village')))&&x.good.every(r=>!x.held.some(h=>h.name.split('、').includes(r.name)))),s.county,'remaining_original_scope');
 }
 const smSpec=proof.nttMapSupplementAdjudication;
 const sm=smSpec&&['10011','10014'].includes(s.countyCode)?read(smSpec.proofFile,p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==smSpec.sha256)throw Error('NTT historical reference supplement hash mismatch');return JSON.parse(b)}).scopes[s.countyCode]:null;
 if(sm){const rr=new Map(s.units.map(u=>[u.id,u]));
  ok(Object.keys(sm.matches).length===(s.countyCode==='10011'?26:4)&&sm.held.length===2&&sm.held.every(n=>s.units.filter(u=>u.townOfficial===sm.town&&u.nameOfficial===n).every(u=>!Object.hasOwn(map,u.id)))&&s.units.filter(u=>u.nttMapSupplementEvidence).length===Object.keys(sm.matches).length,s.county,'ntt_map_supplement_scope');
  for(const [id,r] of Object.entries(sm.matches)){const u=rr.get(id),d=decUnits.get(r.decRosterId);ok(u?.unitType==='village'&&u.nameOfficial===r.name&&u.townOfficial===r.townOfficial&&u.townCode===r.townCode&&d?.nameOfficial===r.name&&d?.townCode===r.townCode&&same(u.votes.map(v=>v[1]),r.votes)&&map[id]===r.mapId&&same(u.nttMapSupplementEvidence,{mapId:r.mapId,decRosterId:r.decRosterId,referenceOnly:true})&&r.referenceOnly===true,id,'ntt_map_supplement_match');}
 }
 const westProof=s.countyCode==='10019'?read('reports/research-handoffs/20261223-2004-taichung-west-partial/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==proof.taichungWestPartialAdjudication.sha256)throw Error('West partial original proof source hash mismatch');return JSON.parse(b)}):null;
 if(westProof){
  const codes=['0039','0050'],h=westProof.held,values=r=>[...r.votes,...r.stats];
  ok(Object.keys(westProof.admitted).length===23&&same(Object.keys(h),codes)&&codes.every(k=>h[k].name==='吉龍里'&&h[k].code===k&&h[k].townCode==='10019040'&&decUnits.get(h[k].decRosterId)?.nameOfficial==='吉龍里'&&decUnits.get(h[k].decRosterId)?.originalReportingCode===k)&&same(codes.map(k=>values(h[k])).reduce((a,b)=>a.map((v,i)=>v+b[i]),[0,0,0,0,0,0]),westProof.heldCombined)&&same(westProof.heldCombined,[3001,3510,8239,6632,6511,121])&&same(westProof.fullTown,[31775,33079,81959,65942,64854,1088])&&codes.every(k=>!s.units.some(u=>u.townCode==='10019040'&&u.originalReportingCode===k))&&s.coverage.status==='partial'&&s.coverage.excludedOriginalUnits===2,s.county,'west_partial_held_original_scope');
 }

 for(const u of s.units){
  const key=u.id.split(':').slice(-2).join(':'),r=q.rows[key],ref=refs[key],scope=u.id;
  if(!r||seen.has(key)){ok(false,scope,'original_village_scope');continue;}seen.add(key);
  const [o,d,l]=r.archiveCode;
  const expectedId=s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+key;
  ok(u.id===expectedId&&u.originalReportingKey===expectedId&&u.originalReportingCode===r.key[1]&&u.archiveReportingKey===o.slice(0,2)+':'+o.slice(2)+':00:'+d+':'+l&&u.profileArchiveReportingKey===r.profileArchiveCode.join(':')&&u.countyCode===s.countyCode&&u.county===q.county&&u.unitType===(r.unitType||'village')&&u.sourceCode===null&&u.tallyBasis===s.tallyBasis&&u.nameOfficial===r.name&&u.town===r.town&&norm(u.townOfficial)===norm(r.townOfficial)&&u.contestId===con.contest_id,scope,'original_village_scope');
  ok(same(u.nccuNameVariant??null,proof.orthographyAdjudications[s.countyCode+':'+key]??null),scope,'nccu_orthographic_evidence');
  if(r.originalCECName!==undefined){const evidence=neihuProof?.rows[key],a=u.neihuRosterAdjudication,other=decUnits.get(r.sameYearRosterUnitId),next=nextYearUnits.get(r.nextYearRosterUnitId),expected={originalCECName:r.originalCECName,sameYearRosterUnitId:r.sameYearRosterUnitId,sameYearRosterCode:r.sameYearRosterCode,nextYearRosterUnitId:r.nextYearRosterUnitId,nextYearRosterCode:r.nextYearRosterCode,nccuName:r.nccuName,codeOffset:r.codeOffset,originalNameAdjudicated:r.originalNameAdjudicated};
   ok(same(evidence,r)&&same(a,expected)&&u.townCode==='63000100'&&r.nccuName===r.name&&other?.nameOfficial===r.name&&next?.nameOfficial===r.name&&other?.townCode===u.townCode&&next?.townCode===u.townCode&&other?.originalReportingCode===r.sameYearRosterCode&&next?.originalReportingCode===r.nextYearRosterCode&&Number(u.originalReportingCode)-Number(r.sameYearRosterCode)===160&&Number(u.originalReportingCode)-Number(r.nextYearRosterCode)===160&&r.originalNameAdjudicated===(r.originalCECName!==r.name),scope,'neihu_original_label_roster_adjudication');
  }
  if(s.countyCode==='10006'&&key==='120:0289'){
   const a=u.archiveTownCodeAdjudication,expected={originalVoteArchiveTownCode:'015',originalProfileArchiveTownCode:'014',officialTown:'石岡鄉',sameYearLegislativeUnitId:'03:006:01:014:0289',decision:'官方直接票表、投票统计、政大及同年原区里名册指向同乡；固定电子票表与名录错误挂接乡，其原码保留；两乡父项精确闭合。'};
   ok(same(a,expected)&&r.archiveCode[1]==='015'&&r.profileArchiveCode[1]==='014'&&u.townOfficial==='石岡鄉'&&decUnits.get(expected.sameYearLegislativeUnitId)?.nameOfficial==='和盛村',scope,'original_archive_parent_adjudication');
  }else if(u.archiveTownCodeAdjudication!==undefined)ok(false,scope,'unexpected_archive_parent_adjudication');
  if(northRows.has(key)){
   const z=northRows.get(key),d=decUnits.get(z.decRosterId),e=u.northTaipeiOriginalEvidence;
   const group=z.type&&z.type!=='village',expected={decRosterId:z.decRosterId,decRosterCode:z.decRosterCode,directTownKey:z.directTownKey,archiveTownCode:z.archiveTownCode,profileArchiveTownCode:z.profileArchiveTownCode,nccuName:z.nccuName,originalStationCode:z.originalStationCode??null};
   const groupOK=z.code==='0852'?u.unitType==='unresolved'&&same(u.originalVillageMembers,['五股村'])&&same(z.votes,[606,575])&&same(z.stats,[1610,1206,1181,25]):z.code==='0853'?u.unitType==='combined'&&same(u.originalVillageMembers,['陸一村','五股村'])&&same(z.votes,[716,607])&&same(z.stats,[1610,1339,1323,16]):false;
   ok(same(e,expected)&&z.name===u.nameOfficial&&z.townCode===u.townCode&&z.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&(!group?d?.nameOfficial===z.name&&d?.originalReportingCode===z.decRosterCode&&d?.townCode===z.townCode:groupOK&&!Object.hasOwn(map,u.id)&&u.sourceScopeNote===z.originalScope),scope,'north_taipei_independent_geographic_evidence');
  }else if(u.northTaipeiOriginalEvidence!==undefined)ok(false,scope,'unexpected_north_taipei_evidence');
  if(westProof&&u.townCode==='10019040'){
   const z=westProof.admitted[u.originalReportingCode],d=decUnits.get(z?.decRosterId),e=u.westPartialOriginalEvidence;
   ok(!!z&&d?.nameOfficial===z.name&&d?.originalReportingCode===z.code&&d?.townCode===z.townCode&&z.name===u.nameOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.archiveCode,r.archiveCode)&&same(z.profileArchiveCode,r.profileArchiveCode)&&same(e,{decRosterId:z.decRosterId,nccuExact:true,sameOriginalTown:true,sourceArchiveParent:z.archiveCode[1],sourceProfileParent:z.profileArchiveCode[1]}),scope,'west_partial_independent_roster');
  }
  if(multi&&u.townOfficial===multi.town){
   const z=multiRows.get(u.originalReportingCode),d=decUnits.get(z?.decRosterId),e=u.multiTownOriginalEvidence;
   ok(!!z&&same(e,{decRosterId:z.decRosterId,nccuName:z.nccuName,nccuStats:z.nccuStats})&&z.name===u.nameOfficial&&d?.nameOfficial===z.nccuName&&d?.townCode===u.townCode&&d?.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.tvRows.map(x=>x[1]),r.votes)&&z.nccuStats.every((v,i)=>v===r.stats[i]||(s.countyCode==='09020'&&i===3&&v===null&&r.stats[i]===0)),scope,'multi_town_independent_roster_and_statistics');
  }else if(u.multiTownOriginalEvidence!==undefined)ok(false,scope,'unexpected_multi_town_evidence');
  if(pcRows.has(u.townOfficial+':'+u.originalReportingCode)){
   const z=pcRows.get(u.townOfficial+':'+u.originalReportingCode),d=decUnits.get(z.decRosterId),e=u.pengChiayiOriginalEvidence;
   ok(same(e,{decRosterId:z.decRosterId,nccuName:z.nccuName,nccuStats:z.nccuStats})&&z.name===u.nameOfficial&&d?.nameOfficial===z.nccuName&&d?.townCode===u.townCode&&d?.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.tvRows.map(x=>x[1]),r.votes)&&z.nccuStats.every((v,i)=>v===r.stats[i]||(i===3&&v===null&&r.stats[i]===0))&&(!z.penghuSupplementMapId||s.penghuHistoricReferenceSupplement?.unitCodes?.[u.id]===z.penghuSupplementMapId),scope,'peng_chiayi_independent_roster_and_statistics');
  }else if(u.pengChiayiOriginalEvidence!==undefined)ok(false,scope,'unexpected_peng_chiayi_evidence');
  if(nttRows.has(u.townOfficial+':'+u.originalReportingCode)){
   const z=nttRows.get(u.townOfficial+':'+u.originalReportingCode),d=decUnits.get(z.decRosterId),e=u.nantouTainanTaitungOriginalEvidence;
   ok(same(e,{decRosterId:z.decRosterId,decRosterName:z.decRosterName,nccuName:z.nccuName,nccuStats:z.nccuStats})&&z.name===u.nameOfficial&&d?.nameOfficial===z.decRosterName&&d?.townCode===u.townCode&&d?.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.tvRows.map(x=>x[1]),r.votes)&&z.nccuStats.every((v,i)=>v===r.stats[i]||(i===3&&v===null&&r.stats[i]===0))&&(!z.mapId||map[u.id]===z.mapId)&& (z.nccuName===z.name||!Object.hasOwn(map,u.id)),scope,'ntt_independent_roster_and_statistics');
  }else if(u.nantouTainanTaitungOriginalEvidence!==undefined)ok(false,scope,'unexpected_ntt_evidence');
  if(npRows.has(u.townOfficial+':'+u.originalReportingCode)){
   const z=npRows.get(u.townOfficial+':'+u.originalReportingCode),d=decUnits.get(z.decRosterId),e=u.nttPartialOriginalEvidence;
   ok(same(e,{decRosterId:z.decRosterId,decRosterName:z.decRosterName,nccuName:z.nccuName,nccuStats:z.nccuStats})&&u.nameOfficial===z.name&&d?.nameOfficial===z.decRosterName&&d?.townCode===u.townCode&&d?.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.tvRows.map(x=>x[1]),r.votes)&&z.nccuStats.every((v,i)=>v===r.stats[i]||(i===3&&v===null&&r.stats[i]===0))&&same(Object.values(z.nccuVotes),r.votes)&&z.nccuName===z.name,scope,'ntt_partial_original_evidence');
  }else if(u.nttPartialOriginalEvidence!==undefined)ok(false,scope,'unexpected_ntt_partial_evidence');
  if(remRows.has(u.townOfficial+':'+u.originalReportingCode)){
   const z=remRows.get(u.townOfficial+':'+u.originalReportingCode),d=decUnits.get(z.decRosterId),e=u.remaining2004OriginalEvidence;
   ok(same(e,{decRosterId:z.decRosterId,decRosterName:z.decRosterName,nccuName:z.nccuName,nccuStats:z.nccuStats})&&u.nameOfficial===z.name&&d?.nameOfficial===z.decRosterName&&d?.townCode===u.townCode&&d?.townOfficial===u.townOfficial&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&same(z.tvRows.map(x=>x[1]),r.votes)&&z.nccuStats.every((v,i)=>v===r.stats[i]||(i===3&&v===null&&r.stats[i]===0))&&same(Object.values(z.nccuVotes),r.votes)&&(z.nccuName===z.name||(d?.originalReportingCode===z.code&&!Object.hasOwn(map,u.id)&&z.mapId===null)),scope,'remaining_original_evidence');
  }else if(u.remaining2004OriginalEvidence!==undefined)ok(false,scope,'unexpected_remaining_original_evidence');
  if(gpRows.has(u.townOfficial+':'+u.originalReportingCode)){
   const z=gpRows.get(u.townOfficial+':'+u.originalReportingCode),x=[...npScopes,...remScopes].find(x=>x.town===u.townOfficial),h=x?.held.find(r=>r.code===z.code);
   ok(!!h&&same(h.votes,z.votes)&&same(h.stats,z.stats)&&h.name===z.name&&same(z.tvRows.map(x=>x[1]),r.votes)&&same(z.votes,r.votes)&&same(z.stats,r.stats)&&u.unitType===z.unitType&&u.nameOfficial===z.name&&same(u.originalVillageMembers,z.originalVillageMembers)&&u.originalReportingName===z.name&&u.sourceGrain==='official_original_reporting_group'&&!Object.hasOwn(map,u.id)&&same(u.groupOriginalEvidence,{nccuAggregationLabel:z.nccuAggregationLabel,aggregationCodes:z.aggregationCodes,nccuAggregateVotes:z.nccuAggregateVotes,nccuAggregateStats:z.nccuAggregateStats}),scope,'original_group_table_row');
  }else if(u.groupOriginalEvidence!==undefined)ok(false,scope,'unexpected_original_group_table_row');
  ok(expectedStats.every((k,i)=>u.statistics[k]===r.stats[i]),scope,'original_statistics');
  ok(same(u.votes,ca.map((c,i)=>[c.candidacy_id,r.votes[i]])),scope,'original_votes');
  if(ref){
   const v=decUnits.get(ref.legislativeUnitId);
   ok(map[u.id]===ref.mapId&&u.historicalHouseholdVillageCode===ref.mapId&&u.sameYearLegislativeUnitId===ref.legislativeUnitId&&u.townCode===ref.townCode&&u.nameOfficial===ref.name&&v?.nameOfficial===ref.name&&v?.townCode===ref.townCode&&norm(v?.townOfficial)===norm(ref.townOfficial)&&ref.oldReportingCode===r.archiveCode[2],scope,'same_year_historical_reference');matches.set(u.id,ref.mapId);
  }else ok(!Object.hasOwn(map,u.id)&&!u.historicalHouseholdVillageCode&&!u.sameYearLegislativeUnitId,scope,'unmapped_scope');
  if(!towns.has(u.town))towns.set(u.town,[]);towns.get(u.town).push(u);
 }
 ok(seen.size===Object.keys(q.rows).length&&towns.size===q.acceptedTownCount&&same(Object.entries(map).sort(),[...matches].sort()),s.county,'complete_admitted_scope');
 for(const [town,units] of towns){
  const p=H.townProfiles.find(r=>r.county===s.county&&r.town===town), rows=H.rows.filter(r=>r.type==='president'&&r.county===s.county&&r.level==='town'&&r.town===town);
  const votes=Object.fromEntries(rows.map(r=>[r.number,r.votes]));
  // A partial village intake is reconciled against the independently retained
  // two unresolved original rows; they stay out of production units and maps.
  let auditUnits=units;
  if(westProof&&town==='西区'){
   ok(units.length===23&&units.every(u=>Object.hasOwn(westProof.admitted,u.originalReportingCode)),town,'west_partial_admitted_coverage');
   auditUnits=[...units,...Object.values(westProof.held).map(r=>({statistics:Object.fromEntries(expectedStats.map((k,i)=>[k,r.stats[i]])),votes:ca.map((c,i)=>[c.candidacy_id,r.votes[i]])}))];
  }
  if(multi&&units[0]?.townOfficial===multi.town){
   auditUnits=[...units,...multi.held.map(r=>({statistics:Object.fromEntries(expectedStats.map((k,i)=>[k,r.stats[i]])),votes:ca.map((c,i)=>[c.candidacy_id,r.votes[i]])}))];
   ok(units.length===multiRows.size&&same(multi.parent,[votes[1],votes[2],p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]),town,'multi_town_original_parent');
  }
  const pcTown=pcScopes.find(x=>x.town===units[0]?.townOfficial);
  if(pcTown)ok(units.length===pcTown.good.length&&same(pcTown.parent,[votes[1],votes[2],p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]),town,'peng_chiayi_original_parent');
  const nttTown=nttScopes.find(x=>x.town===units[0]?.townOfficial);
  if(nttTown)ok(units.length===nttTown.good.length&&same(nttTown.parent,[votes[1],votes[2],p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]),town,'ntt_original_parent');
  const npTown=npScopes.find(x=>x.town===units[0]?.townOfficial);
  if(npTown){
   ok(units.filter(u=>!u.groupOriginalEvidence).length===npTown.good.length&&same(npTown.parent,[votes[1],votes[2],p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]),town,'ntt_partial_original_parent');
   auditUnits=[...units,...npTown.held.filter(r=>heldNotAdmitted(npTown,r)).map(r=>({statistics:Object.fromEntries(expectedStats.map((k,i)=>[k,r.stats[i]])),votes:ca.map((c,i)=>[c.candidacy_id,r.votes[i]])}))];
  }
  const remTown=remScopes.find(x=>x.town===units[0]?.townOfficial);
  if(remTown){
   ok(units.filter(u=>!u.groupOriginalEvidence).length===remTown.good.length&&same(remTown.parent,[votes[1],votes[2],p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes]),town,'remaining_original_parent');
   auditUnits=[...units,...remTown.held.filter(r=>heldNotAdmitted(remTown,r)).map(r=>({statistics:Object.fromEntries(expectedStats.map((k,i)=>[k,r.stats[i]])),votes:ca.map((c,i)=>[c.candidacy_id,r.votes[i]])}))];
  }
  const result=compare(auditUnits,new Map(ca.map(c=>[c.candidacy_id,c.ballot_number])),p,votes);
  checks+=result.checks;issues.push(...result.issues.map(i=>({scope:town,...i})));
 }
 if(neihuProof||northProof){
  const rows=H.rows.filter(t=>t.type==='president'&&t.county===s.county&&t.level==='county'),result=compare(s.units,new Map(ca.map(c=>[c.candidacy_id,c.ballot_number])),con,Object.fromEntries(rows.map(t=>[t.number,t.votes])));
  checks+=result.checks;issues.push(...result.issues.map(i=>({scope:s.county,...i})));
 }
 return {checks,issues};
}

function reconcilePresident2004Lienchiang(s){
 const proof=read('reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/lienchiang-preflight.json',p=>JSON.parse(fs.readFileSync(p))),H=read('assets/history-president-2004.json',p=>JSON.parse(fs.readFileSync(p))),dec=read('assets/village-elections/2004-legislative-regional/09007.json',p=>JSON.parse(fs.readFileSync(p)));
 const issues=[];let checks=0;const ok=(a,scope,field)=>{if(a)checks++;else issues.push({scope,field,state:'conflict'});};const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const co='连江县',p=s.historicalReferenceScope||{},scope=s.county,towns=new Map();
 const con=H.contests.find(u=>u.county_name===co),ca=H.candidacies.filter(u=>u.contest_id===con.contest_id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
 ok(s.year===2004&&s.office==='president'&&s.ballot==='regional'&&s.electionDate==='2004-03-20'&&s.countyCode==='09007'&&s.county===co&&s.nature==='regular'&&s.tallyBasis==='initial_opening_2004_03_20'&&s.judicialRecountLowerLevelAvailable===false&&s.coverageScope==='matsu2004_2012_verified_whole_group_reference'&&s.mapRenderable===false&&s.units.length===8&&new Set(s.units.map(u=>u.id)).size===8,scope,'original_opening_scope');
 ok(s.candidates.length===2&&s.candidates.every((c,i)=>c.id===ca[i].candidacy_id&&c.number===ca[i].ballot_number&&c.nameOfficial===ca[i].candidate_name_official),scope,'candidate_roster');
 ok(s.coverage.includedOriginalUnits===8&&s.coverage.excludedOriginalUnits===0&&p.version==='atlas-segis-201101-2004-lienchiang-president-whole-group'&&p.date==='2011-01-01'&&Object.keys(p.unitCodes||{}).length===1&&Object.keys(p.combinedCodes||{}).length===6,scope,'whole_scope');
 const seen=new Set(),used=new Set(),expectedStats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 for(const u of s.units){
  const x=Object.values(proof.rows).find(x=>x.official.archiveCode[2]===u.originalReportingCode);if(!x||seen.has(u.originalReportingCode)){ok(false,u.id,'source_scope');continue;}seen.add(u.originalReportingCode);
  const r=x.official,[o,d,l]=r.archiveCode,id=o.slice(0,2)+':'+o.slice(2)+':00:'+d+':'+l,du=dec.units.find(v=>v.id===x.decLegislativeId),member=du?.historicalHouseholdMemberCodes||[du?.historicalHouseholdVillageCode];
  ok(u.id===id&&u.originalReportingKey===id&&u.archiveReportingKey===id&&u.profileArchiveReportingKey===r.profileArchiveCode.join(':')&&u.nameOfficial===r.name&&u.town===r.town&&u.townOfficial===r.townOfficial&&u.townCode===du?.townCode&&u.countyCode===s.countyCode&&u.county===co&&u.contestId===con.contest_id&&u.sourceCode===null&&u.tallyBasis===s.tallyBasis&&u.unitType===du?.unitType&&u.sameYearLegislativeUnitId===du?.id&&u.nccuOriginalLabel===x.nccuOriginalLabel&&same(u.referenceMemberNames,du?.referenceMemberNames)&&same(u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode],member),u.id,'whole_group_original_scope');
  ok(expectedStats.every((k,i)=>u.statistics[k]===r.stats[i]),u.id,'original_statistics');
  ok(same(u.votes,ca.map((c,i)=>[c.candidacy_id,r.votes[i]])),u.id,'original_votes');
  const ids=u.unitType==='village'?[p.unitCodes[u.id]]:p.combinedCodes[u.id]||[];
  ok(same(ids,x.mapIds)&&ids.every(i=>!used.has(i)),u.id,'whole_reference');ids.forEach(i=>used.add(i));
  if(!towns.has(u.town))towns.set(u.town,[]);towns.get(u.town).push(u);
 }
 ok(seen.size===8&&towns.size===4&&used.size===16,co,'whole_coverage');
 for(const [town,units] of [...towns.entries(),['',s.units]]){
  const parent=town?H.townProfiles.find(r=>r.county===co&&r.town===town):con,rows=H.rows.filter(r=>r.type==='president'&&r.county===co&&r.level===(town?'town':'county')&&r.town===town);
  const result=compare(units,new Map(ca.map(c=>[c.candidacy_id,c.ballot_number])),parent,Object.fromEntries(rows.map(r=>[r.number,r.votes])));checks+=result.checks;issues.push(...result.issues.map(i=>({scope:town||co,...i})));
 }
 return {checks,issues};
}

// Verify new map-only associations against the unmodified original source file,
 // both same-day ballot rows, and the independently replayed exact official roster.
function checkedKaohsiung2006RosterReference(s){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const proofSHA='2740f1c1177b3257ab798a09a4c3128ea569275aedac72627971a638276ede4b';
 const proof=read('reports/research-handoffs/20261224-kaohsiung2006-stable-roster-maps/proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Kaohsiung 2006 map supplement proof digest');return JSON.parse(b)});
 const p=proof.files[s.office],otherOffice=s.office==='mayor'?'council':'mayor',q=proof.files[otherOffice],m=s.kaohsiung2006RosterReference;
 const valid=(x,record)=>{if(!record||!x||!eq(x.kaohsiung2006RosterReference,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:record.mapRows}))return false;
  const raw={...x};delete raw.kaohsiung2006RosterReference;if(Object.hasOwn(raw,'file')){if(raw.file!==record.path)return false;delete raw.file;}return hash(JSON.stringify(raw)+'\n')===record.sourceSHA256;};
 if(s.year!==2006||s.electionDate!=='2006-12-09'||s.countyCode!=='64000'||s.office!=='mayor'&&s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||!valid(s,p))return false;
 const other=read(q.path,f=>JSON.parse(fs.readFileSync(f)));if(!valid(other,q))return false;
 const geo=read(proof.geometryPath,f=>{const b=fs.readFileSync(f);if(hash(b)!==proof.geometrySha256)throw Error('Kaohsiung 2006 geometry digest');return JSON.parse(b)});
 const features=new Map(geo.map(x=>[x.id,x])),own=new Map(s.units.map(x=>[x.id,x])),opposite=new Map(other.units.map(x=>[x.id,x])),used=new Set(),ids=new Set();
 if(proof.exactElectionDayBoundary!==false||proof.sourcePins.length!==13||proof.pairs.length!==89||Object.keys(p.mapRows).length!==89||Object.keys(q.mapRows).length!==89||Object.keys(s.historicalReferenceScope.unitCodes).length!==200)return false;
 for(const a of proof.pairs){const uid=s.office==='mayor'?a.mayorId:a.councilId,oid=s.office==='mayor'?a.councilId:a.mayorId,u=own.get(uid),v=opposite.get(oid),g=features.get(a.code),r=proof.usedTownRosters[a.townCode],printed=s.office==='mayor'?a.nameOfficial:a.councilPrintedName,op=s.office==='mayor'?a.councilPrintedName:a.nameOfficial;
  if(!u||!v||!g||!r||ids.has(uid)||used.has(a.code)||r.snapshotHashes.length!==13||new Set(r.snapshotHashes.map(x=>x[1])).size!==1||r.rows[a.code]?.name!==a.nameOfficial||
   u.unitType!=='village'||v.unitType!=='village'||u.sourceCode!==null||v.sourceCode!==null||u.townCode!==a.townCode||v.townCode!==a.townCode||u.nameOfficial!==printed||v.nameOfficial!==op||u.townOfficial!==v.townOfficial||u.countyCode!==s.countyCode||v.countyCode!==s.countyCode||
   a.councilPrintedName.replace(/ +$/,'')!==a.nameOfficial||g.nameOfficial!==a.nameOfficial||g.townId!==a.townCode||g.townOfficial!==u.townOfficial||!g.d||s.historicalReferenceScope.unitCodes[uid]||other.historicalReferenceScope.unitCodes[oid]||Object.values(s.historicalReferenceScope.unitCodes).includes(a.code)||Object.values(other.historicalReferenceScope.unitCodes).includes(a.code)||
   !eq(m.mapRows[uid],[a.code,a.townCode,u.townOfficial,printed,a.nameOfficial,oid])||!eq(q.mapRows[oid],[a.code,a.townCode,v.townOfficial,op,a.nameOfficial,uid]))return false;
  const mayor=s.office==='mayor'?u:v,council=s.office==='council'?u:v;if(mayor.archiveReportingKey[2]!==a.originalReportingCode||council.originalReportingCode!==a.originalReportingCode)return false;
  ids.add(uid);used.add(a.code);
 }
 return ids.size===89&&used.size===89;
}
// The original 2005 indigenous cohort and its old fixed scope index are untouched.
function checkedCouncil2005IndRosterReference(s){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const proofSHA='fed7e09a90cb808bc8b5e5bfdc0742c8b0cb0a048f48eb2fe3c59d02993497fe';
 const proof=read('reports/research-handoffs/20261224-2005-indigenous-same-day-map/proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('2005 indigenous map supplement proof digest');return JSON.parse(b)});
 const p=proof.files[s.ballot+'|'+s.countyCode],m=s.council2005IndRosterReference;
 if(!p||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.nature!=='regular'||s.coverageScope!=='council2005_indigenous_nccu_checked_towns'||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows}))return false;
 const raw={...s};delete raw.council2005IndRosterReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file;}
 if(hash(JSON.stringify(raw)+'\n')!==p.sourceSha256||Object.keys(s.historicalReferenceScope.unitCodes).length!==p.before||proof.sourcePins.length!==13||proof.exactElectionDayBoundary!==false)return false;
 const geo=read(p.geometryPath,f=>{const b=fs.readFileSync(f);if(hash(b)!==p.geometrySha256)throw Error('2005 indigenous geometry digest');return JSON.parse(b)});
 const byId=new Map(geo.map(x=>[x.id,x])),own=new Map(s.units.map(x=>[x.id,x])),used=new Set(Object.values(s.historicalReferenceScope.unitCodes));const originalRegionalSources=new Map();
 for(const [uid,r] of Object.entries(p.additions)){
  const u=own.get(uid),g=byId.get(r.mapId),t=proof.usedTownRosters[r.townCode],tp=p.towns[r.townCode];
  if(!u||!g||!t||!tp||t.snapshotHashes.length!==13||new Set(t.snapshotHashes.map(x=>x[1])).size!==1||!t.rawRowsHex[r.mapId]||t.officialRosterCount!==tp.rosterCount||u.unitType!=='village'||u.sourceCode!==null||u.historicalHouseholdVillageCode||u.originalCECRISTownCode!==r.townCode||u.townCode!==r.townCode||u.nameOfficial!==r.nameOfficial||!eq(u.statistics,r.statistics)||u.votes.length!==r.voteCells||s.historicalReferenceScope.unitCodes[uid]||used.has(r.mapId)||g.nameOfficial!==r.nameOfficial||g.townId!==r.townCode||g.townOfficial!==u.townOfficial||g.countyOfficial!==u.countyOfficial||!g.d||!eq(m.mapRows[uid],[r.mapId,r.townCode,u.townOfficial,r.nameOfficial]))return false;
  const names=s.units.filter(x=>x.townCode===r.townCode&&x.townOfficial===u.townOfficial).map(x=>x.nameOfficial).sort();
  if(names.length!==tp.rosterCount||new Set(names).size!==names.length||!r.matchingRows.length)return false;
  for(const a of r.matchingRows){
   const pin=tp.matchedSourceFiles.find(x=>x.path===a.path);if(!pin||a.mapId!==r.mapId)return false;
   let d=originalRegionalSources.get(pin.path);
   if(!d){
    const b=fs.readFileSync(path.resolve(__dirname,'..',pin.path));
    if(hash(b)===pin.sha256)d=JSON.parse(b);
    else {
     // The later Miaoli/Changhua regional batch adds reference-only geometry.
     // Reconstruct the older exact source only after verifying the new map proof.
     const current=JSON.parse(b),old=checkedMC2005CouncilProof(current)||checkedHS2005CouncilProof(current)||checkedPTTD2005Proof(current);
     if(!old||pin.path!=='assets/village-elections/2005-council-regional/'+current.countyCode+'.json'||!['10004','10005','10007','10013','10014'].includes(current.countyCode)||hash(JSON.stringify(old)+'\n')!==pin.sha256)throw Error('2005 same-day source digest');
     d=old;
    }
    originalRegionalSources.set(pin.path,d);
   }
   const v=d.units.find(x=>x.id===a.id),vs=d.units.filter(x=>x.townCode===r.townCode&&x.townOfficial===u.townOfficial);
   if(d.electionDate!==s.electionDate||d.countyCode!==s.countyCode||d.ballot!=='regional'||!v||v.unitType!=='village'||v.nameOfficial!==u.nameOfficial||v.townCode!==u.townCode||d.historicalReferenceScope?.unitCodes?.[a.id]!==r.mapId||vs.some(x=>x.unitType!=='village')||!eq(vs.map(x=>x.nameOfficial).sort(),names))return false;
  }
  used.add(r.mapId);
 }
 return Object.keys(p.additions).length===Object.keys(m.mapRows).length&&used.size===p.after;
}

function checkedTaoyuan2009RosterReference(s){
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const proofSHA='0df67787f67cf1c489f5615a9f3cfd6ad0ffcd95f8b71c275619a8eb9065402c';
 const q=read('reports/research-handoffs/20261224-taoyuan2009-roster-reference/proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Taoyuan 2009 proof digest');return JSON.parse(b)});
 const group=s.office+'-'+s.ballot,p=q.files[group],m=s.taoyuan2009RosterReference;
 const valid=(x,r)=>{if(!r||!x||!eq(x.taoyuan2009RosterReference,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:r.mapRows}))return false;
  const raw={...x};delete raw.taoyuan2009RosterReference;delete raw.taoyuan2009YangmeiReference;delete raw.taoyuan2009RuralReference;delete raw.taoyuan2009LongtanReference;if(Object.hasOwn(raw,'file')){if(raw.file!==r.path)return false;delete raw.file;}
  return hash(JSON.stringify(raw)+'\n')===r.sourceSHA256;};
 if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10003'||s.county!=='桃园县'||!valid(s,p)||Object.keys(s.historicalReferenceScope.unitCodes).length!==149||q.exactElectionDayBoundary!==false||q.sourcePins.length!==8||q.summary.strictReferences!==605||q.summary.physicalVillages!==121)return false;
 if(read(q.officialRosterArchive,f=>hash(fs.readFileSync(f)))!==q.officialRosterArchiveSHA256)return false;
 const readGeo=(path,digest)=>read(path,f=>{const b=fs.readFileSync(f);if(hash(b)!==digest)throw Error('Taoyuan 2009 dated geometry digest');return JSON.parse(b)});
 const o=readGeo(q.geometry.oldPath,q.geometry.oldSHA256),source=readGeo(q.geometry.sourcePath,q.geometry.sourceSHA256),extra=readGeo(q.geometry.extraPath,q.geometry.extraSHA256);
 const base=new Map(o.map(x=>[x.id,x])),sr=new Map(source.map(x=>[x.id,x])),es=new Map(extra.map(x=>[x.id,x]));
 const gp=read(q.geometry.sourceProof,f=>JSON.parse(fs.readFileSync(f))).counties['10003'];
 if(o.length!==149||source.length!==321||extra.length!==121||es.size!==121||gp.sourceSHA256!==q.geometry.sourceOriginalSHA256||gp.renderSHA256!==q.geometry.sourceSHA256||gp.exactElectionDayBoundary!==false||gp.referenceDate!=='2011-01')return false;
 if(o.some(x=>!sr.has(x.id)||x.d!==sr.get(x.id).d||!eq(x.box,sr.get(x.id).box)))return false;
 const shards=Object.fromEntries(Object.entries(q.files).map(([k,v])=>[k,k===group?s:read(v.path,f=>JSON.parse(fs.readFileSync(f)))]));
 if(Object.entries(shards).some(([k,x])=>!valid(x,q.files[k])))return false;
 for(const [tc,t] of Object.entries(q.towns)){
  const names=Object.values(t.oldRoster).sort();if(names.length!==(tc==='10003020'?81:46)||Object.keys(t.accepted).length!==(tc==='10003020'?77:44))return false;
  for(const x of Object.values(shards)){const us=x.units.filter(v=>v.townCode===tc);if(us.some(v=>v.unitType!=='village')||!eq(us.map(v=>v.nameOfficial).sort(),names))return false;}
 }
 const own=new Map(s.units.map(u=>[u.id,u])),used=new Set(Object.values(s.historicalReferenceScope.unitCodes));
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=own.get(uid),v=es.get(id),raw=sr.get(id),t=q.towns[tc],a=p.additions[uid],st=u?.statistics;
  if(!u||!v||!raw||!a||!t||t.accepted[id]!==name||t.oldRoster[id]!==name||Object.hasOwn(t.excludedParents,name)||u.unitType!=='village'||u.sourceCode!==null||u.countyCode!=='10003'||u.countyOfficial!=='桃園縣'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.verification!=='source_and_parent_reconciled'||!eq(st,a.statistics)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every(k=>Number.isSafeInteger(st[k])&&st[k]>=0)||st.valid_votes+st.invalid_votes!==st.ballots_cast||st.ballots_cast>st.registered_voters||!u.votes.every(x=>Number.isSafeInteger(x[1])&&x[1]>=0)||u.votes.reduce((n,x)=>n+x[1],0)!==st.valid_votes||u.votes.length!==a.voteCells||used.has(id)||base.has(id)||v.townId!==tc||v.townOfficial!==town||v.nameOfficial!==name||v.geoNameOfficial!==name||v.originalReportingKey?.split(':').at(-1)!==rc||!Object.keys(raw).every(k=>eq(raw[k],v[k])))return false;
  for(const [k,x] of Object.entries(shards)){const rows=Object.entries(q.files[k].mapRows).filter(([,r])=>r[0]===id);if(rows.length!==1||!eq(rows[0][1],[id,tc,town,name,rc])||!x.units.some(w=>w.id===rows[0][0]&&w.nameOfficial===name&&w.originalReportingCode===rc))return false;}
  used.add(id);
 }
 return used.size===270&&Object.keys(p.mapRows).length===121;
}
function checkedTaoyuan2009YangmeiReference(s){
 const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),proofSHA='a6ac4d85739c3fdfc64a54f4da31f7a99fd4a4ceea4aefe575cfd4cffdbb646c';
 const q=read('reports/research-handoffs/20261224-taoyuan2009-yangmei-reference/proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Yangmei proof digest');return JSON.parse(b)});
 const p=q.files[s.office+'-'+s.ballot],m=s.taoyuan2009YangmeiReference;
 if(!p||!s.taoyuan2009RosterReference||!checkedTaoyuan2009RosterReference(s)||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.strictCandidates!==145||q.summary.physicalVillages!==29||q.sourcePins.length!==8||q.alias.officialRosterCode!=='10003040'||q.alias.sourceElectionTownCode!=='1000304A')return false;
 const raw={...s};delete raw.taoyuan2009YangmeiReference;delete raw.taoyuan2009RuralReference;delete raw.taoyuan2009LongtanReference;delete raw.file;const bytes=Buffer.from(JSON.stringify(raw)+'\n');
 if(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex')!==p.baseBlob||read(p.sourcePath,f=>hash(fs.readFileSync(f)))!==p.sourceSHA256||read(q.officialRosterArchive,f=>hash(fs.readFileSync(f)))!==q.officialRosterArchiveSHA256)return false;
 const readGeo=(path,digest)=>read(path,f=>{const b=fs.readFileSync(f);if(hash(b)!==digest)throw Error('Yangmei geometry digest');return JSON.parse(b)});
 const src=readGeo(q.geometry.sourcePath,q.geometry.sourceSHA256),extra=readGeo('assets/village-history/2011-01-01/10003-2009-yangmei-reference.json','0984ae7b2c884b5fdb847072171b60947f3318ca73af3bdac2b11230543c3d57'),source=new Map(src.map(x=>[x.id,x])),es=new Map(extra.map(x=>[x.id,x]));
 const units=new Map(s.units.map(u=>[u.id,u])),used=new Set([...Object.values(s.historicalReferenceScope.unitCodes),...Object.values(s.taoyuan2009RosterReference.mapRows).map(r=>r[0])]);
 if(src.length!==321||extra.length!==29||es.size!==29||used.size!==270||Object.keys(p.mapRows).length!==29||!eq(s.units.filter(u=>u.townCode==='1000304A').map(u=>u.nameOfficial).sort(),p.oldNames))return false;
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=units.get(uid),v=es.get(id),r=source.get(id),a=p.additions[uid],st=u?.statistics;
  if(!u||!v||!r||!a||!eq(st,a.statistics)||!eq(u.votes,a.votes)||u.countyCode!=='10003'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.unitType!=='village'||used.has(id)||v.sourceTownId!=='10003040'||v.sourceTownName!=='杨梅市'||v.townId!==tc||v.townOfficial!==town||v.town!=='杨梅镇'||v.nameOfficial!==name||v.originalReportingKey!=='10003:04A:'+rc||!Object.keys(r).every(k=>['townId','town'].includes(k)||eq(r[k],v[k])))return false;
  used.add(id);
 }
 return used.size===299;
}
function checkedMiaoli2009ZhunanReference(s){
 try{
  const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),proofSHA='4b6728dd76677e413aaf7bed11bcb7aa0b5a5347858dc9fbd8e30d52c7cff365',dir='reports/research-handoffs/20261224-miaoli2009-zhunan-reference/';
  const q=read(dir+'proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Zhunan proof digest');return JSON.parse(b)});
  const p=q.files[s.office+'-'+s.ballot],m=s.miaoli2009ZhunanReference;
  if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10005'||s.county!=='苗栗县'||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.strictCandidates!==105||q.summary.physicalVillages!==21)return false;
  const raw={...s};delete raw.miaoli2009ZhunanReference;delete raw.miaoli2009ToufenReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file}
  const bytes=Buffer.from(JSON.stringify(raw)+'\n');if(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex')!==p.baseBlob)return false;
  if(read(q.officialRosterArchive,f=>hash(fs.readFileSync(f)))!==q.officialRosterArchiveSHA256)return false;
  const readHash=(path,digest)=>read(path,f=>{const b=fs.readFileSync(f);if(hash(b)!==digest)throw Error('Zhunan source digest');return JSON.parse(b)});
  const roster=readHash(dir+q.officialRosterSubset,'a1ec19ba0992d98d86b9e1825df58b000602d787a3bf78b750667d07b9099366'),profile=readHash(dir+p.sourceFile,p.sourceSHA256);
  if(Object.keys(roster).length!==8||Object.keys(roster['98-06.zip'].rows).length!==23||Object.keys(roster['98-12.zip'].rows).length!==25)return false;
  const src=readHash(q.geometry.sourcePath,q.geometry.proofRecord.renderSHA256),extra=readHash('assets/village-history/2011-01-01/10005-2009-zhunan-reference.json','7f487e98530c90c6b8c83a3f1084598c0e071297f76ce17640fd20d7957194b1'),source=new Map(src.map(x=>[x.id,x])),es=new Map(extra.map(x=>[x.id,x]));
  const units=new Map(s.units.map(u=>[u.id,u])),used=new Set(Object.values(s.historicalReferenceScope.unitCodes));
  const town=s.units.filter(u=>u.townCode==='10005040'),keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],profileRows=Object.values(profile).flat().filter(r=>r.area_name==='竹南鎮'&&r.dept_code==='040');
  if(src.length!==242||extra.length!==21||es.size!==21||used.size!==211||p.mapRows.length!==21||town.length!==23||profileRows.length!==1||!eq(town.map(u=>u.statistics).reduce((s,u)=>keys.map((k,i)=>s[i]+u[k]),[0,0,0,0]),p.townTotals)||!eq(['votable_population','vote_ticket','valid_ticket','invalid_ticket'].map(k=>profileRows[0][k]),p.townTotals))return false;
  for(const [uid,id,name,valid] of p.mapRows){
   const u=units.get(uid),v=es.get(id),r=source.get(id),st=u?.statistics;
   if(!u||!v||!r||!st||st.valid_votes!==valid||u.votes.reduce((a,x)=>a+x[1],0)!==valid||u.countyCode!=='10005'||u.townCode!=='10005040'||u.townOfficial!=='竹南鎮'||u.nameOfficial!==name||u.unitType!=='village'||used.has(id)||Object.hasOwn(s.historicalReferenceScope.unitCodes,uid)||v.townId!=='10005040'||v.nameOfficial!==name||!eq(v,r)||!Object.values(roster).every(x=>x.rows[id]===name)||q.held.some(x=>x.code===id))return false;
   used.add(id);
  }
  return used.size===232;
 }catch(e){return false}
}
function checkedPenghu2009MagongHuxiReference(s){
 try{
  const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),gitHash=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex'),proofSHA='bfbb616a5e6577803a2f231ffe08702258c7dcf9698eaeb0f59f9ad7494d908d',dir='reports/research-handoffs/20261224-penghu2009-magong-huxi-reference/';
  const q=read(dir+'proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Penghu 2009 proof digest');return JSON.parse(b)});
  const p=q.files[s.office+'-'+s.ballot],m=s.penghu2009MagongHuxiReference;
  if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10016'||s.county!=='澎湖县'||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.strictCandidates!==96||q.summary.physicalVillages!==32)return false;
  const raw={...s};delete raw.penghu2009MagongHuxiReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file}
  if(gitHash(Buffer.from(JSON.stringify(raw)+'\n'))!==p.baseBlob||read(q.officialRosterArchive,f=>hash(fs.readFileSync(f)))!==q.officialRosterArchiveSHA256)return false;
  for(const e of q.priorEvidence)if(gitHash(fs.readFileSync(path.resolve(__dirname,'..',e.path)))!==e.blob)return false;
  const readHash=(path,digest)=>read(path,f=>{const b=fs.readFileSync(f);if(hash(b)!==digest)throw Error('Penghu source digest');return JSON.parse(b)});
  const roster=readHash(dir+q.roster,'f6a7ec6deb5c781803717544d0e0ba076c7e959b98a1b338ae9f704bdb7fc536'),profile=readHash(dir+p.sourceFile,p.sourceSHA256);
  if(Object.keys(roster).length!==8||roster['98-06.zip'].rows['10016010001']!=='新復里'||Object.hasOwn(roster['99-03.zip'].rows,'10016010001'))return false;
  const src=readHash(q.geometry.sourcePath,q.geometry.sourceSHA256),extra=readHash('assets/village-history/2011-01-01/10016-2009-magong-huxi-reference.json','a4d5b0c03c12f213380600244170e1a445ea30268c667199b9b7007f91147130'),source=new Map(src.map(x=>[x.id,x])),es=new Map(extra.map(x=>[x.id,x]));
  const units=new Map(s.units.map(u=>[u.id,u])),used=new Set(Object.values(s.historicalReferenceScope.unitCodes)),keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],profileRows=Object.values(profile).flat().filter(r=>['010','020'].includes(r.dept_code));
  if(src.length!==94||extra.length!==32||es.size!==32||used.size!==62||p.mapRows.length!==32||units.size!==96||profileRows.length!==2)return false;
  for(const [i,tc] of ['10016010','10016020'].entries()){
   const town=s.units.filter(u=>u.townCode===tc),profileRow=profileRows.find(r=>r.dept_code===(i===0?'010':'020'));
   if(town.length!==(i===0?33:22)||!profileRow||!eq(town.map(u=>u.statistics).reduce((s,u)=>keys.map((k,j)=>s[j]+u[k]),[0,0,0,0]),p.townTotals[i])||!eq(['votable_population','vote_ticket','valid_ticket','invalid_ticket'].map(k=>profileRow[k]),p.townTotals[i]))return false;
  }
  for(const [uid,id,tc,name,geoName,valid] of p.mapRows){
   const u=units.get(uid),v=es.get(id),r=source.get(id),st=u?.statistics;
   if(!u||!v||!r||!st||st.valid_votes!==valid||u.votes.reduce((a,x)=>a+x[1],0)!==valid||u.countyCode!=='10016'||u.townCode!==tc||u.nameOfficial!==name||u.unitType!=='village'||used.has(id)||Object.hasOwn(s.historicalReferenceScope.unitCodes,uid)||v.townId!==tc||v.nameOfficial!==geoName||!eq(v,r)||q.held.some(x=>x.code===id))return false;
   if(!Object.values(roster).every(x=>id==='10016010031'?x.rows[id]==='■裡里':id==='10016020022'?x.rows[id]?.rawHex==='99d9b8ada7f8a140':x.rows[id]===name))return false;
   used.add(id);
  }
  return used.size===94;
 }catch(e){return false}
}
function checkedChanghua2009YuanlinReference(s){
 const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),proofSHA='a58312797cace8db1883f084fef6e3ebbaa694d3d4bf0a9e3521741aafb53858';
 const q=read('reports/research-handoffs/20261224-changhua2009-yuanlin-reference/proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Yuanlin proof digest');return JSON.parse(b)});
 const p=q.files[s.office+'-'+s.ballot],m=s.changhua2009YuanlinReference;
 if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10007'||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.links!==160||q.stableFullRoster!==41||q.sourcePins.length!==8||q.townAlias.officialRosterCode!=='10007100'||q.townAlias.sourceElectionTownCode!=='1000710A')return false;
 const raw={...s};delete raw.changhua2009YuanlinReference;
 // The newer independently pinned seven-glyph supplement is separate metadata.
 // Admit only its fully checked, disjoint scope before reconstructing the exact
 // original Yuanlin base blob; all other fields still participate in that hash.
 if(raw.centralGlyph2009Reference){
  if(!checkedCentralGlyph2009Proof(s))return false;
  const central=Object.entries(raw.centralGlyph2009Reference.unitCodes),yuanlinIDs=new Set(Object.values(p.mapRows).map(r=>r[0]));
  if(central.length!==7||central.some(([uid,id])=>Object.hasOwn(p.mapRows,uid)||yuanlinIDs.has(id)||s.units.find(u=>u.id===uid)?.townCode==='1000710A'))return false;
  delete raw.centralGlyph2009Reference;
 }
 if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file;}const bytes=Buffer.from(JSON.stringify(raw)+'\n');
 if(crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex')!==p.baseBlob||read(p.sourcePath,f=>hash(fs.readFileSync(f)))!==p.sourceSHA256||read(q.officialRosterArchive,f=>hash(fs.readFileSync(f)))!==q.officialRosterArchiveSHA256)return false;
 if(read('reports/research-handoffs/20261224-changhua2009-yuanlin-reference/raw/rawgeo-10007.json',f=>hash(fs.readFileSync(f)))!==q.geometry.sourceSHA256||read(q.geometry.oldPath,f=>hash(fs.readFileSync(f)))!==q.geometry.oldSHA256)return false;
 const extra=read(q.geometry.candidatePath,f=>{const b=fs.readFileSync(f);if(hash(b)!==q.geometry.candidateSHA256)throw Error('Yuanlin geometry digest');return JSON.parse(b)});
 const units=new Map(s.units.map(u=>[u.id,u])),used=new Set(Object.values(s.historicalReferenceScope.unitCodes)),es=new Map(extra.map(x=>[x.id,x]));
 if(extra.length!==40||es.size!==40||used.size!==541||Object.keys(p.mapRows).length!==40||s.units.filter(u=>u.townCode==='1000710A').length!==41)return false;
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=units.get(uid),v=es.get(id),a=p.additions[uid];
  if(!u||!v||!a||q.rosterRows[id]?.name!==name||Object.hasOwn(q.held,id)||!eq(u.statistics,a.statistics)||!eq(u.votes,a.votes)||u.countyCode!=='10007'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.unitType!=='village'||used.has(id)||v.sourceTownId!=='10007100'||v.sourceTownName!=='员林镇'||v.townId!==tc||v.townOfficial!==town||v.town!=='员林镇'||v.nameOfficial!==name||v.originalReportingKey!=='10007:10A:'+rc)return false;
  used.add(id);
 }
 return used.size===581;
}
function checkedMiaoli2009ToufenReference(s){
 try{
 const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),gitHash=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex'),proofSHA='f6924b8a7c12f32bb79acb28b4b158c07217ab6ae3ac5f94f959c58d4a7717ee',dir='reports/research-handoffs/20261224-miaoli2009-toufen-reference/';
 const q=read(dir+'proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Toufen proof digest');return JSON.parse(b)});
 const p=q.files[s.office+'-'+s.ballot],m=s.miaoli2009ToufenReference;
 if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10005'||s.county!=='苗栗县'||!checkedMiaoli2009ZhunanReference(s)||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.links!==145||!eq(q.rosterSnapshots,[31,31,32,32,32,32,32,32])||q.sourcePins.length!==8||q.townAlias.officialRosterCode!=='10005050'||q.townAlias.sourceElectionTownCode!=='1000505A')return false;
 const raw={...s};delete raw.miaoli2009ToufenReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file;}
 if(gitHash(Buffer.from(JSON.stringify(raw)+'\n'))!==p.baseBlob||hash(fs.readFileSync(path.resolve(__dirname,'..',p.sourcePath)))!==p.sourceSHA256||hash(fs.readFileSync(path.resolve(__dirname,'..',q.officialRosterArchive)))!==q.officialRosterArchiveSHA256)return false;
 if(hash(fs.readFileSync(path.resolve(__dirname,'..',dir+'raw/rawgeo-10005.json')))!==q.geometry.sourceSHA256||hash(fs.readFileSync(path.resolve(__dirname,'..',q.areaChange.pdf)))!==q.areaChange.pdfSHA256||hash(fs.readFileSync(path.resolve(__dirname,'..',q.geometry.oldPath)))!==q.geometry.oldSHA256||hash(fs.readFileSync(path.resolve(__dirname,'..',q.geometry.zhunanPath)))!==q.geometry.zhunanSHA256)return false;
 const extra=read(q.geometry.candidatePath,f=>{const b=fs.readFileSync(f);if(hash(b)!==q.geometry.candidateSHA256)throw Error('Toufen geometry digest');return JSON.parse(b)});
 const units=new Map(s.units.map(u=>[u.id,u])),used=new Set([...Object.values(s.historicalReferenceScope.unitCodes),...s.miaoli2009ZhunanReference.mapRows.map(r=>r[1])]),es=new Map(extra.map(x=>[x.id,x]));
 if(extra.length!==29||es.size!==29||used.size!==232||Object.keys(p.mapRows).length!==29||s.units.filter(u=>u.townCode==='1000505A').length!==31)return false;
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=units.get(uid),v=es.get(id),a=p.additions[uid];
  if(!u||!v||!a||q.rosterRows[id]?.name!==name||Object.hasOwn(q.held,id)||!eq(u.statistics,a.statistics)||!eq(u.votes,a.votes)||u.countyCode!=='10005'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.unitType!=='village'||used.has(id)||v.sourceTownId!=='10005050'||v.sourceTownName!=='头份镇'||v.townId!==tc||v.townOfficial!==town||v.town!=='头份镇'||v.nameOfficial!==name||v.originalReportingKey!=='10005:05A:'+rc)return false;
  used.add(id);
 }
 return used.size===261;
 }catch(e){return false}
}
function checkedTaoyuan2009RuralReference(s){
 try{
 const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),gitHash=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex'),proofSHA='efd3acc3655e829d7fcdca03b9ac81c45fc5d77f0b6af9fd36e3e5737460efe0',dir='reports/research-handoffs/20261224-taoyuan2009-rural-reference/',readB=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
 const q=read(dir+'proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Taoyuan rural proof digest');return JSON.parse(b)});
 const p=q.files[s.office+'-'+s.ballot],m=s.taoyuan2009RuralReference;
 if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10003'||!checkedTaoyuan2009YangmeiReference(s)||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.links!==640||q.summary.physicalVillages!==128||q.rosterSnapshots.length!==8||Object.keys(q.towns).length!==6)return false;
 const raw={...s};delete raw.taoyuan2009RuralReference;delete raw.taoyuan2009LongtanReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file;}
 if(gitHash(Buffer.from(JSON.stringify(raw)+'\n'))!==p.baseBlob||hash(readB(p.sourcePath))!==p.sourceSHA256||hash(readB('sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz'))!==q.rosterSHA256)return false;
 if(hash(readB(dir+'raw/rawgeo-68000.json'))!==q.geometry.rawSHA256||hash(readB(dir+'raw/crosswalk.pdf'))!==q.crosswalkSHA256||q.geometry.exactOldPaths!==299||q.geometry.materialOverlapPairs.length!==0||q.geometry.prior.some(([p,n,g,h])=>hash(readB(p))!==h))return false;
 const bytes=readB('assets/village-history/2011-01-01/10003-2009-rural-reference.json');if(hash(bytes)!==q.geometry.candidateSHA256)return false;const extra=JSON.parse(bytes);
 const units=new Map(s.units.map(u=>[u.id,u])),used=new Set([...Object.values(s.historicalReferenceScope.unitCodes),...Object.values(s.taoyuan2009RosterReference.mapRows).map(r=>r[0]),...Object.values(s.taoyuan2009YangmeiReference.mapRows).map(r=>r[0])]),es=new Map(extra.map(x=>[x.id,x]));
 if(extra.length!==128||es.size!==128||used.size!==299||Object.keys(p.mapRows).length!==128)return false;
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=units.get(uid),v=es.get(id),a=p.additions[uid],sourceTown=tc==='1000305A'?'10003050':tc;
  if(!u||!v||!a||q.rosterRows[id]?.name!==name||Object.hasOwn(q.held,id)||!eq(u.statistics,a.statistics)||!eq(u.votes,a.votes)||u.countyCode!=='10003'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.unitType!=='village'||used.has(id)||v.sourceTownId!==sourceTown||v.geoOriginalId!=='68000'+id.slice(5)||v.sourceTownName!==u.town||v.townId!==tc||v.townOfficial!==town||v.town!==u.town||v.nameOfficial!==name||v.geoNameOfficial!==name||v.originalReportingKey!=='10003:'+tc.slice(5)+':'+rc)return false;
  used.add(id);
 }
 return used.size===427;
 }catch(e){return false}
}
function checkedTaoyuan2009LongtanReference(s){
 try{
 const crypto=require('node:crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),gitHash=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex'),proofSHA='b1af400d3e34ce887b543b04ca5eba9d25beaf0e4034435c86a345850caa19ca',dir='reports/research-handoffs/20261224-taoyuan2009-longtan-reference/',readB=p=>fs.readFileSync(path.resolve(__dirname,'..',p));
 const q=read(dir+'proof.json',f=>{const b=fs.readFileSync(f);if(hash(b)!==proofSHA)throw Error('Longtan proof digest');return JSON.parse(b)});
 const p=q.files[s.office+'-'+s.ballot],m=s.taoyuan2009LongtanReference;
 if(!p||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||s.countyCode!=='10003'||!checkedTaoyuan2009RuralReference(s)||!eq(m,{schemaVersion:1,proofSHA256:proofSHA,date:'2011-01-01',exactElectionDayBoundary:false,mapRows:p.mapRows})||q.exactElectionDayBoundary!==false||q.summary.links!==145||q.summary.physicalVillages!==29||!eq(q.rosterSnapshots,[31,31,30,30,30,30,30,30])||Object.keys(q.activeRoster).length!==30||q.crosswalkRows['10003090023'][0]!=='68000090023'||!Object.hasOwn(q.held,'10003090023'))return false;
 const raw={...s};delete raw.taoyuan2009LongtanReference;if(Object.hasOwn(raw,'file')){if(raw.file!==p.path)return false;delete raw.file;}
 if(gitHash(Buffer.from(JSON.stringify(raw)+'\n'))!==p.baseBlob||hash(readB(p.sourcePath))!==p.sourceSHA256||hash(readB(q.sourceNotes.rosterArchive))!==q.sourceNotes.rosterArchiveSHA256||hash(readB(q.sourceNotes.crosswalkPDF))!==q.sourceNotes.crosswalkSHA256||hash(readB(q.sourceNotes.rawGeometry))!==q.sourceNotes.rawGeometrySHA256||hash(readB(dir+'raw/county2009-p95.pdf'))!==q.sourceNotes.county2009PDFSHA256)return false;
 if(q.geometry.exactOldPaths!==427||q.geometry.materialOverlapPairs.length!==0||q.geometry.prior.some(([p,n,g,h])=>hash(readB(p))!==h))return false;
 const bytes=readB('assets/village-history/2011-01-01/10003-2009-longtan-reference.json');if(hash(bytes)!==q.geometry.candidateSHA256)return false;const extra=JSON.parse(bytes);
 const units=new Map(s.units.map(u=>[u.id,u])),used=new Set([...Object.values(s.historicalReferenceScope.unitCodes),...Object.values(s.taoyuan2009RosterReference.mapRows).map(r=>r[0]),...Object.values(s.taoyuan2009YangmeiReference.mapRows).map(r=>r[0]),...Object.values(s.taoyuan2009RuralReference.mapRows).map(r=>r[0])]),es=new Map(extra.map(x=>[x.id,x]));
 if(extra.length!==29||es.size!==29||used.size!==427||Object.keys(p.mapRows).length!==29||s.units.filter(u=>u.townCode==='10003090').length!==30)return false;
 for(const [uid,[id,tc,town,name,rc]] of Object.entries(p.mapRows)){
  const u=units.get(uid),v=es.get(id),a=p.additions[uid];
  if(!u||!v||!a||q.activeRoster[id]?.name!==name||q.oldRoster[id]?.name!==name||q.crosswalkRows[id]?.[4]!==name||q.crosswalkRows[id]?.[0]!==v.geoOriginalId||Object.hasOwn(q.held,id)||!eq(u.statistics,a.statistics)||!eq(u.votes,a.votes)||u.countyCode!=='10003'||tc!=='10003090'||u.townCode!==tc||u.townOfficial!==town||u.nameOfficial!==name||u.originalReportingCode!==rc||u.unitType!=='village'||used.has(id)||v.sourceTownId!==tc||v.geoOriginalId!=='68000'+id.slice(5)||v.sourceTownName!==u.town||v.townId!==tc||v.townOfficial!==town||v.town!==u.town||v.nameOfficial!==name||v.geoNameOfficial!==name||v.originalReportingKey!=='10003:090:'+rc)return false;
  used.add(id);
 }
 return used.size===456;
 }catch(e){return false}
}
function metro2010AliasScopeProof(s,proof,read){
 const p=read('reports/research-handoffs/20261225-2010-four-metro-glyph-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),spec=p.shards[s.countyCode+'-'+s.office+'-'+s.ballot];
 if(!spec||!proof)return proof;
 const mayor=s.office==='mayor',out={...proof},units=new Map(s.units.map(u=>[u.id,u]));
 if(p.exactElectionDayBoundary!==false||p.referenceDate!=='2011-01-01'||p.electionDate!==s.electionDate||spec.after-spec.before!==spec.rows.length||Object.values(proof).filter(r=>r[mayor?6:8]!==null).length!==spec.before)return proof;
 for(const r of spec.rows){
  const old=out[r.id],u=units.get(r.id),geom=p.geometry[s.countyCode]?.find(x=>x.feature.id===r.geoId)?.feature,cross=p.RIS[s.countyCode]?.filter(x=>x[0]+x[1]===r.geoId)||[];
  if(!old||!u||!geom||cross.length!==1||old[mayor?6:8]!==null||!mayor&&old[9]!==null||u.originalReportingKey!==r.reportingKey||u.nameOfficial!==r.nameOfficial||u.townCode!==r.townCode||u.townOfficial!==r.townOfficial||JSON.stringify(u.votes)!==JSON.stringify(r.votes)||JSON.stringify(u.statistics)!==JSON.stringify(r.statistics)||s.historicalReferenceScope?.unitCodes?.[u.id]!==r.geoId||!mayor&&u.referenceMayorReportingKey!==r.mayorKey||geom.nameOfficial!==r.nameOfficial||geom.townId!==r.townCode||geom.originalReportingKey!==r.mayorKey||cross[0][0]!==r.townCode)return proof;
  out[r.id]=old.slice();out[r.id][mayor?6:8]=r.geoId;if(!mayor)out[r.id][9]=r.mayorKey;
 }
 return out;
}
function miaoliChanghua2012ReferenceScopeProof(s,proof,read){
 if(!['10005','10007'].includes(s.countyCode)||!proof)return proof;
 const p=read('reports/research-handoffs/20261225-2012-miaoli-changhua-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),q=p.counties[s.countyCode],spec=q.shards[s.office+'-'+s.ballot],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 const [before,added]=s.countyCode==='10005'?[242,29]:[546,40];
 if(!spec||p.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==added||spec.before!==before||spec.after!==before+added||Object.values(proof).filter(r=>r[6]!==null).length!==before||Object.keys(m).length!==before+added)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=q.mapRows[x.referenceReportingKey];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.referenceReportingKey!==x.referenceReportingKey||ref.nameOfficial!==x.nameOfficial||ref.townCode!==x.townCode||ref.geoId!==x.geoId||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function kaohsiung2008OfficeSplitSpec(s,read){
 if(!['10012','64000'].includes(s.countyCode))return null;
 const p=read('reports/research-handoffs/20261226-2008-kaohsiung-household-office-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),q=p.counties[s.countyCode],spec=q?.shards[s.office+'-'+s.ballot],m=s.historicalReferenceScope?.unitCodes||{},[before,added]=s.countyCode==='10012'?[353,78]:[367,86];
 if(!spec||spec.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.before!==before||spec.after!==before+added||spec.rows.length!==added||new Set(spec.rows.map(x=>x.id)).size!==added||new Set(spec.rows.map(x=>x.geoId)).size!==added||Object.keys(m).length!==before+added)return null;
 return {q,spec,m,before,added};
}
function beforeKaohsiung2008OfficeSplit(s,read){
 const z=kaohsiung2008OfficeSplitSpec(s,read);if(!z)return s;
 const m={...z.m};for(const x of z.spec.rows){if(m[x.id]!==x.geoId)return s;delete m[x.id]}
 if(Object.keys(m).length!==z.before)return s;
 return {...s,historicalReferenceScope:{...s.historicalReferenceScope,unitCodes:m}};
}
function kaohsiung2008OfficeSplitReferenceScopeProof(s,proof,read){
 const z=kaohsiung2008OfficeSplitSpec(s,read);if(!proof||!z)return proof;
 const {q,spec,m,before,added}=z,out={...proof},by=new Map(s.units.map(u=>[u.id,u])),oldTown=s.countyCode==='10012'?'10012010':'64000050',newTown=s.countyCode==='10012'?'64000120':'64000050';
 if(Object.values(proof).filter(r=>r[6]!==null).length!==before)return proof;
 for(const x of spec.rows){const old=out[x.id],u=by.get(x.id),ref=q.mapRows[x.geoId];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==oldTown||x.townCode!==oldTown||u.originalReportingKey!==x.originalReportingKey||ref.rosterName!==x.nameOfficial||ref.rosterSnapshots!==12||ref.uniqueAcrossTwoOffices!==true||ref.townCode!==oldTown||ref.newTownCode!==newTown||!['1','2'].includes(ref.oldOfficeRosterCode[7])||!['1','2'].includes(ref.newOfficeRosterCode[7])||ref.oldOfficeRosterCode.slice(0,7)+'0'+ref.oldOfficeRosterCode.slice(8)!==x.geoId||ref.newOfficeRosterCode.slice(0,7)+'0'+ref.newOfficeRosterCode.slice(8)!==ref.newGeoId||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function metro2008ReferenceScopeProof(s,proof,read){
 if(!['10001','10012','10021','64000'].includes(s.countyCode)||!proof)return proof;
 const p=read('reports/research-handoffs/20261226-2008-metro-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),q=p.counties[s.countyCode],k=s.office+'-'+s.ballot,spec=q.shards[k],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 const [before,added]=({10001:[902,104],10012:[314,39],10021:[182,45],64000:[329,38]})[s.countyCode];
 if(!spec||spec.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==added||spec.before!==before||spec.after!==before+added||Object.values(proof).filter(r=>r[6]!==null).length!==before||Object.keys(m).length!==before+added)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=q.mapRows[x.geoId];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.originalReportingKey!==x.originalReportingKey||ref.nameOfficial!==x.nameOfficial||ref.rosterName!==x.nameOfficial||ref.rosterSnapshots!==12||!({10001:['10001090','10001100','10001110'],10012:['10012080','10012260'],10021:['10021010'],64000:['64000110']})[s.countyCode].includes(x.townCode)||ref.townCode!==x.townCode||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function hsinchu2008ReferenceScopeProof(s,proof,read){
 if(s.countyCode!=='10004'||!proof)return proof;
 const p=read('reports/research-handoffs/20261226-2008-hsinchu-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),q=p.counties[s.countyCode],k=s.office+'-'+s.ballot,spec=q.shards[k],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 const [before,added]=[160,22];
 if(!spec||spec.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==added||spec.before!==before||spec.after!==before+added||Object.values(proof).filter(r=>r[6]!==null).length!==before||Object.keys(m).length!==before+added)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=q.mapRows[x.geoId];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.originalReportingKey!==x.originalReportingKey||ref.nameOfficial!==x.nameOfficial||ref.rosterName!==x.nameOfficial||ref.rosterSnapshots!==12||!['10004060','10004100'].includes(x.townCode)||ref.townCode!==x.townCode||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function miaoliChanghua2008ReferenceScopeProof(s,proof,read){
 if(!['10005','10007'].includes(s.countyCode)||!proof)return proof;
 const p=read('reports/research-handoffs/20261226-2008-miaoli-changhua-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),q=p.counties[s.countyCode],k=s.office+'-'+s.ballot,spec=q.shards[k],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 const [before,added]=s.countyCode==='10005'?[215,50]:[s.office==='president'?545:523,40];
 if(!spec||spec.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==added||spec.before!==before||spec.after!==before+added||Object.values(proof).filter(r=>r[6]!==null).length!==before||Object.keys(m).length!==before+added)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=q.mapRows[x.geoId];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.originalReportingKey!==x.originalReportingKey||ref.nameOfficial!==x.nameOfficial||ref.rosterName!==x.nameOfficial||ref.townCode!==x.townCode||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function taoyuan2008ReferenceScopeProof(s,proof,read){
 if(s.countyCode!=='10003'||!proof)return proof;
 const p=read('reports/research-handoffs/20261226-taoyuan2008-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),spec=p.shards[s.office+'-'+s.ballot],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 const added=['president-regional','legislative-regional'].includes(s.office+'-'+s.ballot)?307:304;
 if(!spec||spec.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==added||spec.before!==149||spec.after!==149+added||Object.values(proof).filter(r=>r[6]!==null).length!==149||Object.keys(m).length!==149+added)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=p.mapRows[x.geoId];
  if(!old||old[6]!==null||!u||!ref||u.unitType!=='village'||u.sourceCode!==null||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.originalReportingKey!==x.originalReportingKey||ref.nameOfficial!==x.nameOfficial||ref.rosterName!==x.nameOfficial||ref.townCode!==x.townCode||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function taoyuan2012ReferenceScopeProof(s,proof,read){
 if(s.countyCode!=='10003'||!proof)return proof;
 const p=read('reports/research-handoffs/20261225-taoyuan2012-stable-roster-reference/proof.json',f=>JSON.parse(fs.readFileSync(f))),spec=p.shards[s.office+'-'+s.ballot],m=s.historicalReferenceScope?.unitCodes||{},out={...proof},by=new Map(s.units.map(u=>[u.id,u]));
 if(!spec||p.electionDate!==s.electionDate||p.referenceDate!=='2011-01-01'||p.exactElectionDayBoundary!==false||spec.rows.length!==157||spec.before!==321||spec.after!==478||Object.values(proof).filter(r=>r[6]!==null).length!==321||Object.keys(m).length!==478)return proof;
 for(const x of spec.rows){
  const old=out[x.id],u=by.get(x.id),ref=p.mapRows[x.referenceReportingKey];
  if(!old||old[6]!==null||!u||!ref||u.nameOfficial!==x.nameOfficial||u.townCode!==x.townCode||u.referenceReportingKey!==x.referenceReportingKey||ref.officialName!==x.nameOfficial||ref.risRoster?.name!==x.nameOfficial||ref.townCode!==x.townCode||ref.geoId!==x.geoId||m[u.id]!==x.geoId||JSON.stringify(u.votes)!==JSON.stringify(x.votes)||JSON.stringify(u.statistics)!==JSON.stringify(x.statistics))return proof;
  out[u.id]=old.slice();out[u.id][6]=x.geoId;
 }
 return out;
}
function checkedChiayi2009Reference(s){
 const a=s.chiayi2009HistoricalReferenceSupplement,eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 if(s.year!==2009||s.electionDate!=='2009-12-05'||s.countyCode!=='10020'||s.county!=='嘉义市'||s.nature!=='regular'||s.ballot!=='regional'||!['mayor','council'].includes(s.office)||s.mapRenderable!==false||s.boundaryVersion!==null||a.version!=='chiayi-pre201002-2009-stable-roster'||a.date!=='2006-03-11'||a.proofSHA256!=='924149112033a28062bc842e9a8d065a15cac77ae55175bf9ab8715923b5ef73'||Object.keys(a.unitCodes||{}).length!==106)return false;
 const cp=read('reports/research-handoffs/20261226-2009-chiayi-pre2010-vector-reference/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Chiayi 2009 historical vector proof checksum mismatch');return JSON.parse(b)}),q=cp.shards[s.office+'-'+s.ballot],rows=new Map(s.units.map(u=>[u.id,u]));
 const matches=(u,v)=>u&&u.unitType==='village'&&u.sourceCode===null&&u.boundaryStatus==='missing'&&u.originalReportingKey===v.originalReportingKey&&u.archiveReportingKey===v.archiveReportingKey&&u.districtCode===v.districtCode&&u.contestId===v.contestId&&u.townCode===v.townCode&&u.townOfficial===v.townOfficial&&u.nameOfficial===v.nameOfficial&&eq(u.votes,v.votes)&&eq(u.statistics,v.statistics);
 return cp.exactElectionDayBoundary===false&&q?.electionDate===s.electionDate&&q.originalUnits===108&&s.units.length===108&&q.rows.length===106&&q.held.length===2&&rows.size===108&&eq(s.provenance.filter(x=>x.url.includes('db.cec.gov.tw/static')).slice(0,3),q.sources)&&q.rows.every(v=>matches(rows.get(v.id),v)&&a.unitCodes[v.id]===v.mapId)&&q.held.every(v=>matches(rows.get(v.id),v)&&!Object.hasOwn(a.unitCodes,v.id));
}
function checkedMatsu1991TopologyProof(s){
 const a=s.matsu1991TopologySupplement;if(s.year!==1991||s.electionDate!=='1991-12-21'||s.office!=='national-assembly'||s.ballot!=='regional'||s.countyCode!=='09007'||s.coverageScope!=='matsu1991_contemporary_village_group_returns'||a.proofSHA256!=='1ea83f9c286f0cbd61fe07d5d90680e37fd034d91b25a104e8cd8ca7c4d114b5'||a.sha256!=='53df45c4dce51b2aa969d9c390e36f44169d21dfaa8c30d8d9fdfcc84d545369'||a.file!=='assets/village-history/2011-01-01/09007-1991-three-original-groups-reference.json'||a.proofFile!=='reports/research-handoffs/20261226-1991-matsu-three-original-groups-reference/proof.json'||a.date!=='2011-01-01'||a.exactElectionDayBoundary!==false||Object.keys(a.unitCodes||{}).length!==1||Object.keys(a.combinedCodes||{}).length!==2)return false;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Matsu 1991 topology proof digest');return JSON.parse(b)}),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return p.exactElectionDayBoundary===false&&p.sourcePR===456&&p.rows.length===3&&p.geometry.positiveCrossOverlap===0&&p.rows.every(v=>{const u=s.units.find(x=>x.id===v.id);return u&&u.sourceRow===v.sourceRow&&u.nameOfficial===v.nameOfficial&&u.townCode===v.townCode&&u.townOfficial===v.townOfficial&&u.unitType===v.unitType&&eq(u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode],v.memberIds)&&eq(u.referenceMemberNames,v.memberNames)&&eq(u.votes,v.votes)&&eq(u.statistics,v.statistics)&&eq(u.originalRawCandidateVotes,v.originalRawCandidateVotes)&&(u.unitType==='village'?a.unitCodes[v.id]===v.referenceId:eq(a.combinedCodes[v.id],v.memberIds))});
}
function checkedFuxing2008Reference(s){
 const a=s.fuxing2008Reference,expected={"proofFile":"reports/research-handoffs/20261226-2008-fuxing-glyph-town-scope/proof.json","proofSHA256":"7a34146647e5815e34a957d825a3ce05d8fed147727a0e54c283af78c64da5f1","date":"2011-01-01","exactElectionDayBoundary":false,"geometryFile":"assets/village-history/2011-01-01/10007-2008-stable-roster-reference.json","geometrySHA256":"62df78272468c912bbbf4f82f8a5e0dcaa3d212149924e6a99e4d43d7d98c757"};if(s.year!==2008||s.electionDate!=='2008-01-12'||s.office!=='legislative'||s.countyCode!=='10007'||!['regional','party','plains','mountain'].includes(s.ballot)||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(a.unitCodes||{}).length!==22)return false;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Fuxing 2008 exact proof digest');return JSON.parse(b)}),rows=p.shards[s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&p.rosterExactPeriods===12&&rows?.length===22&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&u.unitType==='village'&&u.sourceCode===null&&u.townOfficial==='福興鄉'&&u.nameOfficial===r.nameOfficial&&u.townCode===r.townCode&&u.sourceTownOfficial===r.sourceTownOfficial&&u.originalCECRISTownCode===r.originalCECRISTownCode&&u.originalReportingCode===r.originalReportingCode&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId;});
}
function checkedTaidongTaixi2008Reference(s){
 const a=s.taidongTaixi2008Reference,expected={"proofFile":"reports/research-handoffs/20261226-2008-taidong-taixi-glyph-scope/proof.json","proofSHA256":"698065df60728500da16e8cb9a4ae4c765c8e4e8da37f9595bbc6b9aa7565e46","date":"2011-01-01","exactElectionDayBoundary":false,"extraFile":"assets/village-history/2011-01-01/10009-2008-taixi-glyph-one-reference.json","extraSHA256":"312f46363ae6ad248db47c7e450e3c2dafa9a0fd21478b6966b3e3cee2e6ade7"};if(s.year!==2008||!['10014','10009'].includes(s.countyCode)||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Taidong Taixi 2008 proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode]?.[s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 if(!rows||p.exactElectionDayBoundary!==false||p.rosterExactPeriods!==12||p.geometry[s.countyCode]?.positiveOverlap!==0)return false;const wanted=rows.filter(r=>r.newLink);if(!wanted.length||Object.keys(a.unitCodes||{}).length!==wanted.length)return false;
 return rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&u.unitType==='village'&&u.sourceCode===null&&u.nameOfficial===r.nameOfficial&&u.townOfficial===r.townOfficial&&u.townCode===r.townCode&&(u.originalCECRISTownCode??null)===r.originalCECRISTownCode&&u.originalReportingCode===r.originalReportingCode&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&(r.newLink?a.unitCodes[r.id]===r.geoId:!Object.hasOwn(a.unitCodes,r.id)&&s.historicalReferenceScope.unitCodes[r.id]===r.geoId);});
}
function checkedKaohsiung2018Proof(s){const a=s.kaohsiung2018ScopedReference,expected={"proofFile":"reports/research-handoffs/20261226-2018-kaohsiung-unlisted-scope-reference/proof.json","proofSHA256":"82dccf1de46fe727e5023a45c766e913753c332ca696d54b4a0269f12da17b79","date":"2018-11-30","exactElectionDayBoundary":false,"extraFile":"assets/village-history/2018-11-30/64000-unlisted-scope-reference.json","extraSHA256":"85a73a7bca190602a5d3031c0d35e9621bce38315fb1c4dfd18dc4917064504b"};if(s.year!==2018||s.countyCode!=='64000'||s.electionDate!=='2018-11-24'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(a.unitCodes||{}).length!==150)return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Kaohsiung 2018 scoped proof digest');return JSON.parse(b)}),rows=p.shards[s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&rows?.length===150&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedTaoyuan2018Proof(s){const a=s.taoyuan2018ScopedReference,expected={"proofFile":"reports/research-handoffs/20261226-2018-taoyuan-unlisted-scope-reference/proof.json","proofSHA256":"ca34fe7f154d3ad53c495f8420316f49595df21854b2713857f9be15c189ec59","date":"2018-11-30","exactElectionDayBoundary":false,"extraFile":"assets/village-history/2018-11-30/68000-unlisted-scope-reference.json","extraSHA256":"cfe3aef26ff3cda9db7ff7a9be3dfba1ec75d12e8e0057287e54379d3ae3de7b"};if(s.year!==2018||s.countyCode!=='68000'||s.electionDate!=='2018-11-24'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(a.unitCodes||{}).length!==44)return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Taoyuan 2018 scoped proof digest');return JSON.parse(b)}),rows=p.shards[s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&rows?.length===44&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedPenghuXiyu2018Proof(s){const a=s.penghu2018XiyuScopedReference,expected={"proofFile":"reports/research-handoffs/20261226-2018-penghu-xiyu-unlisted-scope-reference/proof.json","proofSHA256":"3fac071b5964fd3959f937ab9563f21fe25c3b6c3e1db81ee7b6b191253075b0","date":"2018-11-30","exactElectionDayBoundary":false,"extraFile":"assets/village-history/2018-11-30/10016-xiyu-unlisted-scope-reference.json","extraSHA256":"039a196cde01e4ae5eb0c4505d805f0de14c73a307a7e8dc564093010ff4c411"};if(s.year!==2018||s.countyCode!=='10016'||s.electionDate!=='2018-11-24'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(a.unitCodes||{}).length!==9)return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('PenghuXiyu 2018 scoped proof digest');return JSON.parse(b)}),rows=p.shards[s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&rows?.length===9&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedStable2020Proof(s){const a=s.miaoliTaidong2020StableScope,expected={"proofFile":"reports/research-handoffs/20261226-2020-miaoli-taidong-stable-unlisted-villages/proof.json","proofSHA256":"896faa4bf060a9501797e7506dbeb235aaae10194aa53c7e4a80005efbd67dd9","date":"2019-11-21","exactElectionDayBoundary":false};if(s.year!==2020||s.office!=='legislative'||!['10005','10014'].includes(s.countyCode)||s.electionDate!=='2020-01-11'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2020 stable villages proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===(s.countyCode==='10005'?6:8)&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id)&&!s.units.some(x=>x.unitType==='combined'&&x.townCode===u.townCode&&x.nameOfficial.split('、').includes(u.nameOfficial));});}
function checkedNantou2020Proof(s){const a=s.nantou2020StableScope,expected={"proofFile":"reports/research-handoffs/20261226-2020-nantou-stable-unlisted-villages/proof.json","proofSHA256":"a3d5e101ec6363857a05cb08d3ac349c2f0efef13f23e2ec81dd1b70ff6adc61","date":"2019-11-21","exactElectionDayBoundary":false};if(s.year!==2020||s.office!=='legislative'||s.countyCode!=='10008'||s.electionDate!=='2020-01-11'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2020 stable villages proof digest');return JSON.parse(b)}),rows=p.shards[s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&rows?.length===18&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id)&&!s.units.some(x=>x.unitType==='combined'&&x.townCode===u.townCode&&x.nameOfficial.split('、').includes(u.nameOfficial));});}
function checkedNorth2020Proof(s){const a=s.north2020StableScope,expected={"proofFile":"reports/research-handoffs/20261226-2020-taipei-newtaipei-stable-unlisted-villages/proof.json","proofSHA256":"193158807f562cdfbc0af206281bfec4c07f83783592f436c5d4e5bda26767be","date":"2019-11-21","exactElectionDayBoundary":false};if(s.year!==2020||s.office!=='legislative'||!['63000','65000'].includes(s.countyCode)||s.electionDate!=='2020-01-11'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2020 stable villages proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===(s.countyCode==='63000'?2:3)&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id)&&!s.units.some(x=>x.unitType==='combined'&&x.townCode===u.townCode&&x.nameOfficial.split('、').includes(u.nameOfficial));});}
function checkedNamasia2012Proof(s){const a=s.namasia2012Reference,expected={"proofFile":"reports/research-handoffs/20261226-2012-namasia-town-code-reference/proof.json","proofSHA256":"462d1c5e1619011d985e4d4e0e3391907a71894eb72ee9ece3b95012eee931aa","date":"2011-01-01","exactElectionDayBoundary":false,"extraFile":"assets/village-history/2011-01-01/64000-2012-namasia-reference.json","extraSHA256":"3068f80e594559d707c36cf472612b02cdb2e8d3913f5651dbe36f5625619998"};if(s.year!==2012||s.countyCode!=='64000'||s.electionDate!=='2012-01-14'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(a.unitCodes||{}).length!==3||s.units.filter(u=>u.townCode==='64000380').length!==3)return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Namasia 2012 proof digest');return JSON.parse(b)}),rows=p.shards[s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry.positiveOverlap===0&&rows?.length===3&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&r.townCode==='64000000'&&r.newTownCode==='64000380'&&u.townCode===r.newTownCode&&['townOfficial','nameOfficial','sourceCode','originalReportingCode','originalReportingKey','referenceReportingKey','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedOldGlyph2012Proof(s){const a=s.oldGlyph2012Reference,expected={"proofFile":"reports/research-handoffs/20261226-2012-four-county-old-glyph-reuse/proof.json","proofSHA256":"c89abb9a9890f2fb1fc0eaaf39580d279f228e23b00f665807ca311e90d26ac4","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10016":{"oldFile":"assets/village-history/2011-01-01/10016-2012-reference.json","oldSHA256":"17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2","extraFile":"assets/village-history/2011-01-01/10016-2012-verified-old-glyph-reference.json","extraSHA256":"bc3be8f47d40951530e8c593088de0dcf2b0391ec236d897779d5fa63bd0c571"},"65000":{"oldFile":"assets/village-history/2011-01-01/65000-2012-reference.json","oldSHA256":"b64e87b84be7520f9e27a85b48e1214fa5326582c39611925c85d3c7fe8bdc4e","extraFile":"assets/village-history/2011-01-01/65000-2012-verified-old-glyph-reference.json","extraSHA256":"00605261d1bbdd3b5ddbc1761165d165787e37959bda846269eb690c1a78fdbd"},"66000":{"oldFile":"assets/village-history/2011-01-01/66000-2012-reference.json","oldSHA256":"8325bb2dfeeffc5408ca4ec66ee4272debede19806d688dfa40a421fdcc37ccd","extraFile":"assets/village-history/2011-01-01/66000-2012-verified-old-glyph-reference.json","extraSHA256":"c7566720482a983b67bbe270fc6712d0eb85fcdc3185b4f6e3c336a2dd886892"},"67000":{"oldFile":"assets/village-history/2011-01-01/67000-2012-reference.json","oldSHA256":"0629ecff887e3ae5d4fbdabe5af25d58635e2bdd92c87d1692425166bbcfb9a2","extraFile":"assets/village-history/2011-01-01/67000-2012-verified-old-glyph-reference.json","extraSHA256":"d998406b4b0179a61faa9a94bc4a129785328ebd298d41926c5a1e7b6ec25bb8"}},g=pins[s.countyCode];if(!g||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2012 old glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===({'65000':7,'66000':3,'67000':2,'10016':1}[s.countyCode])&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','referenceReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedYunlinGlyph2012Proof(s){const a=s.yunlinGlyph2012Reference,expected={"proofFile":"reports/research-handoffs/20261227-2012-yunlin-glyph-reference/proof.json","proofSHA256":"8049218ff49e8b644aa483896d33dccf0c44109b1bf435a2b263082075c81333","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10009":{"oldFile":"assets/village-history/2011-01-01/10009-2012-reference.json","oldSHA256":"184659d0963ad540b307c33b357ae5bcd3770be6e1b034a5fee40a9c53b43522","extraFile":"assets/village-history/2011-01-01/10009-2012-verified-yunlin-glyph-reference.json","extraSHA256":"acf134c34a9dc1dec6225e44de25b3c05faba0797492552757d4918bea2fe0b0"}},g=pins[s.countyCode];if(!g||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2012 Yunlin glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===5&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','referenceReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedMetroGlyph2008Proof(s){const a=s.metroGlyph2008Reference,expected={"proofFile":"reports/research-handoffs/20261227-2008-metro-old-glyph-reference/proof.json","proofSHA256":"a99f1e266a4c52813063c8a2a50eee52673accce07886d20aa37630352b447f6","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10001":{"oldFile":"assets/village-history/2011-01-01/10001-2008-stable-roster-reference.json","oldSHA256":"be41e7c4a968dced6d30a5b992b5dd7f112a292161b13ec9359ec313e77733ed","extraFile":"assets/village-history/2011-01-01/10001-2008-verified-old-glyph-reference.json","extraSHA256":"4ed0a562ea05bc9ebe5fe6decfb404e6cfa8a3f92594428d6629848979a47d17"},"10006":{"oldFile":"assets/village-history/2011-01-01/10006-2008-reference.json","oldSHA256":"f433e5f3f97dd81cb4d5620058c083060666a1a1d37c1277bd6afdca42535e77","extraFile":"assets/village-history/2011-01-01/10006-2008-verified-old-glyph-reference.json","extraSHA256":"6428b3588f1237180378dcdfda499330d2d5a7f301f45f4a788b9126ff301338"},"10011":{"oldFile":"assets/village-history/2011-01-01/10011-2008-reference.json","oldSHA256":"b4af59af254921d523ee7bbf11985df0325a69314a6598736309c55dd4aeaec9","extraFile":"assets/village-history/2011-01-01/10011-2008-verified-old-glyph-reference.json","extraSHA256":"8556d2911c576c824baa784b27fa4faf7b4b5eaf9aa47038dc30e4b2382bf937"},"10019":{"oldFile":"assets/village-history/2011-01-01/10019-2008-reference.json","oldSHA256":"9fec5c74a485153f175c6f84ed848700e96b5a9806d8e15ba100a407248ea209","extraFile":"assets/village-history/2011-01-01/10019-2008-verified-old-glyph-reference.json","extraSHA256":"1d733c0b1ccfbcb0826586e4806d4aeb95796974134803ae848a2828d7353074"}},g=pins[s.countyCode];if(!g||s.year!==2008||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2008 metro glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===({'10001':7,'10006':2,'10011':2,'10019':1}[s.countyCode])&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedCentralGlyph2009Proof(s){const a=s.centralGlyph2009Reference,expected={"proofFile":"reports/research-handoffs/20261227-2009-changhua-yunlin-glyph-reference/proof.json","proofSHA256":"1a45706096cb635c6799bf9a4b4a0383fd72d90ba963313a60846509b16a5fe9","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10007":{"oldFile":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","oldSHA256":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f","oldSupplementFile":"assets/village-history/2011-01-01/10007-2009-yuanlin-reference.json","oldSupplementSHA256":"cf2b7d488469f63d32da3a9997531dd74e3fed62801fe3c01ef9b08082d88c6f","extraFile":"assets/village-history/2011-01-01/10007-2009-verified-glyph-reference.json","extraSHA256":"34b41e807e21a5c841327035cad478387264c18e3ec464f4c0e16490ba0427b2"},"10009":{"oldFile":"assets/village-history/2011-01-01/10009-2009-mayor-reference.json","oldSHA256":"e78058c3531da96d0844f4fefa40a6f5736e2ecb827c73bc76e3b57611a544c8","oldSupplementFile":null,"oldSupplementSHA256":null,"extraFile":"assets/village-history/2011-01-01/10009-2009-verified-glyph-reference.json","extraSHA256":"43078d7cd3362f9a0a22c427ec9e208638f9f250956d16dcb30d50f84ac7816d"}},g=pins[s.countyCode];if(!g||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2009 central glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===({'10007':7,'10009':5}[s.countyCode])&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','archiveReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedSouthernCentralGlyph2012Proof(s){const a=s.southernCentralGlyph2012Reference,expected={"proofFile":"reports/research-handoffs/20261227-2012-southern-central-glyph-reference/proof.json","proofSHA256":"39ad2bde56fe72d1a1bdf7057685bc7dee1e7b4a06f0f27c048edff23caf5a09","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10007":{"oldFile":"assets/village-history/2011-01-01/10007-2012-stable-reference.json","oldSHA256":"369b53c1b3efa9bd063271c3fe786a47211b416f880f40e65d6cbfebe1cee9eb","oldSupplementFile":null,"oldSupplementSHA256":null,"extraFile":"assets/village-history/2011-01-01/10007-2012-southern-central-glyph-reference.json","extraSHA256":"7c3b5a14cdf32618d94b4de7432346da1a422a21e3ebb6be0a05534dbbe0efff"},"10008":{"oldFile":"assets/village-history/2011-01-01/10008-2012-reference.json","oldSHA256":"fb885ca87264cc65ceb7869ed7fb80f616a35c2c409368bd97f4d9f9a2d6b673","oldSupplementFile":"assets/village-history/2011-01-01/10008-2008-shared-retrace-reference.json","oldSupplementSHA256":"39376bf8162d30512ae99947914db16c9b908603851657de51850f6495957f4a","extraFile":"assets/village-history/2011-01-01/10008-2012-southern-central-glyph-reference.json","extraSHA256":"c339919f9a9f6855a7752b1550a0f3f758fe9a0c666f76fb4d07f6828880c3c8"},"10013":{"oldFile":"assets/village-history/2011-01-01/10013-2012-reference.json","oldSHA256":"4d83604fa84e696f7b932cfd288b5a60539c74f342afd353335bfe4b5c850c5b","oldSupplementFile":"assets/village-history/2011-01-01/10013-2012-whole-groups.json","oldSupplementSHA256":"bc6ee722f9d9ec5a77913bfb86a415b5897d1f95b602a77d923ab62161e30e37","extraFile":"assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json","extraSHA256":"7c6ec3ad23cfc08d1c2e62808226eb21838495596246df3e898a1d548ca1a285"},"10020":{"oldFile":"assets/village-history/2011-01-01/10020-2012-reference.json","oldSHA256":"7a3278380509d02958bfa0580533237384a489355de93ae03ca9faef11afcfc7","oldSupplementFile":null,"oldSupplementSHA256":null,"extraFile":"assets/village-history/2011-01-01/10020-2012-southern-central-glyph-reference.json","extraSHA256":"57e886a3120c739f6ca002f93bf9bd3eb2931c7e401a942b6db54bfd7708ba01"}},g=pins[s.countyCode];if(!g||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2012 southern central glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===({'10007':2,'10008':1,'10013':1,'10020':1}[s.countyCode])&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','referenceReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedCentralGlyph2008Proof(s){const a=s.centralGlyph2008Reference,expected={"proofFile":"reports/research-handoffs/20261227-2008-central-glyph-reference/proof.json","proofSHA256":"98eff33c2a3270f994cdd698408eb5e82edc17808b459e7cbdc32c6d6ac8c69d","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10007":{"oldFile":"assets/village-history/2011-01-01/10007-2008-stable-roster-reference.json","oldSHA256":"62df78272468c912bbbf4f82f8a5e0dcaa3d212149924e6a99e4d43d7d98c757","oldSupplementFile":null,"oldSupplementSHA256":null,"extraFile":"assets/village-history/2011-01-01/10007-2008-central-glyph-reference.json","extraSHA256":"b2b17a9f9aae6c3a85558f4da5b4f9d19ba91b425f5029ed9da75f2ea206c7ea"},"10008":{"oldFile":"assets/village-history/2011-01-01/10008-2008-reference.json","oldSHA256":"3a734b72d8f24e78720c71a22adabb8bc62ec0ccdaa7a2ed4f95500886a1b763","oldSupplementFile":"assets/village-history/2011-01-01/10008-2008-shared-retrace-reference.json","oldSupplementSHA256":"39376bf8162d30512ae99947914db16c9b908603851657de51850f6495957f4a","extraFile":"assets/village-history/2011-01-01/10008-2008-central-glyph-reference.json","extraSHA256":"7d544ac7962240645ac074c9b5509197b1e27e7bd1e4e3d33b12d8fd8993b851"},"10009":{"oldFile":"assets/village-history/2011-01-01/10009-2008-reference.json","oldSHA256":"b9ae2f26489cb4a9f5d51b5c963deee5491a28a733f6129a5a57c9ad2bfcc92b","oldSupplementFile":"assets/village-history/2011-01-01/10009-2008-taixi-glyph-one-reference.json","oldSupplementSHA256":"312f46363ae6ad248db47c7e450e3c2dafa9a0fd21478b6966b3e3cee2e6ade7","extraFile":"assets/village-history/2011-01-01/10009-2008-central-glyph-reference.json","extraSHA256":"15b96ca9b5313376b7e919b7577b3c396665755869276b7dc323df780582d64d"}},g=pins[s.countyCode];if(!g||s.year!==2008||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2008 central glyph proof digest');return JSON.parse(b)}),rows=p.shards[s.countyCode+':'+s.office+'-'+s.ballot]?.rows,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);return p.exactElectionDayBoundary===false&&p.geometry[s.countyCode].positiveOverlap===0&&rows?.length===({'10007':3,'10008':1,'10009':5}[s.countyCode])&&Object.keys(a.unitCodes||{}).length===rows.length&&rows.every(r=>{const u=s.units.find(x=>x.id===r.id);return u&&['sourceCode','originalReportingCode','originalReportingKey','referenceReportingKey','townCode','townOfficial','nameOfficial','districtCode'].every(k=>u[k]===r[k])&&u.sourceCode===null&&u.unitType==='village'&&u.boundaryStatus==='missing'&&eq(u.votes,r.votes)&&eq(u.statistics,r.statistics)&&a.unitCodes[r.id]===r.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,r.id);});}
function checkedPingtung2008WayaoProof(s){const a=s.pingtung2008WayaoReference,expected={"proofFile":"reports/research-handoffs/20261227-2008-pingtung-wayao-reference/proof.json","proofSHA256":"2fc88f06f4b8a1f79e23246030d7f151d6181d5d917c6f486192e111e6cbb42a","date":"2011-01-01","exactElectionDayBoundary":false},pins={"president":{"oldFile":"assets/village-history/2011-01-01/10013-2008-president-whole-groups.json","oldSHA256":"90696b6923f2951985cc1e6bcb506c35dc68f02f658a952c28654d12b0c5e1c6","extraFile":"assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json","extraSHA256":"7c6ec3ad23cfc08d1c2e62808226eb21838495596246df3e898a1d548ca1a285"},"legislative":{"oldFile":"assets/village-history/2011-01-01/10013-2008-legislative-whole-groups.json","oldSHA256":"8cb60e0e578b5525fa361ddeb160edea92551c6ff8ad833e633bfa050321b41d","extraFile":"assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json","extraSHA256":"7c6ec3ad23cfc08d1c2e62808226eb21838495596246df3e898a1d548ca1a285"}},g=pins[s.office];if(!g||s.year!==2008||s.countyCode!=='10013'||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2008 Pingtung Wayao proof digest');return JSON.parse(b)}),row=p.shards[s.office+'-'+s.ballot],u=row&&s.units.find(x=>x.id===row.unit.id);return !!(p.exactElectionDayBoundary===false&&p.topology.valid&&p.topology.comparisons.every(x=>x.positiveOverlap.length===0&&x.invalid.length===0&&x.failures.length===0)&&u&&JSON.stringify(u)===JSON.stringify(row.unit)&&Object.keys(a.unitCodes||{}).length===1&&a.unitCodes[u.id]===row.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
function checkedNantouPingtungGlyph2009Proof(s){const a=s.nantouPingtungGlyph2009Reference,expected={"proofFile":"reports/research-handoffs/20261227-2009-nantou-pingtung-glyph-reference/proof.json","proofSHA256":"9ed0a9919f5d711035d5d1a849149314ce78c75a08f5825a9d73feb9adc3c5c5","date":"2011-01-01","exactElectionDayBoundary":false},pins={"10008":{"oldSHA256":"1505f51faf2bf6e69d033e35c1232964d746f37a5077e29768e23838abea768f","oldSupplementSHA256":null,"extraFile":"assets/village-history/2011-01-01/10008-2012-southern-central-glyph-reference.json","extraSHA256":"c339919f9a9f6855a7752b1550a0f3f758fe9a0c666f76fb4d07f6828880c3c8","id":"10008040005","oldFile":"assets/village-history/2011-01-01/10008-2009-mayor-reference.json","oldSupplementFile":null},"10013":{"oldSHA256":"411c3d7c35fbb545ac058ce4216827e706ffc8f219579b592f9bad554a9e50a7","oldSupplementSHA256":"e5fe96cf2c1de87411f009c29552c37ce7d548a5802d4309b12320d246a842ba","extraFile":"assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json","extraSHA256":"7c6ec3ad23cfc08d1c2e62808226eb21838495596246df3e898a1d548ca1a285","id":"10013170001","oldFile":"assets/village-history/2011-01-01/10013-2009-mayor-reference.json","oldSupplementFile":"assets/village-history/2011-01-01/10013-2009-whole-groups.json"}},g=pins[s.countyCode];if(!g||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k])||Object.keys(g).some(k=>a[k]!==g[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2009 Nantou Pingtung glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+s.office+'-'+s.ballot],u=row&&s.units.find(x=>x.id===row.unit.id),t=p.topology[s.countyCode];return !!(p.exactElectionDayBoundary===false&&t.valid&&t.comparisons.every(x=>x.positiveOverlap.length===0&&x.invalid.length===0)&&u&&JSON.stringify(u)===JSON.stringify(row.unit)&&Object.keys(a.unitCodes||{}).length===1&&a.unitCodes[u.id]===row.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
function checkedEarlyCentralGlyphProof(s){const a=s.earlyCentralGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-2004-2005-central-glyph-reference/proof.json","proofSHA256":"90536ef03e4cec853c5ba0ccd1c225933353c7791c98eee4b2e7de38613c49f7","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![2004,2005].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2004/05 central glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedLate1990LocalGlyphProof(s){const a=s.late1990LocalGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1996-1998-local-glyph-reference/proof.json","proofSHA256":"7f128e8b32f47e8038b7c3a079beb38b584e38b83f91bfc16f1cf39876ef0944","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![1996,1997,1998].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1996/98 local glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedPreMillenniumMetroGlyphProof(s){const a=s.preMillenniumMetroGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1996-1998-metro-glyph-reference/proof.json","proofSHA256":"897c1b164bb4e1de22efd733b1d696e05cf73c4c26e96021b8c2ef211be4ffe3","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![1996,1998].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1996/98 metro glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedProvincial1994HistoricalGlyphProof(s){const a=s.provincial1994HistoricalGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1994-provincial-glyph22/proof.json","proofSHA256":"bff4fc8e55c68d7ea08670c03177d7902bd1d1ef5e7fb6aba72fa9ea16f1dcef","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.year!==1994||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1994 provincial glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedMayor1993HistoricalGlyphProof(s){const a=s.mayor1993HistoricalGlyphReference,expected={"proofFile":"reports/research-handoffs/20261228-1993-mayor-glyph11/proof.json","proofSHA256":"4e3ecb62e31f54290e89fc6bf67b6f1de28145690439a330b14218560f239bfc","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.year!==1993||s.office!=='mayor'||s.ballot!=='regional'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1993 mayor glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedTaipei1992HistoricalGlyphProof(s){const a=s.taipei1992HistoricalGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1992-taipei-glyph2/proof.json","proofSHA256":"60cd1ede8bc5299dd94d96d39211bfa29a6fb593414d16f3e9a6c7ac6c0f6edc","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.year!==1992||s.office!=='legislative'||s.ballot!=='regional'||s.countyCode!=='10001'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1992 Taipei glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.priorGeometryEvidence.priorTopology[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedPingtungEarlyWayaoProof(s){const a=s.pingtungEarlyWayaoReference,expected={"proofFile":"reports/research-handoffs/20261228-1995-2005-pingtung-wayao6/proof.json","proofSHA256":"27b0bbdd2bd8cf6d38f091ba2eae9be447842636aa96cdebf27ee93b4f0bd090","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.countyCode!=='10013'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1995-2005 Pingtung Wayao historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedPingtungWayaoNccuProof(s){const a=s.pingtungWayaoNccuReference,expected={"proofFile":"reports/research-handoffs/20261228-1992-2002-pingtung-wayao9/proof.json","proofSHA256":"788aaf13a9a520df4d52309cda3fb865090f285328c972c607f9da4b1217ced4","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.countyCode!=='10013'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1992-2002 Pingtung Wayao NCCU historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedPingtungWayao1993Proof(s){const a=s.pingtungWayao1993Reference,expected={"proofFile":"reports/research-handoffs/20261228-1993-pingtung-wayao1/proof.json","proofSHA256":"bb7c5220aa52255e657b8a4666c23de1cc98e209808f1866fcfd3f75a95c58d7","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.countyCode!=='10013'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1993 Pingtung Wayao historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedWestNorth2004Proof(s){const a=s.westNorth2004HistoricalReference,expected={"proofFile":"reports/research-handoffs/20261228-2004-2005-west-north-glyph12/proof.json","proofSHA256":"a38103fa18e8e33e94cff1a8cbfa1016a4e2ad5f7162d8f4b43685c7d2b50384","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||!['10001','10007','10011'].includes(s.countyCode)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2004-2005 west north glyph historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedWestNorthLegislativeMayorProof(s){const a=s.westNorthLegislativeMayorReference,expected={"proofFile":"reports/research-handoffs/20261228-2004-2005-regional-mayor-glyph8/proof.json","proofSHA256":"02597d21535827dc3f2b4f46727262a77755daf1615c6f151a61c47fa6ddb0c2","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||!['10001','10007','10011'].includes(s.countyCode)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2004 legislative 2005 mayor glyph historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedTaoyuan2005CouncilProof(s){const a=s.taoyuan2005CouncilReference,expected={"proofFile":"reports/research-handoffs/20261228-2005-taoyuan-council-stable195/proof.json","proofSHA256":"a9d1984aa881b83f1ebdf1655fcc199cb7b11497212a3f29e5ea4751919c07d4","date":"2011-01-01","exactElectionDayBoundary":false,"oldFile":"assets/village-history/2011-01-01/10003-2008-reference.json","oldSHA256":"daed52d815be4970471aeb92bda380b29779da0584ad8706315b7d3165a8408e","extraFile":"assets/village-history/2011-01-01/10003-2005-council-stable195-reference.json","extraSHA256":"c61ca0bf1d5482a409ab18f862ea7fd1165d6d3dd9ea83b2dffbe11c27a64113","oldShardSHA256":"b32e2191510d072270b9f545a1ad3c9a28dd5e11e2617840bcc9be40c9028849"};if(!a||s.countyCode!=='10003'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||Object.keys(a).length!==Object.keys(expected).length+1||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.taoyuan2005CouncilReference;/* The production evaluator adds only this exact manifest path to the otherwise immutable shard. */if(Object.hasOwn(old,'file')){if(old.file!=='assets/village-elections/2005-council-regional/10003.json')return false;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==expected.oldShardSHA256)return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2005 Taoyuan council proof digest');return JSON.parse(b)});if(!p||p.exactElectionDayBoundary!==false||p.geometry.selectedSHA256!==a.extraSHA256||p.geometry.maxIntersectionArea!==0||p.newReferences!==195||p.oldShardSHA256!==expected.oldShardSHA256)return false;const units=Object.fromEntries(Object.values(p.targetTownProof).flatMap(t=>Object.entries(t.rows).map(([id,r])=>[id,r.mapId])));if(JSON.stringify(units)!==JSON.stringify(a.unitCodes))return false;const b=read(a.extraFile,f=>{const z=fs.readFileSync(f);if(hash(z)!==a.extraSHA256)throw Error('2005 Taoyuan council geometry digest');return JSON.parse(z)});return b.length===195&&new Set(b.map(x=>x.id)).size===195&&Object.values(units).every(id=>b.some(f=>f.id===id));}
function checkedCentralCountyCouncilProof(s){const a=s.centralCountyCouncilReference,expected={"proofFile":"reports/research-handoffs/20261228-2005-central-council-glyph4/proof.json","proofSHA256":"736724b1be31b76cfb03a363c298738bd145c90b0b7582c82bfe535a5ca22c11","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||!['10007','10009'].includes(s.countyCode)||s.year!==2005||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2005 central county council glyph historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&JSON.stringify(a.oldFiles)===JSON.stringify(row.oldPlan.files)&&a.oldGlyphSHA256===(row.oldPlan.glyphReferenceSHA256||null)&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedWestNorthCountyCouncilProof(s){const a=s.westNorthCountyCouncilReference,expected={"proofFile":"reports/research-handoffs/20261228-2005-taipei-council-glyph3/proof.json","proofSHA256":"14aa998db218c6a751b1ccd8e3e117dea9414522a3e759c026cf97d329de6f0a","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.countyCode!=='10001'||s.year!==2005||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2005 assembly party glyph historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&JSON.stringify(a.oldFiles)===JSON.stringify(row.oldPlan.files)&&a.oldGlyphSHA256===(row.oldPlan.glyphReferenceSHA256||null)&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedWestNorthNationalAssemblyProof(s){const a=s.westNorthNationalAssemblyReference,expected={"proofFile":"reports/research-handoffs/20261228-2005-assembly-party-glyph5/proof.json","proofSHA256":"9062d7dd1c199b92f00a9d6c16cc6f4ff4d1df0128623d0ee5459151246fd993","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||!['10001','10007','10011'].includes(s.countyCode)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2005 assembly party glyph historical proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&JSON.stringify(a.oldFiles)===JSON.stringify(row.oldPlan.files)&&a.oldGlyphSHA256===(row.oldPlan.glyphReferenceSHA256||null)&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedMillenniumHistoricalGlyphProof(s){const a=s.millenniumHistoricalGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1995-2000-historical-glyph24/proof.json","proofSHA256":"4e09c8ed96615bdbab2e554d95e04a7a55370ce8418648def545e6b29bf16eca","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![1995,2000].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1995/2000 historical glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedPreMillenniumCentralGlyphProof(s){const a=s.preMillenniumCentralGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-1996-1998-central-glyph-reference/proof.json","proofSHA256":"eecf7865a5531d9a39fccaa4a5dd72d2e2c8e33c36fb3c4a7f207ddbdfad9564","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![1996,1998].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('1996/98 central glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function checkedEarlierCentralGlyphProof(s){const a=s.earlierCentralGlyphReference,expected={"proofFile":"reports/research-handoffs/20261227-2001-2002-central-glyph-reference/proof.json","proofSHA256":"e3562911c062514dbe795a0e6a4372ff0a955911579faa0d77b59c8308f5487e","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||![2001,2002].includes(s.year)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return false;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2001/02 central glyph proof digest');return JSON.parse(b)}),row=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')];return !!(row&&s.electionDate===row.electionDate&&p.exactElectionDayBoundary===false&&a.oldFile===row.oldPlan.files[0]&&a.oldSHA256===row.oldPlan.sha256&&a.extraFile===row.extraFile&&a.extraSHA256===row.extraSHA256&&Object.keys(a.unitCodes||{}).length===row.rows.length&&row.rows.every(z=>{const u=s.units.find(x=>x.id===z.unit.id),t=p.topology[s.countyCode]?.[z.geoId];return t?.valid&&!t.invalid.length&&!t.positiveOverlap.length&&u&&JSON.stringify(u)===JSON.stringify(z.unit)&&a.unitCodes[u.id]===z.geoId&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id);}));}
function restorePingtungWayaoIndigenous(s){const a=s.pingtungWayaoIndigenousReference,expected={"proofFile":"reports/research-handoffs/20261228-2004-pingtung-indigenous-wayao2/proof.json","proofSHA256":"458c8143e80457443ae83e93c8a45cb301e4d639c71939bca3959a627d921b53","date":"2011-01-01","exactElectionDayBoundary":false};if(!a||s.countyCode!=='10013'||s.year!==2004||s.office!=='legislative'||!['plains','mountain'].includes(s.ballot)||s.nature!=='regular'||Object.keys(expected).some(k=>a[k]!==expected[k]))return null;const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('2004 Pingtung indigenous Wayao historical proof digest');return JSON.parse(b)}),r=p.shards[s.countyCode+':'+[s.year,s.office,s.ballot].join('-')],z=r?.rows[0],t=p.topology[s.countyCode]?.[z?.geoId];if(!z||s.electionDate!==r.electionDate||JSON.stringify(s.coverage)!==JSON.stringify({...r.originalCoverage,unresolvedUnits:r.originalCoverage.unresolvedUnits-1})||p.exactElectionDayBoundary!==false||a.oldFile!==r.oldPlan.files[0]||a.oldSHA256!==r.oldPlan.sha256||a.extraFile!==r.extraFile||a.extraSHA256!==r.extraSHA256||Object.keys(a.unitCodes||{}).length!==1||a.unitCodes[z.unit.id]!==z.geoId||Object.hasOwn(s.historicalReferenceScope.unitCodes,z.unit.id)||!t?.valid||t.invalid.length||t.positiveOverlap.length||JSON.stringify(z.unit)!==JSON.stringify({...z.oldUnit,unitType:'village'})||z.oldUnit.unitType!=='unresolved'||JSON.stringify(s.units.find(u=>u.id===z.unit.id))!==JSON.stringify(z.unit))return null;const old={...s,coverage:r.originalCoverage,units:s.units.map(u=>u.id===z.unit.id?z.oldUnit:u)};delete old.pingtungWayaoIndigenousReference;return old;}

const mc2005CouncilProofDescriptor={"proofFile":"reports/research-handoffs/20261228-2005-miaoli-changhua-council-stable61/proof.json","proofSHA256":"6f41863cd140b562db64dcd79c71fcc3228e116748c1fb341ab3d1f142b51de9","date":"2011-01-01","exactElectionDayBoundary":false}, mc2005CouncilProofPins={"10005":{"oldFiles":["assets/village-history/2011-01-01/10005-2008-reference.json"],"oldSHA256s":["fa6eb36c0930842d77fd62ff0798d38be8aae046ad5122fe8e141a69f1accadf"],"oldShardSHA256":"ef9620eb02d521e027c3cabeb3fbf7a4d5761a500005b912834e56f8d17a3ee7","extraFile":"assets/village-history/2011-01-01/10005-2005-council-stable-roster-reference.json","extraSHA256":"615f3a2c7b2389333beb3dfba508e9589ceef40a4569eb38757c0391172f1bda","unitCodes":{"01:005:04:011:0161":"10005040001","01:005:04:011:0162":"10005040002","01:005:04:011:0163":"10005040003","01:005:04:011:0164":"10005040004","01:005:04:011:0165":"10005040005","01:005:04:011:0166":"10005040006","01:005:04:011:0167":"10005040007","01:005:04:011:0168":"10005040008","01:005:04:011:0170":"10005040010","01:005:04:011:0171":"10005040023","01:005:04:011:0172":"10005040011","01:005:04:011:0173":"10005040012","01:005:04:011:0174":"10005040013","01:005:04:011:0175":"10005040014","01:005:04:011:0176":"10005040015","01:005:04:011:0177":"10005040016","01:005:04:011:0178":"10005040017","01:005:04:011:0180":"10005040019","01:005:04:011:0181":"10005040020","01:005:04:011:0182":"10005040021","01:005:04:011:0183":"10005040022"}},"10007":{"oldFiles":["assets/village-history/2011-01-01/10007-2008-reference.json","assets/village-history/2011-01-01/10007-2005-council-glyph-reference.json"],"oldSHA256s":["763c58be49f17f7d110d86a578d30fd8ccbe9e2d4a84b17b4f8c1c2350384c4b","9e7ae8561fbd268d3b0649c2f2484502e7afb2d6ab447c7392df81843263134d"],"oldShardSHA256":"7291c7a2da8bc0c0061b296fdafb909f8f91951d0cc8efa8085589e69b87cf2a","extraFile":"assets/village-history/2011-01-01/10007-2005-council-stable-roster-reference.json","extraSHA256":"50428048613644bf8e7df14698d914c0e375e3b8369c848702734620ed8e521e","unitCodes":{"01:007:04:010:0225":"10007100001","01:007:04:010:0226":"10007100002","01:007:04:010:0227":"10007100003","01:007:04:010:0228":"10007100004","01:007:04:010:0229":"10007100005","01:007:04:010:0230":"10007100006","01:007:04:010:0231":"10007100007","01:007:04:010:0232":"10007100008","01:007:04:010:0233":"10007100009","01:007:04:010:0234":"10007100010","01:007:04:010:0235":"10007100011","01:007:04:010:0236":"10007100012","01:007:04:010:0237":"10007100013","01:007:04:010:0238":"10007100014","01:007:04:010:0239":"10007100015","01:007:04:010:0240":"10007100016","01:007:04:010:0241":"10007100040","01:007:04:010:0242":"10007100041","01:007:04:010:0243":"10007100017","01:007:04:010:0244":"10007100018","01:007:04:010:0245":"10007100019","01:007:04:010:0246":"10007100037","01:007:04:010:0247":"10007100038","01:007:04:010:0248":"10007100039","01:007:04:010:0249":"10007100020","01:007:04:010:0250":"10007100021","01:007:04:010:0251":"10007100022","01:007:04:010:0252":"10007100023","01:007:04:010:0253":"10007100024","01:007:04:010:0254":"10007100025","01:007:04:010:0255":"10007100026","01:007:04:010:0256":"10007100027","01:007:04:010:0257":"10007100028","01:007:04:010:0258":"10007100029","01:007:04:010:0260":"10007100031","01:007:04:010:0261":"10007100032","01:007:04:010:0262":"10007100033","01:007:04:010:0263":"10007100034","01:007:04:010:0264":"10007100035","01:007:04:010:0265":"10007100036"}}};
function checkedMC2005CouncilProof(s){const a=s.miaoliChanghua2005CouncilReference,r=mc2005CouncilProofPins[s.countyCode];if(!a||!r||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...mc2005CouncilProofDescriptor,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.miaoliChanghua2005CouncilReference;const sourceFile='assets/village-elections/2005-council-regional/'+s.countyCode+'.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2005 Miaoli Changhua council proof digest');return JSON.parse(b)}),q=p.counties[s.countyCode];if(!q||p.exactElectionDayBoundary!==false||q.maxIntersectionArea!==0||q.shard!==sourceFile||q.shardSHA256!==r.oldShardSHA256||q.newFile!==r.extraFile||q.newSHA256!==r.extraSHA256||JSON.stringify(q.oldFiles)!==JSON.stringify(r.oldFiles)||JSON.stringify(q.oldSHA256s)!==JSON.stringify(r.oldSHA256s)||JSON.stringify(Object.fromEntries(Object.entries(q.rows).map(([id,z])=>[id,z.mapId])))!==JSON.stringify(r.unitCodes))return null;
 const f=read(r.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.extraSHA256)throw Error('2005 Miaoli Changhua council map digest');return JSON.parse(b)});if(f.length!==Object.keys(r.unitCodes).length||new Set(f.map(x=>x.id)).size!==f.length||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const hs2005CouncilProofDescriptor={"proofFile":"reports/research-handoffs/20261228-2005-hsinchu-council-stable22/proof.json","proofSHA256":"274fe472a744414474f0439337a96128fd12c820c72c95eac954b371441bdc7b","date":"2011-01-01","exactElectionDayBoundary":false},hs2005CouncilProofPins={"10004":{"oldFiles":["assets/village-history/2011-01-01/10004-2008-reference.json"],"oldSHA256s":["70e7b44e285f811e030eb388d9068d14dd9e6ad5466304c039b1dd029682e9ae"],"oldShardSHA256":"301f12aee7a842b87a8d291be5cc802dd3f52d844bc461f1821e0af4240ca92d","extraFile":"assets/village-history/2011-01-01/10004-2005-council-stable-roster-reference.json","extraSHA256":"dd8bde787884b7faa940632b3c0023cb44209bc809ca140dccd2cb481ade2a6f","unitCodes":{"01:004:03:006:0112":"10004060001","01:004:03:006:0113":"10004060002","01:004:03:006:0114":"10004060003","01:004:03:006:0115":"10004060004","01:004:03:006:0116":"10004060006","01:004:03:006:0117":"10004060009","01:004:03:006:0118":"10004060005","01:004:03:006:0119":"10004060007","01:004:03:006:0120":"10004060008","01:004:03:006:0121":"10004060012","01:004:03:006:0122":"10004060013","01:004:03:006:0123":"10004060010","01:004:03:006:0124":"10004060011","01:004:08:010:0157":"10004100001","01:004:08:010:0158":"10004100002","01:004:08:010:0159":"10004100003","01:004:08:010:0160":"10004100004","01:004:08:010:0161":"10004100006","01:004:08:010:0162":"10004100005","01:004:08:010:0163":"10004100008","01:004:08:010:0164":"10004100009","01:004:08:010:0165":"10004100007"}}};
const cy2008ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2008-chiayi-county-glyph4/proof.json","proofSHA256":"dcc3bb0b26645dacae879fcd57edd476bda150ae46f36ad6ca300b6356d2f1d3","date":"2011-01-01","exactElectionDayBoundary":false},cy2008ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10010-2008-reference.json","oldSHA256":"0e198f1805efc5862492c0d01d72418d095a2d31541cfbe85135480cc6431bd9","extraFile":"assets/village-history/2011-01-01/10010-2009-verified-glyph4-reference.json","extraSHA256":"1f1de6e5af8f49bdf53cbef82821c3196e399ed2fa4e7b8541b1dae9c5b44b95"},cy2008ProofPins={"president-regional":{"oldShardSHA256":"8403191b4734b335220f3de03758eb758d8aeabe7a003c185b02639aa44b2c28","unitCodes":{"03:010:00:003:0060":"10010020012","03:010:00:011:0221":"10010150010","03:010:00:011:0230":"10010150015","03:010:00:013:0272":"10010050023"}},"legislative-regional":{"oldShardSHA256":"257bf86adc2bf5d293eadf69363c5932757cd575b7a070cefab7b44319737d0e","unitCodes":{"03:010:01:003:0061":"10010020012","03:010:02:011:0222":"10010150010","03:010:02:011:0231":"10010150015","03:010:02:013:0273":"10010050023"}},"legislative-party":{"oldShardSHA256":"4933b6769a1398db1e91fc0c7327723918523165d8109546a626d315ad7e47ff","unitCodes":{"03:010:00:003:0061":"10010020012","03:010:00:011:0222":"10010150010","03:010:00:011:0231":"10010150015","03:010:00:013:0273":"10010050023"}},"legislative-mountain":{"oldShardSHA256":"97383256df5f17d544a6c2951ee94406a83ffd974af7b639fb24c489d67cbb8d","unitCodes":{"03:010:00:003:0061":"10010020012","03:010:00:011:0222":"10010150010","03:010:00:011:0231":"10010150015","03:010:00:013:0273":"10010050023"}},"legislative-plains":{"oldShardSHA256":"c004d90d2a027cf2a544ddfaf3f23abf0fdd957e554a77efec0021cd2ba7c716","unitCodes":{"03:010:00:003:0061":"10010020012","03:010:00:011:0222":"10010150010","03:010:00:011:0231":"10010150015","03:010:00:013:0273":"10010050023"}}};
function checkedCY2008Proof(s){const a=s.chiayi2008CountyGlyphReference,k=s.office+'-'+s.ballot,r=cy2008ProofPins[k];if(!a||!r||s.countyCode!=='10010'||s.year!==2008||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...cy2008ProofDescriptor,...cy2008ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.chiayi2008CountyGlyphReference;const sourceFile='assets/village-elections/2008-'+k+'/10010.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2008 Chiayi proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==353||g.priorGeometryEqual!==353||g.topologyValidCount!==357||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(cy2008ProofGeometry).some(k=>g[k]!==cy2008ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2008 Chiayi map digest');return JSON.parse(b)});if(f.length!==4||new Set(f.map(x=>x.id)).size!==4||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const cy0405ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2004-2005-chiayi-county-glyph4/proof.json","proofSHA256":"81d6bde6c68cded599969d256ec6448aa52e7576b82b9c6c4a69f9621977df33","date":"2011-01-01","exactElectionDayBoundary":false},cy0405ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10010-2008-reference.json","oldSHA256":"0e198f1805efc5862492c0d01d72418d095a2d31541cfbe85135480cc6431bd9","extraFile":"assets/village-history/2011-01-01/10010-2009-verified-glyph4-reference.json","extraSHA256":"1f1de6e5af8f49bdf53cbef82821c3196e399ed2fa4e7b8541b1dae9c5b44b95"},cy0405ProofPins={"2004-legislative-regional":{"oldShardSHA256":"e213f5d68c4df0e4885b63bed12c4a200e5ca19ff4b2c525db4b2aaa7b1e1278","unitCodes":{"03:010:01:002:0030":"10010020012","03:010:01:005:0106":"10010050023","03:010:01:015:0318":"10010150010","03:010:01:015:0327":"10010150015"}},"2005-mayor-regional":{"oldShardSHA256":"540368b3a4ff94398951e8dcb98670e0cef7ac85a35d2a9156c6df2691694e56","unitCodes":{"10:010:00:020:0175":"10010020012","10:010:00:050:0076":"10010050023","10:010:00:150:0152":"10010150010","10:010:00:150:0161":"10010150015"}},"2005-council-regional":{"oldShardSHA256":"a05b8ac781c89a2f8288112bc70209687def1b1702705098da08e57a6ef2bcd2","unitCodes":{"01:010:02:004:0076":"10010050023","01:010:03:008:0152":"10010150010","01:010:03:008:0161":"10010150015","01:010:04:009:0175":"10010020012"}},"2005-township-regional":{"oldShardSHA256":"c5c5d9b671cd25a9a4778d0516d5785da1a3b4903560f35c7376d16642ca8239","unitCodes":{"01:010:00:004:0076":"10010050023","01:010:00:008:0152":"10010150010","01:010:00:008:0161":"10010150015","01:010:00:009:0175":"10010020012"}}};
function checkedCY0405Proof(s){const a=s.chiayi0405CountyGlyphReference,k=s.year+'-'+s.office+'-'+s.ballot,r=cy0405ProofPins[k];if(!a||!r||s.countyCode!=='10010'||![2004,2005].includes(s.year)||s.electionDate!==(s.year===2004?'2004-12-11':'2005-12-03')||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...cy0405ProofDescriptor,...cy0405ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.chiayi0405CountyGlyphReference;const sourceFile='assets/village-elections/'+k+'/10010.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2004/05 Chiayi proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==353||g.priorGeometryEqual!==353||g.topologyValidCount!==357||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(cy0405ProofGeometry).some(k=>g[k]!==cy0405ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2008 Chiayi map digest');return JSON.parse(b)});if(f.length!==4||new Set(f.map(x=>x.id)).size!==4||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const yl2012ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2012-yuanlin-dafeng/proof.json","proofSHA256":"720d120ab2a9d685c3a146966409845e9a82b54bcc1f37dd6be9775e146d292e","date":"2011-01-01","exactElectionDayBoundary":false},yl2012ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10007-2012-stable-reference.json","oldSHA256":"369b53c1b3efa9bd063271c3fe786a47211b416f880f40e65d6cbfebe1cee9eb","priorExtraFile":"assets/village-history/2011-01-01/10007-2012-southern-central-glyph-reference.json","priorExtraSHA256":"7c3b5a14cdf32618d94b4de7432346da1a422a21e3ebb6be0a05534dbbe0efff","extraFile":"assets/village-history/2011-01-01/10007-2012-yuanlin-dafeng-reference.json","extraSHA256":"efcfe8eb83e86c088d9d865b7284282946ab5eb5aa2cdcff8a493d5797950da7"},yl2012ProofPins={"president-regional":{"oldShardSHA256":"ca510bb15f402741cdab69dbdcbf90f5f1dde124d393183a303585a7bd74423a","unitCodes":{"06:005:00:021:0447":"10007100030"}},"legislative-regional":{"oldShardSHA256":"3f9677e803da02123a95fb86090ce922966d19e7f6b934ef1d4078cc4a80242e","unitCodes":{"06:005:04:021:0447":"10007100030"}},"legislative-party":{"oldShardSHA256":"c8b913528691d115b0dd15e557a42f6630fb21960ec609c4bbb13ed0d3342812","unitCodes":{"06:005:00:021:0447":"10007100030"}},"legislative-mountain":{"oldShardSHA256":"88260a47beb9ac73880f8756a072584b84a3fc84a411dcfd1cc54333f0cd4dca","unitCodes":{"06:005:00:021:0447":"10007100030"}},"legislative-plains":{"oldShardSHA256":"bacc5448f46bf2bc1708541a19a4cf1bb2c2c4275302ffc8ee85f742f042fb11","unitCodes":{"06:005:00:021:0447":"10007100030"}}};
function checkedYL2012Proof(s){const a=s.yuanlin2012DafengReference,k=s.office+'-'+s.ballot,r=yl2012ProofPins[k];if(!a||!r||s.countyCode!=='10007'||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...yl2012ProofDescriptor,...yl2012ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.yuanlin2012DafengReference;const sourceFile='assets/village-elections/2012-'+k+'/10007.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2012 Yuanlin Dafeng proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==588||g.priorGeometryEqual!==588||g.topologyValidCount!==589||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(yl2012ProofGeometry).some(k=>g[k]!==yl2012ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2012 Yuanlin Dafeng map digest');return JSON.parse(b)});if(f.length!==1||new Set(f.map(x=>x.id)).size!==1||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const tf2012ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2012-miaoli-toufen-three/proof.json","proofSHA256":"b09767f2a80c8bb3c68d1c7b148e7dc70337c066a3ba12404a8f342273c50783","date":"2011-01-01","exactElectionDayBoundary":false},tf2012ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10005-2012-stable-reference.json","oldSHA256":"24914689483f95abbd67d2099e815a1944a0de5cee33d2ddd008edfebfc3e93e","extraFile":"assets/village-history/2011-01-01/10005-2012-toufen-three-reference.json","extraSHA256":"c08c3b489cc73fc4c8964e3a35ecc16e912ec6266c67826ee32ecaf2e0d5649f"},tf2012ProofPins={"president-regional":{"oldShardSHA256":"6a85a5a78466a5d1ff547cfc9c45617256be4eec65c44b50519bd586e8bbcf06","unitCodes":{"06:004:00:009:0149":"10005050031","06:004:00:009:0150":"10005050032","06:004:00:009:0154":"10005050017"}},"legislative-regional":{"oldShardSHA256":"45cae124679c935983ee3a7155c5217d1c1a03c8fcf1b8efa3d01c197f2bccf4","unitCodes":{"06:004:02:009:0149":"10005050031","06:004:02:009:0150":"10005050032","06:004:02:009:0154":"10005050017"}},"legislative-party":{"oldShardSHA256":"17b1235a672bbcf5783c4b7bee15dad3d1754f46744639f1b72887f0cf80ba42","unitCodes":{"06:004:00:009:0149":"10005050031","06:004:00:009:0150":"10005050032","06:004:00:009:0154":"10005050017"}},"legislative-plains":{"oldShardSHA256":"6ae223771cc7889ce259a1dafb32315cefee25aaae240694b76a2cbac84ab3e8","unitCodes":{"06:004:00:009:0149":"10005050031","06:004:00:009:0150":"10005050032","06:004:00:009:0154":"10005050017"}},"legislative-mountain":{"oldShardSHA256":"1a1c2d43365c12e61873fdc91a8c40a0e8fe1bd72cbb1e2cb2fde2c8d4a89b1c","unitCodes":{"06:004:00:009:0149":"10005050031","06:004:00:009:0150":"10005050032","06:004:00:009:0154":"10005050017"}}};
const cy2009ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2009-chiayi-county-glyph4/proof.json","proofSHA256":"e4cc67b984a5841d6e389c974d6e86679fed2451c10f2662899dc587e3e4e2c8","date":"2011-01-01","exactElectionDayBoundary":false},cy2009ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10010-2009-mayor-reference.json","oldSHA256":"75fe31a7c97e34db70f2dc1a69a08c6c5bdb65da314788b95a138dbc71fdb3c9","extraFile":"assets/village-history/2011-01-01/10010-2009-verified-glyph4-reference.json","extraSHA256":"1f1de6e5af8f49bdf53cbef82821c3196e399ed2fa4e7b8541b1dae9c5b44b95"},cy2009ProofPins={"council-mountain":{"oldShardSHA256":"2950e4197709e6425ab39041fd6a6012592c91ff4da2e3b5fc81fac01068201c","unitCodes":{"10:010:07:020:0175":"10010020012","10:010:07:050:0076":"10010050023","10:010:07:150:0152":"10010150010","10:010:07:150:0161":"10010150015"}},"council-regional":{"oldShardSHA256":"5490f1cae6c90b32f30352073f9c8aafd9e729122524901886ad74df30492f91","unitCodes":{"10:010:04:020:0175":"10010020012","10:010:02:050:0076":"10010050023","10:010:03:150:0152":"10010150010","10:010:03:150:0161":"10010150015"}},"mayor-regional":{"oldShardSHA256":"c7783f9bf951f11569bf90c8c0a6f0ed7e0b8d047581ad983dff50e08b0e71e6","unitCodes":{"10:010:00:020:0175":"10010020012","10:010:00:050:0076":"10010050023","10:010:00:150:0152":"10010150010","10:010:00:150:0161":"10010150015"}},"township-regional":{"oldShardSHA256":"3a4d6f4e58e7ada2e1f196e3512b20a3a724f29947517aec5697a5a78fa85e20","unitCodes":{"10:010:00:020:0175":"10010020012","10:010:00:050:0076":"10010050023","10:010:00:150:0152":"10010150010","10:010:00:150:0161":"10010150015"}}};
const yl2009ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2009-yuanlin-dafeng/proof.json","proofSHA256":"dbae2ade3dbfaa3c77a3cea43c7ae4acd8347e906facd74a65f17e52e30d34d3","date":"2011-01-01","exactElectionDayBoundary":false},yl2009ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10007-2009-mayor-reference.json","oldSHA256":"bb1054e9ade850ec244950cdcd8b4f6809ac4bd3a798d9d0daed50e8acfc9a5f","priorExtraFile":"assets/village-history/2011-01-01/10007-2009-yuanlin-reference.json","priorExtraSHA256":"cf2b7d488469f63d32da3a9997531dd74e3fed62801fe3c01ef9b08082d88c6f","priorGlyphFile":"assets/village-history/2011-01-01/10007-2009-verified-glyph-reference.json","priorGlyphSHA256":"34b41e807e21a5c841327035cad478387264c18e3ec464f4c0e16490ba0427b2","extraFile":"assets/village-history/2011-01-01/10007-2009-yuanlin-dafeng-reference.json","extraSHA256":"0deea05ec6a28eb76bd574a738fa07d78cb0309e3b8a69cb7a59da69f290c808"},yl2009ProofPins={"mayor-regional":{"oldShardSHA256":"56da857e37c8b93bea47a080ee0bfea802e2d757ec8cc791d141c82badc1d27b","unitCodes":{"10:007:00:10A:0260":"10007100030"}},"council-regional":{"oldShardSHA256":"1cddacd605c0dbcb9d0bcf4317427f4785dcb2f0b929fa8b9ef2c36eb373a616","unitCodes":{"10:007:04:10A:0260":"10007100030"}},"township-regional":{"oldShardSHA256":"dea3f7b9c40baaad85ddd576eebaaa3f397c4128fe8d7db13a74120fa41cd579","unitCodes":{"10:007:00:10A:0260":"10007100030"}},"council-plains":{"oldShardSHA256":"ff57f58b435766958167bdc4719b84ba205cc7617e3a35b11f20a5923cffb43e","unitCodes":{"10:007:09:10A:0260":"10007100030"}}};
function checkedCY2009Proof(s){const a=s.chiayi2009CountyGlyphReference,k=s.office+'-'+s.ballot,r=cy2009ProofPins[k];if(!a||!r||s.countyCode!=='10010'||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...cy2009ProofDescriptor,...cy2009ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.chiayi2009CountyGlyphReference;const sourceFile='assets/village-elections/2009-'+k+'/10010.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2009 Chiayi proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==353||g.priorGeometryEqual!==353||g.topologyValidCount!==357||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(cy2009ProofGeometry).some(k=>g[k]!==cy2009ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2009 Chiayi map digest');return JSON.parse(b)});if(f.length!==4||new Set(f.map(x=>x.id)).size!==4||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const cy2012ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2012-chiayi-county-glyph4/proof.json","proofSHA256":"cae1991d4b8251b6667b5aa57cbd595dec7c82edfb30cd055ace01fb45c5493c","date":"2011-01-01","exactElectionDayBoundary":false},cy2012ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10010-2012-reference.json","oldSHA256":"bb3b682ef6f84bd489b2e3ce1f7abe02accdbb45e3a82ba76da3a30cbc98c943","extraFile":"assets/village-history/2011-01-01/10010-2009-verified-glyph4-reference.json","extraSHA256":"1f1de6e5af8f49bdf53cbef82821c3196e399ed2fa4e7b8541b1dae9c5b44b95"},cy2012ProofPins={"legislative-mountain":{"oldShardSHA256":"9d08076b1a090f3f434b1834e7046cb3a87a952e71bcfd226709b64fa52e3755","unitCodes":{"06:008:00:003:0060":"10010020012","06:008:00:013:0272":"10010050023","06:008:00:011:0221":"10010150010","06:008:00:011:0230":"10010150015"}},"legislative-party":{"oldShardSHA256":"a892b8af84569609255c33032c10c12dffa190a3079d615feb03515c6b0bb566","unitCodes":{"06:008:00:003:0060":"10010020012","06:008:00:013:0272":"10010050023","06:008:00:011:0221":"10010150010","06:008:00:011:0230":"10010150015"}},"legislative-plains":{"oldShardSHA256":"971a774947010751ebc2b76f2bee72729f51a7c12a7b0228d3b35b8d736a6800","unitCodes":{"06:008:00:003:0060":"10010020012","06:008:00:013:0272":"10010050023","06:008:00:011:0221":"10010150010","06:008:00:011:0230":"10010150015"}},"legislative-regional":{"oldShardSHA256":"045275a611a6847f51577d129cd41de95e3c16e62fd355c63ae4ee49308db302","unitCodes":{"06:008:01:003:0060":"10010020012","06:008:02:013:0272":"10010050023","06:008:02:011:0221":"10010150010","06:008:02:011:0230":"10010150015"}},"president-regional":{"oldShardSHA256":"5a753760de2cfc9d43b004f002ef817efea5c654eb3ef33d88e71bc5af3d878e","unitCodes":{"06:008:00:003:0060":"10010020012","06:008:00:013:0272":"10010050023","06:008:00:011:0221":"10010150010","06:008:00:011:0230":"10010150015"}}};
function checkedCY2012Proof(s){const a=s.chiayi2012CountyGlyphReference,k=s.office+'-'+s.ballot,r=cy2012ProofPins[k];if(!a||!r||s.countyCode!=='10010'||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...cy2012ProofDescriptor,...cy2012ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.chiayi2012CountyGlyphReference;const sourceFile='assets/village-elections/2012-'+k+'/10010.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2012 Chiayi proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==353||g.priorGeometryEqual!==353||g.topologyValidCount!==357||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(cy2012ProofGeometry).some(k=>g[k]!==cy2012ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2012 Chiayi map digest');return JSON.parse(b)});if(f.length!==4||new Set(f.map(x=>x.id)).size!==4||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
function checkedYL2009Proof(s){const a=s.yuanlin2009DafengReference,k=s.office+'-'+s.ballot,r=yl2009ProofPins[k];if(!a||!r||s.countyCode!=='10007'||s.year!==2009||s.electionDate!=='2009-12-05'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...yl2009ProofDescriptor,...yl2009ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.yuanlin2009DafengReference;const sourceFile='assets/village-elections/2009-'+k+'/10007.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2009 Yuanlin proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==588||g.priorGeometryEqual!==588||g.topologyValidCount!==589||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(yl2009ProofGeometry).some(k=>g[k]!==yl2009ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2009 Yuanlin map digest');return JSON.parse(b)});if(f.length!==1||new Set(f.map(x=>x.id)).size!==1||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const yl2008ProofDescriptor={"proofFile":"reports/research-handoffs/20261229-2008-yuanlin-dafeng/proof.json","proofSHA256":"9e0a852e9934578b477f048fea30cbbc89c7cc9cc1202eb21c682d70f61131e1","date":"2011-01-01","exactElectionDayBoundary":false},yl2008ProofGeometry={"oldFile":"assets/village-history/2011-01-01/10007-2008-stable-roster-reference.json","oldSHA256":"62df78272468c912bbbf4f82f8a5e0dcaa3d212149924e6a99e4d43d7d98c757","priorExtraFile":"assets/village-history/2011-01-01/10007-2008-central-glyph-reference.json","priorExtraSHA256":"b2b17a9f9aae6c3a85558f4da5b4f9d19ba91b425f5029ed9da75f2ea206c7ea","extraFile":"assets/village-history/2011-01-01/10007-2008-yuanlin-dafeng-reference.json","extraSHA256":"e10c6e5b4634b9a85504c62b279f28494730f51a77a3ac4725210bc9d9048907"},yl2008ProofPins={"president-regional":{"oldShardSHA256":"8e671eb5e65a5cc824c65390f6afa15a21b3b30553c2084610d393767a8205fc","unitCodes":{"03:007:00:021:0476":"10007100030"}},"legislative-regional":{"oldShardSHA256":"98c846bed95129732841d292ad0ef6a3498c8c0681dd70ccaa4f08d20566b140","unitCodes":{"03:007:04:021:0476":"10007100030"}},"legislative-party":{"oldShardSHA256":"391db9fb11c033fbd2580d17de39b0727723ead376d12b535250711917e98674","unitCodes":{"03:007:00:021:0476":"10007100030"}},"legislative-plains":{"oldShardSHA256":"47a8e03c0294563383200bfef64168b018e1de5d2ce6296004729f7ecc3bd0fd","unitCodes":{"03:007:00:021:0476":"10007100030"}},"legislative-mountain":{"oldShardSHA256":"b25286a3c57060b95767a1a66e960d82273dde000303b04f2f9ea0c0a8e3524c","unitCodes":{"03:007:00:021:0476":"10007100030"}}};
function checkedYL2008Proof(s){const a=s.yuanlin2008DafengReference,k=s.office+'-'+s.ballot,r=yl2008ProofPins[k];if(!a||!r||s.countyCode!=='10007'||s.year!==2008||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...yl2008ProofDescriptor,...yl2008ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.yuanlin2008DafengReference;const sourceFile='assets/village-elections/2008-'+k+'/10007.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2008 Yuanlin proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==588||g.priorGeometryEqual!==588||g.topologyValidCount!==589||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(yl2008ProofGeometry).some(k=>g[k]!==yl2008ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2008 Yuanlin map digest');return JSON.parse(b)});if(f.length!==1||new Set(f.map(x=>x.id)).size!==1||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
function checkedTF2012Proof(s){const a=s.miaoli2012ToufenReference,k=s.office+'-'+s.ballot,r=tf2012ProofPins[k];if(!a||!r||s.countyCode!=='10005'||s.year!==2012||s.electionDate!=='2012-01-14'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...tf2012ProofDescriptor,...tf2012ProofGeometry,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.miaoli2012ToufenReference;const sourceFile='assets/village-elections/2012-'+k+'/10005.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2012 Toufen proof digest');return JSON.parse(b)}),q=p.shards[k],g=p.geometry;if(!q||p.exactElectionDayBoundary!==false||g.maxIntersectionArea>1e-8||g.priorShapes!==271||g.priorGeometryEqual!==271||g.rawTopologyValidCount!==274||g.projectedTopologyValidCount!==274||g.existingSVGTopologyValidCount!==271||q.shard!==sourceFile||q.oldShardSHA256!==r.oldShardSHA256||JSON.stringify(q.unitCodes)!==JSON.stringify(r.unitCodes)||Object.keys(tf2012ProofGeometry).some(k=>g[k]!==tf2012ProofGeometry[k]))return null;
 const f=read(a.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==a.extraSHA256)throw Error('2012 Toufen map digest');return JSON.parse(b)});if(f.length!==3||new Set(f.map(x=>x.id)).size!==3||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
function checkedHS2005CouncilProof(s){const a=s.hsinchu2005CouncilReference,r=hs2005CouncilProofPins[s.countyCode];if(!a||!r||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...hs2005CouncilProofDescriptor,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.hsinchu2005CouncilReference;const sourceFile='assets/village-elections/2005-council-regional/'+s.countyCode+'.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2005 Hsinchu council proof digest');return JSON.parse(b)}),q=p.county;if(!q||p.exactElectionDayBoundary!==false||q.maxIntersectionArea!==0||q.shard!==sourceFile||q.shardSHA256!==r.oldShardSHA256||q.newFile!==r.extraFile||q.newSHA256!==r.extraSHA256||JSON.stringify(q.oldFiles)!==JSON.stringify(r.oldFiles)||JSON.stringify(q.oldSHA256s)!==JSON.stringify(r.oldSHA256s)||JSON.stringify(Object.fromEntries(Object.entries(q.rows).map(([id,z])=>[id,z.mapId])))!==JSON.stringify(r.unitCodes))return null;
 const f=read(r.extraFile,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.extraSHA256)throw Error('2005 Hsinchu council map digest');return JSON.parse(b)});if(f.length!==Object.keys(r.unitCodes).length||new Set(f.map(x=>x.id)).size!==f.length||!Object.values(r.unitCodes).every(id=>f.some(x=>x.id===id)))return null;return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const pttd2005Descriptor={"proofFile":"reports/research-handoffs/20261229-2005-pingtung-taidong-display68/proof.json","proofSHA256":"c674febbd7bf3b26ad49d22c4091cf505c0150082a6ca901a47f30f416a3ac75","date":"2011-01-01","exactElectionDayBoundary":false},pttd2005Pins={"10013":{"oldShardSHA256":"467a5302936e3d9cb7297ac503b02b2e565905709b21512dd66bfc8eab99f1eb","geometryFiles":["assets/village-history/2011-01-01/10013-2008-reference.json","assets/village-history/2011-01-01/10013-2012-southern-central-glyph-reference.json"],"geometrySHA256s":["954f56d7cf94bf2d061428ff15a844970571b08ce94b1d424c3f0ff4117de35d","7c6ec3ad23cfc08d1c2e62808226eb21838495596246df3e898a1d548ca1a285"],"geometryLengths":[437,1],"selectedGeometrySHA256":"e9ac850787c194845b9feb4f498fd5a63bb3ed241a7d7192bc4232db72d2863f","oldRuntime":{"matched":367,"groups":0,"locations":64},"unitCodes":{"01:013:04:005:0127":"10013050023","01:013:04:005:0128":"10013050022","01:013:04:005:0129":"10013050025","01:013:04:005:0130":"10013050029","01:013:04:005:0131":"10013050027","01:013:04:005:0132":"10013050028","01:013:04:005:0133":"10013050030","01:013:04:005:0134":"10013050002","01:013:04:005:0135":"10013050003","01:013:04:005:0136":"10013050004","01:013:04:005:0137":"10013050001","01:013:04:005:0138":"10013050005","01:013:04:005:0139":"10013050006","01:013:04:005:0140":"10013050007","01:013:04:005:0141":"10013050008","01:013:04:005:0142":"10013050021","01:013:04:005:0143":"10013050010","01:013:04:005:0144":"10013050011","01:013:04:005:0147":"10013050024","01:013:04:005:0148":"10013050026","01:013:04:005:0149":"10013050014","01:013:04:005:0150":"10013050015","01:013:04:005:0151":"10013050016","01:013:04:005:0152":"10013050017","01:013:04:005:0153":"10013050018","01:013:04:005:0154":"10013050020","01:013:04:005:0155":"10013050019","01:013:04:005:0156":"10013050009","01:013:04:017:0311":"10013170002","01:013:04:017:0312":"10013170003","01:013:04:017:0313":"10013170004","01:013:04:017:0314":"10013170005","01:013:04:017:0315":"10013170006","01:013:04:017:0316":"10013170007","01:013:04:017:0317":"10013170012","01:013:04:017:0318":"10013170013","01:013:04:017:0319":"10013170008","01:013:04:017:0320":"10013170009","01:013:04:017:0321":"10013170010","01:013:04:017:0322":"10013170011","01:013:04:017:0323":"10013170014","01:013:04:017:0324":"10013170015","01:013:05:019:0333":"10013190001","01:013:05:019:0334":"10013190002","01:013:05:019:0335":"10013190004","01:013:05:019:0336":"10013190003","01:013:05:019:0337":"10013190005","01:013:05:019:0338":"10013190008","01:013:05:019:0340":"10013190006","01:013:05:019:0341":"10013190009","01:013:05:019:0342":"10013190010","01:013:06:024:0384":"10013240001","01:013:06:024:0385":"10013240002","01:013:06:024:0386":"10013240003","01:013:06:024:0387":"10013240004","01:013:06:024:0389":"10013240006","01:013:06:024:0390":"10013240007","01:013:06:024:0391":"10013240008","01:013:02:028:0412":"10013280001","01:013:02:028:0413":"10013280002","01:013:02:028:0415":"10013280004","01:013:02:028:0416":"10013280005"}},"10014":{"oldShardSHA256":"3f6895042d0326f7f47652ac1f88beeccbc1b29ceec6930cc3546efbe02a0195","geometryFiles":["assets/village-history/2011-01-01/10014-2008-reference.json"],"geometrySHA256s":["f865b6db56a7b1c2f57d45fb378a30d02abc5373781ade9ebbff1d99205def54"],"geometryLengths":[146],"selectedGeometrySHA256":"05c61583cbb847fc8b0d50e2f87b885be50ea7ee887cfa56e9b0926209251d2f","oldRuntime":{"matched":90,"groups":0,"locations":6},"unitCodes":{"01:014:04:003:0056":"10014030004","01:014:04:003:0057":"10014030003","01:014:04:003:0058":"10014030002","01:014:04:003:0059":"10014030007","01:014:04:003:0060":"10014030001","01:014:04:003:0061":"10014030006"}}};
function checkedPTTD2005Proof(s){const a=s.pttd2005DisplayReference,r=pttd2005Pins[s.countyCode];if(!a||!r||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify({...pttd2005Descriptor,...r}))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.pttd2005DisplayReference;const sourceFile='assets/village-elections/2005-council-regional/'+s.countyCode+'.json';if(Object.hasOwn(old,'file')){if(old.file!==sourceFile)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(a.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==a.proofSHA256)throw Error('2005 Pingtung Taitung display proof digest');return JSON.parse(b)}),q=p.counties[s.countyCode];if(!q||p.exactElectionDayBoundary!==false||q.maxIntersectionArea!==0||q.shard!==sourceFile||q.shardSHA256!==r.oldShardSHA256||q.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(q.geometryFiles)!==JSON.stringify(r.geometryFiles)||JSON.stringify(q.geometrySHA256s)!==JSON.stringify(r.geometrySHA256s)||JSON.stringify(Object.fromEntries(Object.entries(q.rows).map(([id,z])=>[id,z.mapId])))!==JSON.stringify(r.unitCodes))return null;
 const f=r.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Pingtung Taitung reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const ruifangCouncil2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-ruifang-council30/proof.json","proofSHA256":"f21357c9f063c6de2a725a4daeb4d5d4bf501f6f8192a4163c1017d496d49cd4","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"1c160e2f76db88cc8d7fc788966b09d702a76fca3fcc411091f27810956e0ee5","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"b62749a281dfea7358b4d1615c758b904e4c3d0869da65cad0095541219673d9","oldRuntime":{"matched":834,"groups":0,"locations":31},"unitCodes":{"01:001:09:021:0845":"10001120001","01:001:09:021:0846":"10001120002","01:001:09:021:0847":"10001120003","01:001:09:021:0848":"10001120006","01:001:09:021:0849":"10001120004","01:001:09:021:0850":"10001120005","01:001:09:021:0852":"10001120034","01:001:09:021:0853":"10001120009","01:001:09:021:0854":"10001120008","01:001:09:021:0855":"10001120016","01:001:09:021:0857":"10001120015","01:001:09:021:0858":"10001120017","01:001:09:021:0859":"10001120011","01:001:09:021:0860":"10001120012","01:001:09:021:0861":"10001120010","01:001:09:021:0862":"10001120013","01:001:09:021:0863":"10001120018","01:001:09:021:0864":"10001120019","01:001:09:021:0865":"10001120020","01:001:09:021:0866":"10001120021","01:001:09:021:0867":"10001120022","01:001:09:021:0868":"10001120024","01:001:09:021:0869":"10001120025","01:001:09:021:0870":"10001120023","01:001:09:021:0871":"10001120026","01:001:09:021:0874":"10001120032","01:001:09:021:0875":"10001120033","01:001:09:021:0876":"10001120029","01:001:09:021:0877":"10001120030","01:001:09:021:0878":"10001120031"}});
function checkedRuifangCouncil2005Proof(s){const a=s.ruifangCouncil2005DisplayReference,r=ruifangCouncil2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.ruifangCouncil2005DisplayReference;const file='assets/village-elections/2005-council-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Ruifang display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==30||!p.officialCrosswalk.selected30ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==30)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Ruifang reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const banqiao2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-banqiao-council125/proof.json","proofSHA256":"c3e8927b10094332c5e8a2eab3e239bf1e7f9f96d25856ae17ecb43885803176","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"27a6676fa6c18af631a223b1cc270c9a023f933c45ce5a70d53bd226580e2876","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"22d125ba1a78b781442b4bc627e7403b766cebef346e777f9b55a2f29df61870","oldRuntime":{"matched":709,"groups":0,"locations":156},"unitCodes":{"01:001:01:001:0001":"10001010001","01:001:01:001:0002":"10001010002","01:001:01:001:0003":"10001010003","01:001:01:001:0004":"10001010004","01:001:01:001:0005":"10001010005","01:001:01:001:0006":"10001010006","01:001:01:001:0007":"10001010007","01:001:01:001:0008":"10001010008","01:001:01:001:0009":"10001010009","01:001:01:001:0010":"10001010101","01:001:01:001:0011":"10001010010","01:001:01:001:0012":"10001010011","01:001:01:001:0013":"10001010012","01:001:01:001:0014":"10001010013","01:001:01:001:0015":"10001010114","01:001:01:001:0016":"10001010014","01:001:01:001:0017":"10001010015","01:001:01:001:0018":"10001010102","01:001:01:001:0019":"10001010016","01:001:01:001:0020":"10001010017","01:001:01:001:0021":"10001010018","01:001:01:001:0022":"10001010115","01:001:01:001:0023":"10001010019","01:001:01:001:0024":"10001010020","01:001:01:001:0025":"10001010022","01:001:01:001:0027":"10001010023","01:001:01:001:0028":"10001010103","01:001:01:001:0029":"10001010024","01:001:01:001:0030":"10001010116","01:001:01:001:0031":"10001010025","01:001:01:001:0032":"10001010026","01:001:01:001:0033":"10001010027","01:001:01:001:0034":"10001010028","01:001:01:001:0035":"10001010029","01:001:01:001:0036":"10001010030","01:001:01:001:0037":"10001010031","01:001:01:001:0038":"10001010032","01:001:01:001:0039":"10001010104","01:001:01:001:0040":"10001010033","01:001:01:001:0041":"10001010034","01:001:01:001:0042":"10001010035","01:001:01:001:0043":"10001010117","01:001:01:001:0044":"10001010036","01:001:01:001:0045":"10001010037","01:001:01:001:0046":"10001010105","01:001:01:001:0047":"10001010038","01:001:01:001:0048":"10001010039","01:001:01:001:0049":"10001010040","01:001:01:001:0050":"10001010041","01:001:01:001:0051":"10001010042","01:001:01:001:0052":"10001010118","01:001:01:001:0053":"10001010043","01:001:01:001:0054":"10001010106","01:001:01:001:0055":"10001010044","01:001:01:001:0056":"10001010045","01:001:01:001:0057":"10001010119","01:001:01:001:0058":"10001010046","01:001:01:001:0059":"10001010047","01:001:01:001:0060":"10001010048","01:001:01:001:0061":"10001010049","01:001:01:001:0062":"10001010050","01:001:01:001:0063":"10001010051","01:001:01:001:0064":"10001010052","01:001:01:001:0065":"10001010053","01:001:01:001:0066":"10001010054","01:001:01:001:0067":"10001010107","01:001:01:001:0068":"10001010055","01:001:01:001:0069":"10001010056","01:001:01:001:0070":"10001010120","01:001:01:001:0071":"10001010057","01:001:01:001:0072":"10001010058","01:001:01:001:0073":"10001010108","01:001:01:001:0074":"10001010059","01:001:01:001:0075":"10001010060","01:001:01:001:0076":"10001010061","01:001:01:001:0077":"10001010121","01:001:01:001:0078":"10001010062","01:001:01:001:0079":"10001010063","01:001:01:001:0080":"10001010064","01:001:01:001:0081":"10001010065","01:001:01:001:0082":"10001010066","01:001:01:001:0083":"10001010067","01:001:01:001:0084":"10001010068","01:001:01:001:0085":"10001010109","01:001:01:001:0086":"10001010069","01:001:01:001:0087":"10001010122","01:001:01:001:0088":"10001010070","01:001:01:001:0089":"10001010071","01:001:01:001:0090":"10001010072","01:001:01:001:0091":"10001010073","01:001:01:001:0092":"10001010110","01:001:01:001:0093":"10001010074","01:001:01:001:0094":"10001010075","01:001:01:001:0095":"10001010076","01:001:01:001:0096":"10001010077","01:001:01:001:0097":"10001010078","01:001:01:001:0098":"10001010079","01:001:01:001:0099":"10001010080","01:001:01:001:0100":"10001010081","01:001:01:001:0101":"10001010082","01:001:01:001:0102":"10001010083","01:001:01:001:0103":"10001010123","01:001:01:001:0104":"10001010084","01:001:01:001:0105":"10001010085","01:001:01:001:0106":"10001010111","01:001:01:001:0107":"10001010086","01:001:01:001:0108":"10001010087","01:001:01:001:0109":"10001010088","01:001:01:001:0110":"10001010089","01:001:01:001:0111":"10001010090","01:001:01:001:0112":"10001010091","01:001:01:001:0113":"10001010125","01:001:01:001:0114":"10001010126","01:001:01:001:0115":"10001010092","01:001:01:001:0116":"10001010093","01:001:01:001:0117":"10001010094","01:001:01:001:0118":"10001010095","01:001:01:001:0119":"10001010096","01:001:01:001:0120":"10001010097","01:001:01:001:0121":"10001010098","01:001:01:001:0122":"10001010113","01:001:01:001:0123":"10001010099","01:001:01:001:0124":"10001010124","01:001:01:001:0125":"10001010100","01:001:01:001:0126":"10001010112"}});
function checkedBanqiao2005Proof(s){const a=s.banqiao2005DisplayReference,r=banqiao2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='council'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.banqiao2005DisplayReference;const file='assets/village-elections/2005-council-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Banqiao display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==125||!p.officialCrosswalk.selected125ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==125)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Banqiao reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const banqiaoMayor2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-banqiao-mayor125/proof.json","proofSHA256":"0ed689d32c904214b1185882bd2a2f3dc38093dccb53ce4d7a660b43cc6064d6","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"aca26859d6d4c816d0aee6de5900564e42429075e1996dcdd55cd52183e1e622","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"22d125ba1a78b781442b4bc627e7403b766cebef346e777f9b55a2f29df61870","oldRuntime":{"matched":709,"groups":0,"locations":156},"unitCodes":{"10:001:00:010:0001":"10001010001","10:001:00:010:0002":"10001010002","10:001:00:010:0003":"10001010003","10:001:00:010:0004":"10001010004","10:001:00:010:0005":"10001010005","10:001:00:010:0006":"10001010006","10:001:00:010:0007":"10001010007","10:001:00:010:0008":"10001010008","10:001:00:010:0009":"10001010009","10:001:00:010:0010":"10001010101","10:001:00:010:0011":"10001010010","10:001:00:010:0012":"10001010011","10:001:00:010:0013":"10001010012","10:001:00:010:0014":"10001010013","10:001:00:010:0015":"10001010114","10:001:00:010:0016":"10001010014","10:001:00:010:0017":"10001010015","10:001:00:010:0018":"10001010102","10:001:00:010:0019":"10001010016","10:001:00:010:0020":"10001010017","10:001:00:010:0021":"10001010018","10:001:00:010:0022":"10001010115","10:001:00:010:0023":"10001010019","10:001:00:010:0024":"10001010020","10:001:00:010:0025":"10001010022","10:001:00:010:0027":"10001010023","10:001:00:010:0028":"10001010103","10:001:00:010:0029":"10001010024","10:001:00:010:0030":"10001010116","10:001:00:010:0031":"10001010025","10:001:00:010:0032":"10001010026","10:001:00:010:0033":"10001010027","10:001:00:010:0034":"10001010028","10:001:00:010:0035":"10001010029","10:001:00:010:0036":"10001010030","10:001:00:010:0037":"10001010031","10:001:00:010:0038":"10001010032","10:001:00:010:0039":"10001010104","10:001:00:010:0040":"10001010033","10:001:00:010:0041":"10001010034","10:001:00:010:0042":"10001010035","10:001:00:010:0043":"10001010117","10:001:00:010:0044":"10001010036","10:001:00:010:0045":"10001010037","10:001:00:010:0046":"10001010105","10:001:00:010:0047":"10001010038","10:001:00:010:0048":"10001010039","10:001:00:010:0049":"10001010040","10:001:00:010:0050":"10001010041","10:001:00:010:0051":"10001010042","10:001:00:010:0052":"10001010118","10:001:00:010:0053":"10001010043","10:001:00:010:0054":"10001010106","10:001:00:010:0055":"10001010044","10:001:00:010:0056":"10001010045","10:001:00:010:0057":"10001010119","10:001:00:010:0058":"10001010046","10:001:00:010:0059":"10001010047","10:001:00:010:0060":"10001010048","10:001:00:010:0061":"10001010049","10:001:00:010:0062":"10001010050","10:001:00:010:0063":"10001010051","10:001:00:010:0064":"10001010052","10:001:00:010:0065":"10001010053","10:001:00:010:0066":"10001010054","10:001:00:010:0067":"10001010107","10:001:00:010:0068":"10001010055","10:001:00:010:0069":"10001010056","10:001:00:010:0070":"10001010120","10:001:00:010:0071":"10001010057","10:001:00:010:0072":"10001010058","10:001:00:010:0073":"10001010108","10:001:00:010:0074":"10001010059","10:001:00:010:0075":"10001010060","10:001:00:010:0076":"10001010061","10:001:00:010:0077":"10001010121","10:001:00:010:0078":"10001010062","10:001:00:010:0079":"10001010063","10:001:00:010:0080":"10001010064","10:001:00:010:0081":"10001010065","10:001:00:010:0082":"10001010066","10:001:00:010:0083":"10001010067","10:001:00:010:0084":"10001010068","10:001:00:010:0085":"10001010109","10:001:00:010:0086":"10001010069","10:001:00:010:0087":"10001010122","10:001:00:010:0088":"10001010070","10:001:00:010:0089":"10001010071","10:001:00:010:0090":"10001010072","10:001:00:010:0091":"10001010073","10:001:00:010:0092":"10001010110","10:001:00:010:0093":"10001010074","10:001:00:010:0094":"10001010075","10:001:00:010:0095":"10001010076","10:001:00:010:0096":"10001010077","10:001:00:010:0097":"10001010078","10:001:00:010:0098":"10001010079","10:001:00:010:0099":"10001010080","10:001:00:010:0100":"10001010081","10:001:00:010:0101":"10001010082","10:001:00:010:0102":"10001010083","10:001:00:010:0103":"10001010123","10:001:00:010:0104":"10001010084","10:001:00:010:0105":"10001010085","10:001:00:010:0106":"10001010111","10:001:00:010:0107":"10001010086","10:001:00:010:0108":"10001010087","10:001:00:010:0109":"10001010088","10:001:00:010:0110":"10001010089","10:001:00:010:0111":"10001010090","10:001:00:010:0112":"10001010091","10:001:00:010:0113":"10001010125","10:001:00:010:0114":"10001010126","10:001:00:010:0115":"10001010092","10:001:00:010:0116":"10001010093","10:001:00:010:0117":"10001010094","10:001:00:010:0118":"10001010095","10:001:00:010:0119":"10001010096","10:001:00:010:0120":"10001010097","10:001:00:010:0121":"10001010098","10:001:00:010:0122":"10001010113","10:001:00:010:0123":"10001010099","10:001:00:010:0124":"10001010124","10:001:00:010:0125":"10001010100","10:001:00:010:0126":"10001010112"}});
function checkedBanqiaoMayor2005Proof(s){const a=s.banqiaoMayor2005DisplayReference,r=banqiaoMayor2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='mayor'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.banqiaoMayor2005DisplayReference;const file='assets/village-elections/2005-mayor-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}const common=checkedRuifang2005Proof(old);if(!common||hash(JSON.stringify(common)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Banqiao display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==125||!p.officialCrosswalk.selected125ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==125)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Banqiao reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const ruifang2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-ruifang-mayor30/proof.json","proofSHA256":"5fac5a5ae2997ddfadd037e0fa4e4ac0695f781168e98f78a5d86a9bea18fe56","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"aca26859d6d4c816d0aee6de5900564e42429075e1996dcdd55cd52183e1e622","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"b62749a281dfea7358b4d1615c758b904e4c3d0869da65cad0095541219673d9","oldRuntime":{"matched":709,"groups":0,"locations":156},"unitCodes":{"10:001:00:120:0845":"10001120001","10:001:00:120:0846":"10001120002","10:001:00:120:0847":"10001120003","10:001:00:120:0848":"10001120006","10:001:00:120:0849":"10001120004","10:001:00:120:0850":"10001120005","10:001:00:120:0852":"10001120034","10:001:00:120:0853":"10001120009","10:001:00:120:0854":"10001120008","10:001:00:120:0855":"10001120016","10:001:00:120:0857":"10001120015","10:001:00:120:0858":"10001120017","10:001:00:120:0859":"10001120011","10:001:00:120:0860":"10001120012","10:001:00:120:0861":"10001120010","10:001:00:120:0862":"10001120013","10:001:00:120:0863":"10001120018","10:001:00:120:0864":"10001120019","10:001:00:120:0865":"10001120020","10:001:00:120:0866":"10001120021","10:001:00:120:0867":"10001120022","10:001:00:120:0868":"10001120024","10:001:00:120:0869":"10001120025","10:001:00:120:0870":"10001120023","10:001:00:120:0871":"10001120026","10:001:00:120:0874":"10001120032","10:001:00:120:0875":"10001120033","10:001:00:120:0876":"10001120029","10:001:00:120:0877":"10001120030","10:001:00:120:0878":"10001120031"}});
function checkedRuifang2005Proof(s){const a=s.ruifang2005DisplayReference,r=ruifang2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='mayor'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.ruifang2005DisplayReference;const file='assets/village-elections/2005-mayor-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Ruifang display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==30||!p.officialCrosswalk.selected30ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==30)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Ruifang reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const sanchong2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-sanchong-township118/proof.json","proofSHA256":"3146752a38e23391e95eb727681b6868191d13e68e4d94b05cf7bd8efc1f84d3","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"981068339d1078c1dd3e87ebccff5fa8bc42c300ebb9d5df1ff62b89bd272b21","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"7c32c87246cbcc6e28bc0b6eff7aefed32bd8bc1b233a44fd4dc72abb49b8a2a","oldRuntime":{"matched":393,"groups":0,"locations":466},"unitCodes":{"01:001:00:008:0417":"10001020001","01:001:00:008:0418":"10001020110","01:001:00:008:0419":"10001020002","01:001:00:008:0420":"10001020003","01:001:00:008:0421":"10001020004","01:001:00:008:0422":"10001020109","01:001:00:008:0423":"10001020005","01:001:00:008:0424":"10001020006","01:001:00:008:0425":"10001020007","01:001:00:008:0426":"10001020008","01:001:00:008:0427":"10001020111","01:001:00:008:0428":"10001020009","01:001:00:008:0429":"10001020010","01:001:00:008:0430":"10001020011","01:001:00:008:0431":"10001020012","01:001:00:008:0432":"10001020013","01:001:00:008:0433":"10001020014","01:001:00:008:0434":"10001020015","01:001:00:008:0435":"10001020016","01:001:00:008:0436":"10001020017","01:001:00:008:0437":"10001020018","01:001:00:008:0438":"10001020019","01:001:00:008:0439":"10001020020","01:001:00:008:0440":"10001020021","01:001:00:008:0441":"10001020022","01:001:00:008:0442":"10001020023","01:001:00:008:0443":"10001020024","01:001:00:008:0444":"10001020025","01:001:00:008:0445":"10001020026","01:001:00:008:0446":"10001020027","01:001:00:008:0447":"10001020028","01:001:00:008:0448":"10001020029","01:001:00:008:0449":"10001020030","01:001:00:008:0450":"10001020031","01:001:00:008:0451":"10001020032","01:001:00:008:0452":"10001020033","01:001:00:008:0453":"10001020034","01:001:00:008:0454":"10001020035","01:001:00:008:0455":"10001020036","01:001:00:008:0456":"10001020037","01:001:00:008:0457":"10001020038","01:001:00:008:0458":"10001020039","01:001:00:008:0459":"10001020040","01:001:00:008:0460":"10001020041","01:001:00:008:0461":"10001020042","01:001:00:008:0462":"10001020043","01:001:00:008:0463":"10001020044","01:001:00:008:0464":"10001020045","01:001:00:008:0465":"10001020046","01:001:00:008:0466":"10001020047","01:001:00:008:0467":"10001020048","01:001:00:008:0468":"10001020049","01:001:00:008:0469":"10001020050","01:001:00:008:0470":"10001020051","01:001:00:008:0471":"10001020052","01:001:00:008:0472":"10001020053","01:001:00:008:0473":"10001020054","01:001:00:008:0474":"10001020055","01:001:00:008:0475":"10001020056","01:001:00:008:0476":"10001020057","01:001:00:008:0477":"10001020058","01:001:00:008:0478":"10001020059","01:001:00:008:0479":"10001020060","01:001:00:008:0480":"10001020061","01:001:00:008:0481":"10001020062","01:001:00:008:0482":"10001020063","01:001:00:008:0483":"10001020064","01:001:00:008:0484":"10001020065","01:001:00:008:0485":"10001020066","01:001:00:008:0486":"10001020067","01:001:00:008:0487":"10001020068","01:001:00:008:0488":"10001020069","01:001:00:008:0489":"10001020070","01:001:00:008:0490":"10001020071","01:001:00:008:0491":"10001020072","01:001:00:008:0492":"10001020073","01:001:00:008:0493":"10001020074","01:001:00:008:0494":"10001020075","01:001:00:008:0495":"10001020076","01:001:00:008:0496":"10001020077","01:001:00:008:0497":"10001020078","01:001:00:008:0498":"10001020079","01:001:00:008:0499":"10001020080","01:001:00:008:0500":"10001020081","01:001:00:008:0501":"10001020082","01:001:00:008:0502":"10001020083","01:001:00:008:0503":"10001020084","01:001:00:008:0504":"10001020085","01:001:00:008:0505":"10001020086","01:001:00:008:0506":"10001020116","01:001:00:008:0507":"10001020087","01:001:00:008:0509":"10001020113","01:001:00:008:0510":"10001020088","01:001:00:008:0511":"10001020112","01:001:00:008:0512":"10001020091","01:001:00:008:0513":"10001020115","01:001:00:008:0514":"10001020089","01:001:00:008:0515":"10001020090","01:001:00:008:0516":"10001020114","01:001:00:008:0517":"10001020093","01:001:00:008:0518":"10001020094","01:001:00:008:0519":"10001020095","01:001:00:008:0520":"10001020096","01:001:00:008:0521":"10001020097","01:001:00:008:0522":"10001020098","01:001:00:008:0523":"10001020099","01:001:00:008:0524":"10001020100","01:001:00:008:0525":"10001020101","01:001:00:008:0526":"10001020102","01:001:00:008:0527":"10001020103","01:001:00:008:0528":"10001020106","01:001:00:008:0529":"10001020105","01:001:00:008:0530":"10001020107","01:001:00:008:0531":"10001020104","01:001:00:008:0532":"10001020108","01:001:00:008:0533":"10001020117","01:001:00:008:0534":"10001020118","01:001:00:008:0535":"10001020119"}});
function checkedSanchong2005Proof(s){const a=s.sanchong2005DisplayReference,r=sanchong2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.sanchong2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Sanchong display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==118||!p.officialCrosswalk.selected118ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==118)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Sanchong reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const banqiaoAssembly2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-banqiao-assembly125/proof.json","proofSHA256":"a073a5f27e3823183ae7760cfe31895dc326875999cbac6e30aeb2d7a0e0d85a","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"39fd5f58f6de8d4cb7a67466e9b665d4ee174a3b4523c3a2bab92383314244f1","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"22d125ba1a78b781442b4bc627e7403b766cebef346e777f9b55a2f29df61870","oldRuntime":{"matched":692,"groups":0,"locations":160},"unitCodes":{"03:001:00:001:0001":"10001010001","03:001:00:001:0002":"10001010002","03:001:00:001:0003":"10001010003","03:001:00:001:0004":"10001010004","03:001:00:001:0005":"10001010005","03:001:00:001:0006":"10001010006","03:001:00:001:0007":"10001010007","03:001:00:001:0008":"10001010008","03:001:00:001:0009":"10001010009","03:001:00:001:0010":"10001010101","03:001:00:001:0011":"10001010010","03:001:00:001:0012":"10001010011","03:001:00:001:0013":"10001010012","03:001:00:001:0014":"10001010013","03:001:00:001:0015":"10001010114","03:001:00:001:0016":"10001010014","03:001:00:001:0017":"10001010015","03:001:00:001:0018":"10001010102","03:001:00:001:0019":"10001010016","03:001:00:001:0020":"10001010017","03:001:00:001:0021":"10001010018","03:001:00:001:0022":"10001010115","03:001:00:001:0023":"10001010019","03:001:00:001:0024":"10001010020","03:001:00:001:0025":"10001010022","03:001:00:001:0027":"10001010023","03:001:00:001:0028":"10001010103","03:001:00:001:0029":"10001010024","03:001:00:001:0030":"10001010116","03:001:00:001:0031":"10001010025","03:001:00:001:0032":"10001010026","03:001:00:001:0033":"10001010027","03:001:00:001:0034":"10001010028","03:001:00:001:0035":"10001010029","03:001:00:001:0036":"10001010030","03:001:00:001:0037":"10001010031","03:001:00:001:0038":"10001010032","03:001:00:001:0039":"10001010104","03:001:00:001:0040":"10001010033","03:001:00:001:0041":"10001010034","03:001:00:001:0042":"10001010035","03:001:00:001:0043":"10001010117","03:001:00:001:0044":"10001010036","03:001:00:001:0045":"10001010037","03:001:00:001:0046":"10001010105","03:001:00:001:0047":"10001010038","03:001:00:001:0048":"10001010039","03:001:00:001:0049":"10001010040","03:001:00:001:0050":"10001010041","03:001:00:001:0051":"10001010042","03:001:00:001:0052":"10001010118","03:001:00:001:0053":"10001010043","03:001:00:001:0054":"10001010106","03:001:00:001:0055":"10001010044","03:001:00:001:0056":"10001010045","03:001:00:001:0057":"10001010119","03:001:00:001:0058":"10001010046","03:001:00:001:0059":"10001010047","03:001:00:001:0060":"10001010048","03:001:00:001:0061":"10001010049","03:001:00:001:0062":"10001010050","03:001:00:001:0063":"10001010051","03:001:00:001:0064":"10001010052","03:001:00:001:0065":"10001010053","03:001:00:001:0066":"10001010054","03:001:00:001:0067":"10001010107","03:001:00:001:0068":"10001010055","03:001:00:001:0069":"10001010056","03:001:00:001:0070":"10001010120","03:001:00:001:0071":"10001010057","03:001:00:001:0072":"10001010058","03:001:00:001:0073":"10001010108","03:001:00:001:0074":"10001010059","03:001:00:001:0075":"10001010060","03:001:00:001:0076":"10001010061","03:001:00:001:0077":"10001010121","03:001:00:001:0078":"10001010062","03:001:00:001:0079":"10001010063","03:001:00:001:0080":"10001010064","03:001:00:001:0081":"10001010065","03:001:00:001:0082":"10001010066","03:001:00:001:0083":"10001010067","03:001:00:001:0084":"10001010068","03:001:00:001:0085":"10001010109","03:001:00:001:0086":"10001010069","03:001:00:001:0087":"10001010122","03:001:00:001:0088":"10001010070","03:001:00:001:0089":"10001010071","03:001:00:001:0090":"10001010072","03:001:00:001:0091":"10001010073","03:001:00:001:0092":"10001010110","03:001:00:001:0093":"10001010074","03:001:00:001:0094":"10001010075","03:001:00:001:0095":"10001010076","03:001:00:001:0096":"10001010077","03:001:00:001:0097":"10001010078","03:001:00:001:0098":"10001010079","03:001:00:001:0099":"10001010080","03:001:00:001:0100":"10001010081","03:001:00:001:0101":"10001010082","03:001:00:001:0102":"10001010083","03:001:00:001:0103":"10001010123","03:001:00:001:0104":"10001010084","03:001:00:001:0105":"10001010085","03:001:00:001:0106":"10001010111","03:001:00:001:0107":"10001010086","03:001:00:001:0108":"10001010087","03:001:00:001:0109":"10001010088","03:001:00:001:0110":"10001010089","03:001:00:001:0111":"10001010090","03:001:00:001:0112":"10001010091","03:001:00:001:0113":"10001010125","03:001:00:001:0114":"10001010126","03:001:00:001:0115":"10001010092","03:001:00:001:0116":"10001010093","03:001:00:001:0117":"10001010094","03:001:00:001:0118":"10001010095","03:001:00:001:0119":"10001010096","03:001:00:001:0120":"10001010097","03:001:00:001:0121":"10001010098","03:001:00:001:0122":"10001010113","03:001:00:001:0123":"10001010099","03:001:00:001:0124":"10001010124","03:001:00:001:0125":"10001010100","03:001:00:001:0126":"10001010112"}});
function checkedBanqiaoAssembly2005Proof(s){const a=s.banqiaoAssembly2005DisplayReference,r=banqiaoAssembly2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-05-14'||s.office!=='national-assembly'||s.ballot!=='party'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.banqiaoAssembly2005DisplayReference;const file='assets/village-elections/2005-national-assembly-party/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Banqiao assembly display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==125||!p.officialCrosswalk.selected125ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==125)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Banqiao assembly reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const sanchongAssembly2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-sanchong-assembly118/proof.json","proofSHA256":"8f645e3b735b59624df56463ae00c33204d526d4f298b78d826f99c4a46b182b","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"b9fd4425921085928ef268314270af6657f337c1149319aa447c71a9d073c855","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"7c32c87246cbcc6e28bc0b6eff7aefed32bd8bc1b233a44fd4dc72abb49b8a2a","oldRuntime":{"matched":574,"groups":0,"locations":278},"unitCodes":{"03:001:00:002:0127":"10001020001","03:001:00:002:0128":"10001020110","03:001:00:002:0129":"10001020002","03:001:00:002:0130":"10001020003","03:001:00:002:0131":"10001020004","03:001:00:002:0132":"10001020109","03:001:00:002:0133":"10001020005","03:001:00:002:0134":"10001020006","03:001:00:002:0135":"10001020007","03:001:00:002:0136":"10001020008","03:001:00:002:0137":"10001020111","03:001:00:002:0138":"10001020009","03:001:00:002:0139":"10001020010","03:001:00:002:0140":"10001020011","03:001:00:002:0141":"10001020012","03:001:00:002:0142":"10001020013","03:001:00:002:0143":"10001020014","03:001:00:002:0144":"10001020015","03:001:00:002:0145":"10001020016","03:001:00:002:0146":"10001020017","03:001:00:002:0147":"10001020018","03:001:00:002:0148":"10001020019","03:001:00:002:0149":"10001020020","03:001:00:002:0150":"10001020021","03:001:00:002:0151":"10001020022","03:001:00:002:0152":"10001020023","03:001:00:002:0153":"10001020024","03:001:00:002:0154":"10001020025","03:001:00:002:0155":"10001020026","03:001:00:002:0156":"10001020027","03:001:00:002:0157":"10001020028","03:001:00:002:0158":"10001020029","03:001:00:002:0159":"10001020030","03:001:00:002:0160":"10001020031","03:001:00:002:0161":"10001020032","03:001:00:002:0162":"10001020033","03:001:00:002:0163":"10001020034","03:001:00:002:0164":"10001020035","03:001:00:002:0165":"10001020036","03:001:00:002:0166":"10001020037","03:001:00:002:0167":"10001020038","03:001:00:002:0168":"10001020039","03:001:00:002:0169":"10001020040","03:001:00:002:0170":"10001020041","03:001:00:002:0171":"10001020042","03:001:00:002:0172":"10001020043","03:001:00:002:0173":"10001020044","03:001:00:002:0174":"10001020045","03:001:00:002:0175":"10001020046","03:001:00:002:0176":"10001020047","03:001:00:002:0177":"10001020048","03:001:00:002:0178":"10001020049","03:001:00:002:0179":"10001020050","03:001:00:002:0180":"10001020051","03:001:00:002:0181":"10001020052","03:001:00:002:0182":"10001020053","03:001:00:002:0183":"10001020054","03:001:00:002:0184":"10001020055","03:001:00:002:0185":"10001020056","03:001:00:002:0186":"10001020057","03:001:00:002:0187":"10001020058","03:001:00:002:0188":"10001020059","03:001:00:002:0189":"10001020060","03:001:00:002:0190":"10001020061","03:001:00:002:0191":"10001020062","03:001:00:002:0192":"10001020063","03:001:00:002:0193":"10001020064","03:001:00:002:0194":"10001020065","03:001:00:002:0195":"10001020066","03:001:00:002:0196":"10001020067","03:001:00:002:0197":"10001020068","03:001:00:002:0198":"10001020069","03:001:00:002:0199":"10001020070","03:001:00:002:0200":"10001020071","03:001:00:002:0201":"10001020072","03:001:00:002:0202":"10001020073","03:001:00:002:0203":"10001020074","03:001:00:002:0204":"10001020075","03:001:00:002:0205":"10001020076","03:001:00:002:0206":"10001020077","03:001:00:002:0207":"10001020078","03:001:00:002:0208":"10001020079","03:001:00:002:0209":"10001020080","03:001:00:002:0210":"10001020081","03:001:00:002:0211":"10001020082","03:001:00:002:0212":"10001020083","03:001:00:002:0213":"10001020084","03:001:00:002:0214":"10001020085","03:001:00:002:0215":"10001020086","03:001:00:002:0216":"10001020116","03:001:00:002:0217":"10001020087","03:001:00:002:0219":"10001020113","03:001:00:002:0220":"10001020088","03:001:00:002:0221":"10001020112","03:001:00:002:0222":"10001020091","03:001:00:002:0223":"10001020115","03:001:00:002:0224":"10001020089","03:001:00:002:0225":"10001020090","03:001:00:002:0226":"10001020114","03:001:00:002:0227":"10001020093","03:001:00:002:0228":"10001020094","03:001:00:002:0229":"10001020095","03:001:00:002:0230":"10001020096","03:001:00:002:0231":"10001020097","03:001:00:002:0232":"10001020098","03:001:00:002:0233":"10001020099","03:001:00:002:0234":"10001020100","03:001:00:002:0235":"10001020101","03:001:00:002:0236":"10001020102","03:001:00:002:0237":"10001020103","03:001:00:002:0238":"10001020106","03:001:00:002:0239":"10001020105","03:001:00:002:0240":"10001020107","03:001:00:002:0241":"10001020104","03:001:00:002:0242":"10001020108","03:001:00:002:0243":"10001020117","03:001:00:002:0244":"10001020118","03:001:00:002:0245":"10001020119"}});
function checkedSanchongAssembly2005Proof(s){const a=s.sanchongAssembly2005DisplayReference,r=sanchongAssembly2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-05-14'||s.office!=='national-assembly'||s.ballot!=='party'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.sanchongAssembly2005DisplayReference;const file='assets/village-elections/2005-national-assembly-party/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Sanchong display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==118||!p.officialCrosswalk.selected118ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==118)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Sanchong reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const zhongheTopologyTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-zhonghe-township2-topology/proof.json","proofSHA256":"36ad7f25b483cb6d8304395bb745c96b43a96a405adb3c79e7d31dc434b6e7ee","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"2dac9d72e96a5ec071701a669977e6e596beaf541b5b249044d34679f8e78cb3","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"9e63a8b927a29eae37760d45761e0f98e57fd5169a5150abc36ed7d4fa5b89f9","oldRuntime":{"matched":857,"groups":0,"locations":2},"unitCodes":{"01:001:00:002:0163":"10001030030","01:001:00:002:0177":"10001030040"}});
function checkedZhongheTopologyTownship2005Proof(s){const a=s.zhongheTopologyTownship2005DisplayReference,r=zhongheTopologyTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.zhongheTopologyTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Zhonghe topology township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==2||!p.officialCrosswalk.selected2ExactEightColumnsOldNewCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==2||p.geometry.sourceTopologyRawAndProjected?.priorInvalidRawType!=='Polygon'||p.geometry.sourceTopologyRawAndProjected?.exactProjectionPaths!==20||p.geometry.sourceTopologyRawAndProjected?.pairCount!==22||p.geometry.sourceTopologyRawAndProjected?.maxRawIntersectionArea!==0||p.geometry.sourceTopologyRawAndProjected?.maxProjectedIntersectionArea!==0||p.geometry.sourceTopologyRawAndProjected?.invalidPairs?.length!==0)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Zhonghe topology township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const ruifangTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-ruifang-township30/proof.json","proofSHA256":"7d730e21e219c7a5fd837381784cce326dc39d1cec60ddbbf843f305b321e0b7","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"93b1581cc3021b61fc8280459418e30d0e25e0cecba530e7b42b023e76e4e8bb","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"b62749a281dfea7358b4d1615c758b904e4c3d0869da65cad0095541219673d9","oldRuntime":{"matched":827,"groups":0,"locations":32},"unitCodes":{"01:001:00:021:0845":"10001120001","01:001:00:021:0846":"10001120002","01:001:00:021:0847":"10001120003","01:001:00:021:0848":"10001120006","01:001:00:021:0849":"10001120004","01:001:00:021:0850":"10001120005","01:001:00:021:0852":"10001120034","01:001:00:021:0853":"10001120009","01:001:00:021:0854":"10001120008","01:001:00:021:0855":"10001120016","01:001:00:021:0857":"10001120015","01:001:00:021:0858":"10001120017","01:001:00:021:0859":"10001120011","01:001:00:021:0860":"10001120012","01:001:00:021:0861":"10001120010","01:001:00:021:0862":"10001120013","01:001:00:021:0863":"10001120018","01:001:00:021:0864":"10001120019","01:001:00:021:0865":"10001120020","01:001:00:021:0866":"10001120021","01:001:00:021:0867":"10001120022","01:001:00:021:0868":"10001120024","01:001:00:021:0869":"10001120025","01:001:00:021:0870":"10001120023","01:001:00:021:0871":"10001120026","01:001:00:021:0874":"10001120032","01:001:00:021:0875":"10001120033","01:001:00:021:0876":"10001120029","01:001:00:021:0877":"10001120030","01:001:00:021:0878":"10001120031"}});
function checkedRuifangTownship2005Proof(s){const a=s.ruifangTownship2005DisplayReference,r=ruifangTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.ruifangTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Ruifang township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==30||!p.officialCrosswalk.selected30ExactEightColumnsOldNewCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==30)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Ruifang township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const shulinTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-shulin-township41/proof.json","proofSHA256":"aeb1820e881f9035994d7b936a870fb5b3cd05ce774496e71d122e688fbb0cec","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"6a0fe2ab751ccf2d0776382b8defc4959eab025715d07e665fddf2d8458992bb","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"2d624c1b3cb2aa1c9794c1220a5ebfc5597b1b88788199935b786f13ca322d67","oldRuntime":{"matched":786,"groups":0,"locations":73},"unitCodes":{"01:001:00:005:0329":"10001070003","01:001:00:005:0330":"10001070002","01:001:00:005:0331":"10001070001","01:001:00:005:0332":"10001070043","01:001:00:005:0334":"10001070032","01:001:00:005:0335":"10001070033","01:001:00:005:0336":"10001070006","01:001:00:005:0337":"10001070035","01:001:00:005:0338":"10001070005","01:001:00:005:0339":"10001070004","01:001:00:005:0340":"10001070029","01:001:00:005:0341":"10001070041","01:001:00:005:0342":"10001070042","01:001:00:005:0343":"10001070008","01:001:00:005:0344":"10001070031","01:001:00:005:0345":"10001070009","01:001:00:005:0346":"10001070030","01:001:00:005:0347":"10001070011","01:001:00:005:0348":"10001070038","01:001:00:005:0349":"10001070010","01:001:00:005:0350":"10001070012","01:001:00:005:0351":"10001070013","01:001:00:005:0352":"10001070028","01:001:00:005:0353":"10001070017","01:001:00:005:0354":"10001070015","01:001:00:005:0355":"10001070034","01:001:00:005:0356":"10001070016","01:001:00:005:0357":"10001070014","01:001:00:005:0358":"10001070039","01:001:00:005:0359":"10001070040","01:001:00:005:0360":"10001070020","01:001:00:005:0361":"10001070019","01:001:00:005:0362":"10001070018","01:001:00:005:0363":"10001070036","01:001:00:005:0364":"10001070037","01:001:00:005:0365":"10001070022","01:001:00:005:0366":"10001070027","01:001:00:005:0367":"10001070024","01:001:00:005:0368":"10001070025","01:001:00:005:0369":"10001070023","01:001:00:005:0370":"10001070026"}});
function checkedShulinTownship2005Proof(s){const a=s.shulinTownship2005DisplayReference,r=shulinTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.shulinTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Shulin township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==41||!p.officialCrosswalk.selected41ExactEightColumnsOldNewCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==41)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Shulin township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const yongheTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-yonghe-township61/proof.json","proofSHA256":"5082f96f2b0be57a7bdbda2e0c4dc95f7a9cab641d52e3e46ffb86b83ad4a097","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"0b7f5408e13dc21cda0c50bf26125959d8c08b33abefa5fc0b74e7a960f5ae1e","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"49ef2dfaebd28f2bed982ceb76b4445fa022c123cd048516099517344974a728","oldRuntime":{"matched":725,"groups":0,"locations":134},"unitCodes":{"01:001:00:003:0220":"10001040036","01:001:00:003:0221":"10001040052","01:001:00:003:0222":"10001040037","01:001:00:003:0223":"10001040023","01:001:00:003:0224":"10001040055","01:001:00:003:0225":"10001040051","01:001:00:003:0226":"10001040001","01:001:00:003:0227":"10001040019","01:001:00:003:0228":"10001040018","01:001:00:003:0229":"10001040054","01:001:00:003:0230":"10001040053","01:001:00:003:0231":"10001040003","01:001:00:003:0232":"10001040004","01:001:00:003:0233":"10001040038","01:001:00:003:0234":"10001040039","01:001:00:003:0235":"10001040006","01:001:00:003:0236":"10001040007","01:001:00:003:0237":"10001040048","01:001:00:003:0238":"10001040047","01:001:00:003:0239":"10001040011","01:001:00:003:0240":"10001040017","01:001:00:003:0241":"10001040016","01:001:00:003:0242":"10001040020","01:001:00:003:0243":"10001040021","01:001:00:003:0244":"10001040012","01:001:00:003:0245":"10001040050","01:001:00:003:0246":"10001040060","01:001:00:003:0247":"10001040049","01:001:00:003:0248":"10001040034","01:001:00:003:0249":"10001040059","01:001:00:003:0250":"10001040035","01:001:00:003:0251":"10001040008","01:001:00:003:0252":"10001040040","01:001:00:003:0253":"10001040031","01:001:00:003:0254":"10001040030","01:001:00:003:0255":"10001040056","01:001:00:003:0256":"10001040032","01:001:00:003:0257":"10001040015","01:001:00:003:0258":"10001040061","01:001:00:003:0259":"10001040026","01:001:00:003:0260":"10001040027","01:001:00:003:0261":"10001040024","01:001:00:003:0262":"10001040025","01:001:00:003:0263":"10001040043","01:001:00:003:0264":"10001040044","01:001:00:003:0265":"10001040033","01:001:00:003:0266":"10001040014","01:001:00:003:0267":"10001040013","01:001:00:003:0268":"10001040062","01:001:00:003:0269":"10001040046","01:001:00:003:0270":"10001040042","01:001:00:003:0271":"10001040041","01:001:00:003:0272":"10001040009","01:001:00:003:0273":"10001040010","01:001:00:003:0274":"10001040002","01:001:00:003:0275":"10001040005","01:001:00:003:0276":"10001040057","01:001:00:003:0277":"10001040058","01:001:00:003:0278":"10001040022","01:001:00:003:0279":"10001040029","01:001:00:003:0280":"10001040028"}});
function checkedYongheTownship2005Proof(s){const a=s.yongheTownship2005DisplayReference,r=yongheTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.yongheTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Yonghe township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==61||!p.officialCrosswalk.selected61ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==61)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Yonghe township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const zhongheTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261230-2005-zhonghe-township89/proof.json","proofSHA256":"e050e8fa39b5a7d1cd7ea9d100771494aa6c5ab482f562d860f7d1a07fe37f27","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"4f73dbb09717745d0a350de0d7815568c44d02ba4ce080181e68e7eaf9aaf980","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"7cc1b2c3f4a4207fac360ad58637c3ff969bde4c2133aea6ea465e3a56eda21c","oldRuntime":{"matched":636,"groups":0,"locations":223},"unitCodes":{"01:001:00:002:0127":"10001030001","01:001:00:002:0128":"10001030007","01:001:00:002:0129":"10001030008","01:001:00:002:0130":"10001030009","01:001:00:002:0131":"10001030093","01:001:00:002:0132":"10001030073","01:001:00:002:0133":"10001030010","01:001:00:002:0134":"10001030011","01:001:00:002:0135":"10001030012","01:001:00:002:0136":"10001030013","01:001:00:002:0137":"10001030014","01:001:00:002:0138":"10001030015","01:001:00:002:0139":"10001030016","01:001:00:002:0141":"10001030018","01:001:00:002:0142":"10001030019","01:001:00:002:0143":"10001030025","01:001:00:002:0144":"10001030026","01:001:00:002:0145":"10001030002","01:001:00:002:0146":"10001030003","01:001:00:002:0147":"10001030004","01:001:00:002:0148":"10001030005","01:001:00:002:0149":"10001030083","01:001:00:002:0150":"10001030006","01:001:00:002:0151":"10001030084","01:001:00:002:0152":"10001030074","01:001:00:002:0153":"10001030020","01:001:00:002:0154":"10001030021","01:001:00:002:0155":"10001030075","01:001:00:002:0156":"10001030022","01:001:00:002:0157":"10001030023","01:001:00:002:0158":"10001030024","01:001:00:002:0159":"10001030027","01:001:00:002:0160":"10001030028","01:001:00:002:0161":"10001030076","01:001:00:002:0162":"10001030029","01:001:00:002:0164":"10001030031","01:001:00:002:0165":"10001030032","01:001:00:002:0166":"10001030077","01:001:00:002:0167":"10001030072","01:001:00:002:0168":"10001030033","01:001:00:002:0169":"10001030092","01:001:00:002:0170":"10001030034","01:001:00:002:0171":"10001030035","01:001:00:002:0172":"10001030036","01:001:00:002:0173":"10001030037","01:001:00:002:0174":"10001030038","01:001:00:002:0175":"10001030039","01:001:00:002:0176":"10001030078","01:001:00:002:0178":"10001030079","01:001:00:002:0179":"10001030041","01:001:00:002:0180":"10001030042","01:001:00:002:0181":"10001030043","01:001:00:002:0182":"10001030080","01:001:00:002:0183":"10001030044","01:001:00:002:0184":"10001030081","01:001:00:002:0185":"10001030082","01:001:00:002:0186":"10001030045","01:001:00:002:0187":"10001030046","01:001:00:002:0188":"10001030047","01:001:00:002:0189":"10001030048","01:001:00:002:0190":"10001030049","01:001:00:002:0191":"10001030050","01:001:00:002:0192":"10001030051","01:001:00:002:0193":"10001030052","01:001:00:002:0194":"10001030085","01:001:00:002:0195":"10001030053","01:001:00:002:0196":"10001030086","01:001:00:002:0198":"10001030055","01:001:00:002:0199":"10001030056","01:001:00:002:0200":"10001030087","01:001:00:002:0201":"10001030057","01:001:00:002:0202":"10001030088","01:001:00:002:0203":"10001030058","01:001:00:002:0204":"10001030089","01:001:00:002:0205":"10001030059","01:001:00:002:0206":"10001030060","01:001:00:002:0207":"10001030061","01:001:00:002:0208":"10001030062","01:001:00:002:0209":"10001030063","01:001:00:002:0210":"10001030090","01:001:00:002:0211":"10001030064","01:001:00:002:0212":"10001030065","01:001:00:002:0213":"10001030066","01:001:00:002:0214":"10001030067","01:001:00:002:0215":"10001030068","01:001:00:002:0216":"10001030069","01:001:00:002:0217":"10001030091","01:001:00:002:0218":"10001030070","01:001:00:002:0219":"10001030071"}});
function checkedZhongheTownship2005Proof(s){const a=s.zhongheTownship2005DisplayReference,r=zhongheTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.zhongheTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Zhonghe township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==89||!p.officialCrosswalk.selected89ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==89)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Zhonghe township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const banqiaoTownship2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-banqiao-township125/proof.json","proofSHA256":"bb852981fa7994252cb5094b4b5640ba201a5943c61aa7503d3b277f666d28b1","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"d1490ba70260575e6ff20ff1be58076c844e860b813bfb7de6b1583efd54cd54","geometryLengths":[902,4],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","45029ace088b4c281f36b5e86a6ec1421dc53882d012367fa856041a93819568"],"selectedGeometrySHA256":"22d125ba1a78b781442b4bc627e7403b766cebef346e777f9b55a2f29df61870","oldRuntime":{"matched":511,"groups":0,"locations":348},"unitCodes":{"01:001:00:001:0001":"10001010001","01:001:00:001:0002":"10001010002","01:001:00:001:0003":"10001010003","01:001:00:001:0004":"10001010004","01:001:00:001:0005":"10001010005","01:001:00:001:0006":"10001010006","01:001:00:001:0007":"10001010007","01:001:00:001:0008":"10001010008","01:001:00:001:0009":"10001010009","01:001:00:001:0010":"10001010101","01:001:00:001:0011":"10001010010","01:001:00:001:0012":"10001010011","01:001:00:001:0013":"10001010012","01:001:00:001:0014":"10001010013","01:001:00:001:0015":"10001010114","01:001:00:001:0016":"10001010014","01:001:00:001:0017":"10001010015","01:001:00:001:0018":"10001010102","01:001:00:001:0019":"10001010016","01:001:00:001:0020":"10001010017","01:001:00:001:0021":"10001010018","01:001:00:001:0022":"10001010115","01:001:00:001:0023":"10001010019","01:001:00:001:0024":"10001010020","01:001:00:001:0025":"10001010022","01:001:00:001:0027":"10001010023","01:001:00:001:0028":"10001010103","01:001:00:001:0029":"10001010024","01:001:00:001:0030":"10001010116","01:001:00:001:0031":"10001010025","01:001:00:001:0032":"10001010026","01:001:00:001:0033":"10001010027","01:001:00:001:0034":"10001010028","01:001:00:001:0035":"10001010029","01:001:00:001:0036":"10001010030","01:001:00:001:0037":"10001010031","01:001:00:001:0038":"10001010032","01:001:00:001:0039":"10001010104","01:001:00:001:0040":"10001010033","01:001:00:001:0041":"10001010034","01:001:00:001:0042":"10001010035","01:001:00:001:0043":"10001010117","01:001:00:001:0044":"10001010036","01:001:00:001:0045":"10001010037","01:001:00:001:0046":"10001010105","01:001:00:001:0047":"10001010038","01:001:00:001:0048":"10001010039","01:001:00:001:0049":"10001010040","01:001:00:001:0050":"10001010041","01:001:00:001:0051":"10001010042","01:001:00:001:0052":"10001010118","01:001:00:001:0053":"10001010043","01:001:00:001:0054":"10001010106","01:001:00:001:0055":"10001010044","01:001:00:001:0056":"10001010045","01:001:00:001:0057":"10001010119","01:001:00:001:0058":"10001010046","01:001:00:001:0059":"10001010047","01:001:00:001:0060":"10001010048","01:001:00:001:0061":"10001010049","01:001:00:001:0062":"10001010050","01:001:00:001:0063":"10001010051","01:001:00:001:0064":"10001010052","01:001:00:001:0065":"10001010053","01:001:00:001:0066":"10001010054","01:001:00:001:0067":"10001010107","01:001:00:001:0068":"10001010055","01:001:00:001:0069":"10001010056","01:001:00:001:0070":"10001010120","01:001:00:001:0071":"10001010057","01:001:00:001:0072":"10001010058","01:001:00:001:0073":"10001010108","01:001:00:001:0074":"10001010059","01:001:00:001:0075":"10001010060","01:001:00:001:0076":"10001010061","01:001:00:001:0077":"10001010121","01:001:00:001:0078":"10001010062","01:001:00:001:0079":"10001010063","01:001:00:001:0080":"10001010064","01:001:00:001:0081":"10001010065","01:001:00:001:0082":"10001010066","01:001:00:001:0083":"10001010067","01:001:00:001:0084":"10001010068","01:001:00:001:0085":"10001010109","01:001:00:001:0086":"10001010069","01:001:00:001:0087":"10001010122","01:001:00:001:0088":"10001010070","01:001:00:001:0089":"10001010071","01:001:00:001:0090":"10001010072","01:001:00:001:0091":"10001010073","01:001:00:001:0092":"10001010110","01:001:00:001:0093":"10001010074","01:001:00:001:0094":"10001010075","01:001:00:001:0095":"10001010076","01:001:00:001:0096":"10001010077","01:001:00:001:0097":"10001010078","01:001:00:001:0098":"10001010079","01:001:00:001:0099":"10001010080","01:001:00:001:0100":"10001010081","01:001:00:001:0101":"10001010082","01:001:00:001:0102":"10001010083","01:001:00:001:0103":"10001010123","01:001:00:001:0104":"10001010084","01:001:00:001:0105":"10001010085","01:001:00:001:0106":"10001010111","01:001:00:001:0107":"10001010086","01:001:00:001:0108":"10001010087","01:001:00:001:0109":"10001010088","01:001:00:001:0110":"10001010089","01:001:00:001:0111":"10001010090","01:001:00:001:0112":"10001010091","01:001:00:001:0113":"10001010125","01:001:00:001:0114":"10001010126","01:001:00:001:0115":"10001010092","01:001:00:001:0116":"10001010093","01:001:00:001:0117":"10001010094","01:001:00:001:0118":"10001010095","01:001:00:001:0119":"10001010096","01:001:00:001:0120":"10001010097","01:001:00:001:0121":"10001010098","01:001:00:001:0122":"10001010113","01:001:00:001:0123":"10001010099","01:001:00:001:0124":"10001010124","01:001:00:001:0125":"10001010100","01:001:00:001:0126":"10001010112"}});
function checkedBanqiaoTownship2005Proof(s){const a=s.banqiaoTownship2005DisplayReference,r=banqiaoTownship2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-12-03'||s.office!=='township'||s.ballot!=='regional'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.banqiaoTownship2005DisplayReference;const file='assets/village-elections/2005-township-regional/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Banqiao township display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==125||!p.officialCrosswalk.selected125ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==125)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Banqiao township reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
const zhonghe2005DisplayPin=Object.freeze({"proofFile":"reports/research-handoffs/20261229-2005-zhonghe-assembly89/proof.json","proofSHA256":"05ecca46ebcdaf48b93b4647057314bb8670215a32f06c21f40d184cf374647c","date":"2011-01-01","exactElectionDayBoundary":false,"oldShardSHA256":"f2e3f8a0ae7d15e73a39379970ed874f07db8b36243918d50661f208a06c19c2","geometryLengths":[902,3],"geometrySHA256s":["32bba1b41289e6cf487c7f77a3d94430dee4cef9c9d99c6e3cc83636afec7dee","cd7e0d811096aa79478f132f8380d7d9777e39d7ed2a53d06c56d472d42a55fd"],"selectedGeometrySHA256":"7cc1b2c3f4a4207fac360ad58637c3ff969bde4c2133aea6ea465e3a56eda21c","oldRuntime":{"matched":485,"groups":0,"locations":367},"unitCodes":{"03:001:00:003:0246":"10001030001","03:001:00:003:0247":"10001030007","03:001:00:003:0248":"10001030008","03:001:00:003:0249":"10001030009","03:001:00:003:0250":"10001030093","03:001:00:003:0251":"10001030073","03:001:00:003:0252":"10001030010","03:001:00:003:0253":"10001030011","03:001:00:003:0254":"10001030012","03:001:00:003:0255":"10001030013","03:001:00:003:0256":"10001030014","03:001:00:003:0257":"10001030015","03:001:00:003:0258":"10001030016","03:001:00:003:0260":"10001030018","03:001:00:003:0261":"10001030019","03:001:00:003:0262":"10001030025","03:001:00:003:0263":"10001030026","03:001:00:003:0264":"10001030002","03:001:00:003:0265":"10001030003","03:001:00:003:0266":"10001030004","03:001:00:003:0267":"10001030005","03:001:00:003:0268":"10001030083","03:001:00:003:0269":"10001030006","03:001:00:003:0270":"10001030084","03:001:00:003:0271":"10001030074","03:001:00:003:0272":"10001030020","03:001:00:003:0273":"10001030021","03:001:00:003:0274":"10001030075","03:001:00:003:0275":"10001030022","03:001:00:003:0276":"10001030023","03:001:00:003:0277":"10001030024","03:001:00:003:0278":"10001030027","03:001:00:003:0279":"10001030028","03:001:00:003:0280":"10001030076","03:001:00:003:0281":"10001030029","03:001:00:003:0283":"10001030031","03:001:00:003:0284":"10001030032","03:001:00:003:0285":"10001030077","03:001:00:003:0286":"10001030072","03:001:00:003:0287":"10001030033","03:001:00:003:0288":"10001030092","03:001:00:003:0289":"10001030034","03:001:00:003:0290":"10001030035","03:001:00:003:0291":"10001030036","03:001:00:003:0292":"10001030037","03:001:00:003:0293":"10001030038","03:001:00:003:0294":"10001030039","03:001:00:003:0295":"10001030078","03:001:00:003:0297":"10001030079","03:001:00:003:0298":"10001030041","03:001:00:003:0299":"10001030042","03:001:00:003:0300":"10001030043","03:001:00:003:0301":"10001030080","03:001:00:003:0302":"10001030044","03:001:00:003:0303":"10001030081","03:001:00:003:0304":"10001030082","03:001:00:003:0305":"10001030045","03:001:00:003:0306":"10001030046","03:001:00:003:0307":"10001030047","03:001:00:003:0308":"10001030048","03:001:00:003:0309":"10001030049","03:001:00:003:0310":"10001030050","03:001:00:003:0311":"10001030051","03:001:00:003:0312":"10001030052","03:001:00:003:0313":"10001030085","03:001:00:003:0314":"10001030053","03:001:00:003:0315":"10001030086","03:001:00:003:0317":"10001030055","03:001:00:003:0318":"10001030056","03:001:00:003:0319":"10001030087","03:001:00:003:0320":"10001030057","03:001:00:003:0321":"10001030088","03:001:00:003:0322":"10001030058","03:001:00:003:0323":"10001030089","03:001:00:003:0324":"10001030059","03:001:00:003:0325":"10001030060","03:001:00:003:0326":"10001030061","03:001:00:003:0327":"10001030062","03:001:00:003:0328":"10001030063","03:001:00:003:0329":"10001030090","03:001:00:003:0330":"10001030064","03:001:00:003:0331":"10001030065","03:001:00:003:0332":"10001030066","03:001:00:003:0333":"10001030067","03:001:00:003:0334":"10001030068","03:001:00:003:0335":"10001030069","03:001:00:003:0336":"10001030091","03:001:00:003:0337":"10001030070","03:001:00:003:0338":"10001030071"}});
function checkedZhonghe2005Proof(s){const a=s.zhonghe2005DisplayReference,r=zhonghe2005DisplayPin;if(!a||s.countyCode!=='10001'||s.year!==2005||s.electionDate!=='2005-05-14'||s.office!=='national-assembly'||s.ballot!=='party'||s.nature!=='regular'||JSON.stringify(a)!==JSON.stringify(r))return null;
 const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex'),old={...s};delete old.zhonghe2005DisplayReference;const file='assets/village-elections/2005-national-assembly-party/10001.json';if(Object.hasOwn(old,'file')){if(old.file!==file)return null;delete old.file;}if(hash(JSON.stringify(old)+'\n')!==r.oldShardSHA256)return null;
 const p=read(r.proofFile,f=>{const b=fs.readFileSync(f);if(hash(b)!==r.proofSHA256)throw Error('2005 Zhonghe display proof digest');return JSON.parse(b)});if(p.exactElectionDayBoundary!==false||p.geometry.maxIntersectionArea!==0||p.sourceFile!==file||p.oldShardSHA256!==r.oldShardSHA256||p.geometry.selectedGeometrySHA256!==r.selectedGeometrySHA256||JSON.stringify(p.unitCodes)!==JSON.stringify(r.unitCodes)||p.rows.length!==89||!p.officialCrosswalk.selected89ExactCodeAndNames||p.geometry.rawAtlasPropertyExactCount!==89)return null;
 const f=p.geometry.geometryFiles.flatMap((f,i)=>read(f,z=>{const b=fs.readFileSync(z);if(hash(b)!==r.geometrySHA256s[i])throw Error('2005 Zhonghe reference geometry digest');return JSON.parse(b)})),ids=new Set(Object.values(r.unitCodes)),sel=f.filter(x=>ids.has(x.id));if(sel.length!==ids.size||new Set(sel.map(x=>x.id)).size!==ids.size||hash(JSON.stringify(sel)+'\n')!==r.selectedGeometrySHA256)return null;
 return Object.hasOwn(s,'file')?{...old,file:s.file}:old;}
function reconcile(s){
 if(s?.ruifangCouncil2005DisplayReference){const old=checkedRuifangCouncil2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'ruifangCouncil2005_display_reference',state:'conflict'}]};}
 if(s?.banqiaoAssembly2005DisplayReference){const old=checkedBanqiaoAssembly2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'banqiaoAssembly2005_display_reference',state:'conflict'}]};}
 if(s?.sanchongAssembly2005DisplayReference){const old=checkedSanchongAssembly2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'sanchongAssembly2005_display_reference',state:'conflict'}]};}
 if(s?.zhongheTopologyTownship2005DisplayReference){const old=checkedZhongheTopologyTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'zhongheTopologyTownship2005_display_reference',state:'conflict'}]};}
 if(s?.ruifangTownship2005DisplayReference){const old=checkedRuifangTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'ruifangTownship2005_display_reference',state:'conflict'}]};}
 if(s?.shulinTownship2005DisplayReference){const old=checkedShulinTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'shulinTownship2005_display_reference',state:'conflict'}]};}
 if(s?.yongheTownship2005DisplayReference){const old=checkedYongheTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'yongheTownship2005_display_reference',state:'conflict'}]};}
 if(s?.zhongheTownship2005DisplayReference){const old=checkedZhongheTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'zhongheTownship2005_display_reference',state:'conflict'}]};}
 if(s?.banqiaoTownship2005DisplayReference){const old=checkedBanqiaoTownship2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'banqiaoTownship2005_display_reference',state:'conflict'}]};}
 if(s?.zhonghe2005DisplayReference){const old=checkedZhonghe2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'zhonghe2005_display_reference',state:'conflict'}]};}
 if(s?.sanchong2005DisplayReference){const old=checkedSanchong2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'sanchong2005_display_reference',state:'conflict'}]};}
 if(s?.banqiaoMayor2005DisplayReference){const old=checkedBanqiaoMayor2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'banqiaoMayor2005_display_reference',state:'conflict'}]};}
 if(s?.ruifang2005DisplayReference){const old=checkedRuifang2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'ruifang2005_display_reference',state:'conflict'}]};}
 if(s?.banqiao2005DisplayReference){const old=checkedBanqiao2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'banqiao2005_display_reference',state:'conflict'}]};}
 if(s?.chiayi2012CountyGlyphReference){const old=checkedCY2012Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'chiayi2012_county_glyph_reference',state:'conflict'}]};}
 if(s?.pttd2005DisplayReference){const old=checkedPTTD2005Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:"pttd2005_display_reference",state:"conflict"}]};}
 if(s?.yuanlin2009DafengReference){const old=checkedYL2009Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'yuanlin2009_dafeng_reference',state:'conflict'}]};}
 if(s?.yuanlin2008DafengReference){const old=checkedYL2008Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'yuanlin2008_dafeng_reference',state:'conflict'}]};}
 if(s?.miaoli2012ToufenReference){const old=checkedTF2012Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'miaoli2012_toufen_reference',state:'conflict'}]};}
 if(s?.chiayi2009CountyGlyphReference){const old=checkedCY2009Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:"chiayi2009_county_glyph_reference",state:"conflict"}]};}
 if(s?.chiayi2008CountyGlyphReference){const old=checkedCY2008Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:"chiayi2008_county_glyph_reference",state:"conflict"}]};}
 if(s?.chiayi0405CountyGlyphReference){const old=checkedCY0405Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:"chiayi0405_county_glyph_reference",state:"conflict"}]};}
 if(s?.yuanlin2012DafengReference){const old=checkedYL2012Proof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:"yuanlin2012_dafeng_reference",state:"conflict"}]};}
 if(s?.hsinchu2005CouncilReference){const old=checkedHS2005CouncilProof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'hs2005_council_reference',state:'conflict'}]};}
 if(s?.miaoliChanghua2005CouncilReference){const old=checkedMC2005CouncilProof(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'mc2005_council_reference',state:'conflict'}]};}
 if(s?.pingtungWayaoIndigenousReference){const old=restorePingtungWayaoIndigenous(s);return old?reconcile(old):{checks:0,issues:[{scope:s.county,field:'pingtung_wayao_indigenous_reference',state:'conflict'}]};}
 if(s?.late1990LocalGlyphReference&&!checkedLate1990LocalGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'late1990_local_glyph_reference',state:'conflict'}]};
 if(s?.preMillenniumMetroGlyphReference&&!checkedPreMillenniumMetroGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'pre_millennium_metro_glyph_reference',state:'conflict'}]};
 if(s?.provincial1994HistoricalGlyphReference&&!checkedProvincial1994HistoricalGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'provincial1994_historical_glyph_reference',state:'conflict'}]};
 if(s?.mayor1993HistoricalGlyphReference&&!checkedMayor1993HistoricalGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'mayor1993_historical_glyph_reference',state:'conflict'}]};
 if(s?.taipei1992HistoricalGlyphReference&&!checkedTaipei1992HistoricalGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'taipei1992_historical_glyph_reference',state:'conflict'}]};
 if(s?.pingtungEarlyWayaoReference&&!checkedPingtungEarlyWayaoProof(s))return {checks:0,issues:[{scope:s.county,field:'pingtung_early_wayao_reference',state:'conflict'}]};
 if(s?.pingtungWayaoNccuReference&&!checkedPingtungWayaoNccuProof(s))return {checks:0,issues:[{scope:s.county,field:'pingtung_wayao_nccu_reference',state:'conflict'}]};
 if(s?.pingtungWayao1993Reference&&!checkedPingtungWayao1993Proof(s))return {checks:0,issues:[{scope:s.county,field:'pingtung_wayao_1993_reference',state:'conflict'}]};
 if(s?.westNorth2004HistoricalReference&&!checkedWestNorth2004Proof(s))return {checks:0,issues:[{scope:s.county,field:'west_north_2004_reference',state:'conflict'}]};
 if(s?.westNorthLegislativeMayorReference&&!checkedWestNorthLegislativeMayorProof(s))return {checks:0,issues:[{scope:s.county,field:'west_north_legislative_mayor_reference',state:'conflict'}]};
 if(s?.taoyuan2005CouncilReference&&!checkedTaoyuan2005CouncilProof(s))return {checks:0,issues:[{scope:s.county,field:'taoyuan2005_council_reference',state:'conflict'}]};
 if(s?.centralCountyCouncilReference&&!checkedCentralCountyCouncilProof(s))return {checks:0,issues:[{scope:s.county,field:'central_council_reference',state:'conflict'}]};
 if(s?.westNorthCountyCouncilReference&&!checkedWestNorthCountyCouncilProof(s))return {checks:0,issues:[{scope:s.county,field:'west_north_council_reference',state:'conflict'}]};
 if(s?.westNorthNationalAssemblyReference&&!checkedWestNorthNationalAssemblyProof(s))return {checks:0,issues:[{scope:s.county,field:'west_north_assembly_party_reference',state:'conflict'}]};
 if(s?.millenniumHistoricalGlyphReference&&!checkedMillenniumHistoricalGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'millennium_historical_glyph_reference',state:'conflict'}]};
 if(s?.preMillenniumCentralGlyphReference&&!checkedPreMillenniumCentralGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'pre_millennium_central_glyph_reference',state:'conflict'}]};
 if(s?.earlierCentralGlyphReference&&!checkedEarlierCentralGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'earlier_central_glyph_reference',state:'conflict'}]};
 if(s?.earlyCentralGlyphReference&&!checkedEarlyCentralGlyphProof(s))return {checks:0,issues:[{scope:s.county,field:'early_central_glyph_reference',state:'conflict'}]};
 if(s?.pingtung2008WayaoReference&&!checkedPingtung2008WayaoProof(s))return {checks:0,issues:[{scope:s.county,field:'pingtung_2008_wayao_reference',state:'conflict'}]};
 if(s?.nantouPingtungGlyph2009Reference&&!checkedNantouPingtungGlyph2009Proof(s))return {checks:0,issues:[{scope:s.county,field:'nantou_pingtung_glyph_2009_reference',state:'conflict'}]};
 if(s?.centralGlyph2008Reference&&!checkedCentralGlyph2008Proof(s))return {checks:0,issues:[{scope:s.county,field:'central_glyph_2008_reference',state:'conflict'}]};
 if(s?.southernCentralGlyph2012Reference&&!checkedSouthernCentralGlyph2012Proof(s))return {checks:0,issues:[{scope:s.county,field:'southern_central_glyph_2012_reference',state:'conflict'}]};
 if(s?.centralGlyph2009Reference&&!checkedCentralGlyph2009Proof(s))return {checks:0,issues:[{scope:s.county,field:'central_glyph_2009_reference',state:'conflict'}]};
 if(s?.metroGlyph2008Reference&&!checkedMetroGlyph2008Proof(s))return {checks:0,issues:[{scope:s.county,field:'metro_glyph_2008_reference',state:'conflict'}]};
 if(s?.yunlinGlyph2012Reference&&!checkedYunlinGlyph2012Proof(s))return {checks:0,issues:[{scope:s.county,field:'yunlin_glyph_2012_reference',state:'conflict'}]};
 if(s?.oldGlyph2012Reference&&!checkedOldGlyph2012Proof(s))return {checks:0,issues:[{scope:s.county,field:'old_glyph_2012_reference',state:'conflict'}]};
 if(s?.north2020StableScope&&!checkedNorth2020Proof(s))return {checks:0,issues:[{scope:s.county,field:'north2020_village_reference',state:'conflict'}]};
 if(s?.nantou2020StableScope&&!checkedNantou2020Proof(s))return {checks:0,issues:[{scope:s.county,field:'nantou2020_village_reference',state:'conflict'}]};
 if(s?.namasia2012Reference&&!checkedNamasia2012Proof(s))return {checks:0,issues:[{scope:s.county,field:'namasia2012_town_code_reference',state:'conflict'}]};
 if(s?.penghu2018XiyuScopedReference&&!checkedPenghuXiyu2018Proof(s))return {checks:0,issues:[{scope:s.county,field:'penghu2018_xiyu_scoped_reference',state:'conflict'}]};
 if(s?.miaoliTaidong2020StableScope&&!checkedStable2020Proof(s))return {checks:0,issues:[{scope:s.county,field:'stable2020_village_reference',state:'conflict'}]};
 if(s?.taoyuan2018ScopedReference&&!checkedTaoyuan2018Proof(s))return {checks:0,issues:[{scope:s.county,field:'taoyuan2018_scoped_reference',state:'conflict'}]};
 if(s?.kaohsiung2018ScopedReference&&!checkedKaohsiung2018Proof(s))return {checks:0,issues:[{scope:s.county,field:'kaohsiung2018_scoped_reference',state:'conflict'}]};
 if(s?.taidongTaixi2008Reference&&!checkedTaidongTaixi2008Reference(s))return {checks:0,issues:[{scope:s.county,field:'taidong_taixi_2008_reference',state:'conflict'}]};
 if(s?.fuxing2008Reference&&!checkedFuxing2008Reference(s))return {checks:0,issues:[{scope:s.county,field:'fuxing2008_reference',state:'conflict'}]};
 if(s?.matsu1991TopologySupplement&&!checkedMatsu1991TopologyProof(s))return {checks:0,issues:[{scope:s.county,field:'matsu1991_topology_supplement',state:'conflict'}]};
 if(s?.chiayi2009HistoricalReferenceSupplement&&!checkedChiayi2009Reference(s))return {checks:0,issues:[{scope:s.county,field:'chiayi_2009_historical_reference_scope',state:'conflict'}]};
 if(s?.taoyuan2009LongtanReference&&!checkedTaoyuan2009LongtanReference(s))return {checks:0,issues:[{scope:s.county,field:'taoyuan2009_longtan_reference',state:'conflict'}]};
 if(s?.taoyuan2009RuralReference&&!checkedTaoyuan2009RuralReference(s))return {checks:0,issues:[{scope:s.county,field:'taoyuan2009_rural_reference',state:'conflict'}]};
 if(s?.miaoli2009ToufenReference&&!checkedMiaoli2009ToufenReference(s))return {checks:0,issues:[{scope:s.county,field:'miaoli2009_toufen_reference',state:'conflict'}]};
 if(s?.changhua2009YuanlinReference&&!checkedChanghua2009YuanlinReference(s))return {checks:0,issues:[{scope:s.county,field:'changhua2009_yuanlin_reference',state:'conflict'}]};
 if(s?.penghu2009MagongHuxiReference&&!checkedPenghu2009MagongHuxiReference(s))return {checks:0,issues:[{scope:s.county,field:'penghu2009_magong_huxi_reference',state:'conflict'}]};
 if(s?.miaoli2009ZhunanReference&&!checkedMiaoli2009ZhunanReference(s))return {checks:0,issues:[{scope:s.county,field:'miaoli2009_zhunan_reference',state:'conflict'}]};
 if(s?.taoyuan2009YangmeiReference&&!checkedTaoyuan2009YangmeiReference(s))return {checks:0,issues:[{scope:s.county,field:'taoyuan2009_yangmei_reference',state:'conflict'}]};
 if(s?.taoyuan2009RosterReference&&!checkedTaoyuan2009RosterReference(s))return {checks:0,issues:[{scope:s.county,field:"taoyuan2009_roster_reference",state:"conflict"}]};
 if(s?.council2005IndRosterReference&&!checkedCouncil2005IndRosterReference(s))return {checks:0,issues:[{scope:s.county,field:"council2005_indigenous_roster_reference",state:"conflict"}]};
 if(s?.kaohsiung2006RosterReference&&!checkedKaohsiung2006RosterReference(s))return {checks:0,issues:[{scope:s.county,field:'kaohsiung2006_roster_reference',state:'conflict'}]};
 if(s?.year===2004&&s.office==='president'&&s.countyCode==='09007'&&s.coverageScope==='matsu2004_2012_verified_whole_group_reference')return reconcilePresident2004Lienchiang(s);
 if(s?.coverageScope==='president2004_initial_three_source_towns')return reconcilePresident2004Initial(s);
 if(s?.coverageScope==='taipei2001_indigenous_official_scope')return reconcileTaipei2001Ind(s);
 if(s?.year===2002&&s.electionDate==='2002-01-26'&&s.office==='council'&&s.ballot==='plains'&&['10001','10006'].includes(s.countyCode)){
  // The two direct A rows have an audited one-vote arithmetic disagreement.
  // Authoritative current district treatment uses exact candidate sums and all direct D towns;
  // never overwrite the original A variant or turn a missing village statistic into zero.
  const fail=(scope,field)=>({checks:0,issues:[{scope,field,state:'conflict'}]}),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),readJson=p=>read(p,f=>JSON.parse(fs.readFileSync(f)));
  const p=readJson('reports/research-handoffs/20261223-2002-plains-taipei-taichung-preflight/materialized-proof.json')[s.countyCode],r=readJson('reports/research-handoffs/20261223-2002-plains-taipei-taichung-preflight/next-proof.json'),ds=readJson('assets/history-local-2002.json'),local=readJson('assets/history-council-town-2002.json');
  const expected=s.countyCode==='10001'?{rows:1008,maps:234,towns:29,A:[13722,5706,5584,122],D:[13722,5707,5585,122]}:{rows:377,maps:147,towns:21,A:[2666,1423,1388,35],D:[2666,1422,1387,35]};
  const statFields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],m=s.historicalReferenceScope?.unitCodes??{},variant=s.sourceDistrictVariant;
  if(!p||s.nature!=='regular'||s.county!==p.county||s.coverageScope!=='council2002_checked_towns'||s.mapRenderable!==false||s.units?.length!==expected.rows||Object.keys(p.units).length!==expected.rows||Object.keys(m).length!==expected.maps||!same(s.coverage,p.coverage)||!same(s.provenance,p.sourcePins)||!same(variant,p.sourceDistrictVariant)||!same(variant?.cecFixedAndDirectDistrict,expected.A)||!same(variant?.directTownRollupAndFormal,expected.D)||variant.candidateVoteTotal!==expected.D[2]||s.verification?.cec?.directVillageVotesCrosschecked!==false||s.verification?.cec?.directTownParentsCrosschecked!==true)return fail(s.county,'plains2002_scope');
  const cc=ds.contests.find(c=>c.contest_id===p.cid),cands=ds.candidacies.filter(c=>c.contest_id===p.cid),ids=new Map(s.candidates.map(c=>[c.id,c.number]));
  if(!cc||!same(statFields.map(k=>cc[k]),expected.D)||ids.size!==cands.length||s.candidates.length!==cands.length||cands.reduce((z,c)=>z+c.votes,0)!==expected.D[2]||!cands.every(c=>s.candidates.some(a=>a.id===c.candidacy_id&&a.number===c.ballot_number&&a.nameOfficial===c.candidate_name_official&&a.party===c.party_name&&a.officialElected===c.elected_official)))return fail(s.county,'plains2002_formal_district');
  const mountain=readJson('assets/village-elections/2002-council-mountain/'+s.countyCode+'.json'),town=readJson('assets/village-elections/2002-township-regional/'+s.countyCode+'.json'),geoms=readJson(p.mapFile),mi=new Map(mountain.units.map(x=>[x.id,x])),ti=new Map(town.units.map(x=>[x.id,x])),gi=new Map(geoms.map(x=>[x.id,x])),seen=new Set,refs=new Set;
  let checks=0;
  for(const u of s.units){
   const z=p.units[u.id],mid=m[u.id]??null,a=z&&mi.get(z[13]),b=z&&ti.get(z[14]),f=gi.get(mid),missing=statFields.filter(k=>u.statistics[k]===null);
   if(!z||seen.has(u.id)||u.sourceCode!==null||u.originalReportingKey!==null||u.originalReportingCode!==null||u.directCECOriginalVillageVotesCrosschecked!==false||u.boundaryStatus!=='missing'||u.unitType!=='village'||
    !same([u.nameOfficial,u.townCode,u.town,u.townOfficial,u.contestId,u.districtCode,mid,statFields.map(k=>u.statistics[k]),u.votes,u.originalTownKey,u.invalidVotesBasis,u.derivedVoteZeros,u.missingStatisticsFields??null],z.slice(0,13))||
    (missing.length?(u.statisticsCoverage!=='partial_original'||u.originalMissingStatisticsAsPrinted!=='--'||!same(missing,u.missingStatisticsFields)):(u.statisticsCoverage==='partial_original'))||
    (u.statistics.valid_votes===null&&u.votes.some(([,v])=>v!==0))||
    (u.invalidVotesBasis==='derived_from_printed_cast_minus_valid'&&(u.statistics.invalid_votes!==0||u.statistics.ballots_cast!==u.statistics.valid_votes||u.statistics.valid_votes===null))||
    !a||a.nameOfficial!==u.nameOfficial||a.townCode!==u.townCode||a.name!==u.name)return fail(u.id,'plains2002_row_provenance');
   seen.add(u.id);
   if(mid){if(refs.has(mid)||u.historicalHouseholdVillageCode!==mid||!b||b.nameOfficial!==u.nameOfficial||b.townCode!==u.townCode||mountain.historicalReferenceScope.unitCodes[a.id]!==mid||town.historicalReferenceScope.unitCodes[b.id]!==mid||f?.townId!==u.townCode||f?.nameOfficial!==u.nameOfficial||!f?.d)return fail(u.id,'plains2002_reference');refs.add(mid)}
   else if(u.historicalHouseholdVillageCode!==undefined)return fail(u.id,'plains2002_bad_reference');checks+=3;
  }
  const ts=new Set(s.units.map(u=>u.townCode)),issues=[],cp=local.contests.find(c=>c.contest_id===p.cid);if(ts.size!==expected.towns||Object.keys(p.parents).length!==expected.towns||!cp||refs.size!==expected.maps)return fail(s.county,'plains2002_parent_scope');
  for(const tc of ts){
   const a=p.parents[tc],rows=s.units.filter(u=>u.townCode===tc);if(!a||rows.some(u=>!same(u.originalTownKey,a.code)||u.town!==a.town))return fail(tc,'plains2002_town');
   const official=Object.fromEntries(cp.rows.filter(c=>c.town===a.town).map(c=>[String(c.ballot_number),c.votes]));if(!Object.keys(official).length||!Object.entries(official).every(([no,v])=>a.votes[no]===v)||!Object.entries(a.votes).every(([no,v])=>official[no]===v))return fail(tc,'plains2002_formal_town_parent');
   const stats=Object.fromEntries(statFields.map((k,i)=>[k,a.stats[i]]));for(const k of statFields){const values=rows.map(u=>u.statistics[k]).filter(Number.isSafeInteger);if(values.reduce((n,v)=>n+v,0)>stats[k])return fail(tc,'plains2002_known_stats_over_parent')}
   const q=compare(rows,ids,stats,a.votes);checks+=q.checks;issues.push(...q.issues.map(x=>({...x,scope:tc})));
  }
  const dsum=statFields.map((_,i)=>Object.values(p.parents).reduce((z,a)=>z+a.stats[i],0)),dv=Object.fromEntries(cands.map(c=>[c.ballot_number,Object.values(p.parents).reduce((z,a)=>z+(a.votes[c.ballot_number]??0),0)]));
  if(!same(dsum,expected.D)||cands.some(c=>dv[c.ballot_number]!==c.votes)||r.districtVariants[s.countyCode].candidateVoteTotal!==expected.D[2])return fail(s.county,'plains2002_district_parent');
  return {checks,issues};
 }
 if(s?.coverageScope==='council2002_changhua_nccu_tv_parent_checked'){
  // One documented source-scope exception: direct CEC village L/T is unavailable.
  // Keep the ordinary CEC original-key gate for every other regional shard.
  const fail=(scope,field)=>({checks:0,issues:[{scope,field,state:'conflict'}]});
  const readJson=p=>read(p,f=>JSON.parse(fs.readFileSync(f)));
  const p=readJson('reports/research-handoffs/20261223-changhua2002-regional/proof.json');
  const ds=readJson('assets/history-local-2002.json'),local=readJson('assets/history-council-town-2002.json');
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ks=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(s.year!==2002||s.office!=='council'||s.ballot!=='regional'||s.electionDate!=='2002-01-26'||s.countyCode!=='10007'||s.county!=='彰化县'||s.nature!=='regular'||s.mapRenderable!==false||
   s.units?.length!==586||Object.keys(p.units).length!==586||!same(s.provenance,p.sourcePins)||s.verification?.cec?.directVillageVotesCrosschecked!==false||s.verification?.cec?.directTownParentsCrosschecked!==true||s.verification?.taiwanvotes?.villageVotesCrosschecked!==true||
   s.historicalReferenceScope?.version!==p.geometry.version||s.historicalReferenceScope?.date!=='2011-01-01'||Object.keys(s.historicalReferenceScope.unitCodes||{}).length!==326||s.coverage?.includedOriginalUnits!==586||s.coverage?.remainingTowns?.length!==0)return fail(s.county,'changhua2002_identity');
  const ids=new Map(s.candidates.map(c=>[c.id,c.number])),seen=new Set,refs=new Set,m=s.historicalReferenceScope.unitCodes;
  const cands=ds.candidacies.filter(c=>c.contest_id.startsWith('2002-council:彰化县:regional:'));
  if(cands.length!==s.candidates.length||ids.size!==cands.length||cands.some(c=>!s.candidates.some(a=>a.id===c.candidacy_id&&a.contestId===c.contest_id&&a.candidacyRef===c.candidacy_id&&a.number===c.ballot_number&&a.nameOfficial===c.candidate_name_official&&a.party===c.party_name&&a.officialElected===c.elected_official)))return fail(s.county,'changhua2002_roster');
  const plains=readJson(p.geometry.plainsFile),township=readJson(p.geometry.townshipFile),geom=readJson(p.geometry.path),pi=new Map(plains.units.map(u=>[u.id,u])),ti=new Map(township.units.map(u=>[u.id,u])),gi=new Map(geom.map(x=>[x.id,x]));
  let checks=0;
  for(const u of s.units){
   const q=p.units[u.id],a=q&&pi.get(q[10]),b=q&&ti.get(q[11]),mid=m[u.id]??null,f=gi.get(mid);
   if(!q||seen.has(u.id)||u.unitType!=='village'||u.sourceCode!==null||u.originalReportingKey!==null||u.originalReportingCode!==null||u.directCECOriginalVillageVotesCrosschecked!==false||u.taiwanVotesVillageVotesCrosschecked!==true||u.originalCECRISTownCode!==u.townCode||u.boundaryStatus!=='missing'||u.sourceGrain!=='nccu_aggregate_village_record'||
    !same([u.nameOfficial,u.townCode,u.town,u.townOfficial,u.contestId,u.districtCode,mid,ks.map(k=>u.statistics[k]),u.votes,u.originalTownKey],q.slice(0,10))||
    !a||a.nameOfficial!==u.nameOfficial||a.townCode!==u.townCode||a.name!==u.name)return fail(u.id,'changhua2002_original_scope');
   seen.add(u.id);
   if(mid){if(refs.has(mid)||u.historicalHouseholdVillageCode!==mid||!b||b.nameOfficial!==u.nameOfficial||b.townCode!==u.townCode||plains.historicalReferenceScope.unitCodes[a.id]!==mid||township.historicalReferenceScope.unitCodes[b.id]!==mid||f?.nameOfficial!==u.nameOfficial||f?.townId!==u.townCode||!f?.d)return fail(u.id,'changhua2002_historical_reference');refs.add(mid)}
   else if(u.historicalHouseholdVillageCode!==undefined)return fail(u.id,'changhua2002_unsupported_reference');
   checks+=3;
  }
  if(seen.size!==586||refs.size!==326)return fail(s.county,'changhua2002_reference_count');
  const groups=new Set(s.units.map(u=>u.contestId+'|'+u.townCode));
  if(groups.size!==26||Object.keys(p.parents).length!==26)return fail(s.county,'changhua2002_town_count');
  const issues=[];
  for(const k of groups){
   const a=p.parents[k],rows=s.units.filter(u=>u.contestId+'|'+u.townCode===k),c=local.contests.find(x=>x.contest_id===rows[0].contestId);
   if(!a||!c||rows.some(u=>u.townOfficial!==a.town||!same(u.originalTownKey,a.code)))return fail(k,'changhua2002_town_scope');
   const official=Object.fromEntries(c.rows.filter(x=>x.town_official===a.town).map(x=>[String(x.ballot_number),x.votes]));
   if(!Object.keys(official).length||!Object.entries(a.votes).every(([no,v])=>official[no]===v)||!Object.entries(official).every(([no,v])=>a.votes[no]===v))return fail(k,'changhua2002_formal_town_parent');
   const stats=Object.fromEntries(ks.map((f,i)=>[f,a.statistics[i]])),r=compare(rows,ids,stats,a.votes);checks+=r.checks;issues.push(...r.issues.map(x=>({...x,scope:k})));
  }
  for(const cid of new Set(s.units.map(u=>u.contestId))){
   const con=ds.contests.find(x=>x.contest_id===cid),votes=Object.fromEntries(cands.filter(c=>c.contest_id===cid).map(c=>[c.ballot_number,c.votes]));
   if(!con||con.county_name!=='彰化县'||con.electorate!=='regional'||con.election_date!=='2002-01-26')return fail(cid,'changhua2002_district');
   const r=compare(s.units.filter(u=>u.contestId===cid),ids,con,votes);checks+=r.checks;issues.push(...r.issues.map(x=>({...x,scope:cid})));
  }
  return {checks,issues};
 }
 if(s?.coverageScope==='mayor1993_nccu_direct_checked_towns'){
  const proof=["10007","10011","10021","10001","10005","10012"].includes(s.countyCode)?read('reports/research-handoffs/20261223-1993-mayor-six-county/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='10222e7a04374d0339c951759ba004be4154b2f8e56a963a586d375a107e1b70')throw Error('1993 mayor exact proof digest mismatch');return JSON.parse(b)})[s.countyCode]:read('reports/research-handoffs/20261223-1993-mayor-sixteen-county/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='d81a4ed345aac57364a7f9d086caa2a4d12d79beed6e90a67f9f767e57adfe97')throw Error('1993 mayor exact proof digest mismatch');return JSON.parse(b)})[s.countyCode];
  const ds=read('assets/history-local-1993.json',p=>JSON.parse(fs.readFileSync(p))),keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const fail=(scope,field)=>({checks:0,issues:[{scope,field,state:'conflict'}]});
  if(!proof||s.year!==1993||s.electionDate!=='1993-11-27'||s.office!=='mayor'||s.ballot!=='regional'||s.nature!=='regular'||s.mapRenderable!==false||!same(s.coverage,proof.coverage)||Object.keys(proof.units).length!==s.units.length||!same(s.provenance.map(x=>[x.id,x.url,x.sha256]),proof.sourcePins))return fail(s.county,'mayor1993_scope');
  const con=ds.contests.find(x=>x.election_id==='1993-mayor'&&x.county_name===s.county),roster=ds.candidacies.filter(x=>x.contest_id===con?.contest_id);
  if(!con||roster.length!==s.candidates.length||!s.candidates.every(c=>{const x=roster.find(z=>z.candidacy_id===c.id);return x&&String(c.number)===String(x.ballot_number)&&c.nameOfficial===x.candidate_name_official&&c.party===x.party_name&&c.officialElected===x.elected_official;}))return fail(s.county,'mayor1993_roster');
  let checks=0;const m=s.historicalReferenceScope?.unitCodes||{},ids=new Map(s.candidates.map(c=>[c.id,String(c.number)])),norm=t=>t.trim().replace('台東市','臺東市').replace('台西鄉','臺西鄉').replace('霧台鄉','霧臺鄉'),sourceNames=new Set;
  let bracket=[];
  if(Object.keys(m).length)bracket=['1992-legislative-regional','1994-governor-regional'].map(y=>read('assets/village-elections/'+y+'/'+s.countyCode+'.json',p=>verifiedMayor1993BracketSource(fs.readFileSync(p),s.countyCode,y,proof.mapPins[y])));
  for(const u of s.units){const x=proof.units[u.id],st=keys.map(k=>u.statistics[k]),a=[u.townOfficial,u.nameOfficial,u.townCode,u.formalParentTown,st,u.votes,u.invalidVotesBasis,u.invalidVotesOriginal??null,m[u.id]??null,u.nccuOriginalFullName??null,u.taiwanVotesOriginalFullName??null,u.sourceNameAdjudication??null];
   if(!x||!same(a,x)||u.sourceCode!==null||u.unitType!=='village'||u.contestId!==con.contest_id||u.votes.reduce((n,v)=>n+v[1],0)!==st[2]||st[2]+st[3]!==st[1]||st[1]>st[0]||sourceNames.has(u.townOfficial+'|'+u.nameOfficial))return fail(u.id,'mayor1993_unit');
   sourceNames.add(u.townOfficial+'|'+u.nameOfficial);
   if(u.invalidVotesBasis!=='printed'&&(u.invalidVotesBasis!=='derived_from_printed_cast_minus_valid'||u.invalidVotesOriginal!=='--'||st[3]!==0||st[1]!==st[2]))return fail(u.id,'mayor1993_blank_invalid');
   if(m[u.id]){
    const own=s.units.filter(x=>x.townOfficial===u.townOfficial).map(x=>x.nameOfficial).sort();
    for(const b of bracket){const prior=b.units.filter(x=>x.unitType==='village'&&norm(x.townOfficial)===u.townOfficial),v=prior.filter(x=>x.nameOfficial.trim()===u.nameOfficial);if(!same(prior.map(x=>x.nameOfficial.trim()).sort(),own)||v.length!==1||b.historicalReferenceScope.unitCodes[v[0].id]!==m[u.id]||u.historicalHouseholdVillageCode!==m[u.id])return fail(u.id,'mayor1993_bracketed_reference');}
   }
   checks+=u.votes.length+4;
  }
  const issues=[];
  for(const [t,p] of Object.entries(proof.townProof)){const f=ds.townProfiles.find(r=>r.office==='mayor'&&r.county===s.county&&r.town===p.formalParentTown),v=Object.fromEntries(ds.rows.filter(r=>r.type==='mayor'&&r.county===s.county&&r.town===p.formalParentTown&&r.level==='town').map(r=>[String(r.number),r.votes]));const rows=s.units.filter(u=>u.townOfficial===t);
   if(rows.length!==p.units||!f||!same(keys.map(k=>f[k]),p.stats)||!same(v,p.votes))return fail(t,'mayor1993_parent_source');
   const z=compare(rows,ids,f,v);checks+=z.checks;issues.push(...z.issues.map(x=>({...x,scope:t})));
  }
  const missing=ds.townProfiles.filter(r=>r.office==='mayor'&&r.county===s.county&&!Object.values(proof.townProof).some(p=>p.formalParentTown===r.town)).map(r=>r.town).sort();
  if(!same(missing,[...s.coverage.remainingTowns].sort())||(!missing.length)!==(s.coverage.status==='complete'))return fail(s.county,'mayor1993_remaining_towns');
  if(!missing.length){const z=compare(s.units,ids,con,Object.fromEntries(roster.map(x=>[String(x.ballot_number),x.votes])));checks+=z.checks;issues.push(...z.issues.map(x=>({...x,scope:s.county})));}
  return {checks,issues};
 }
 if(s?.coverageScope==='matsu1993_mayor_official_combined_scope'){
  const fail=(scope,field)=>({checks:0,issues:[{scope,field,state:'conflict'}]});
  const raw=read('assets/historical-election-returns/1993-lienchiang-mayor.json',p=>JSON.parse(fs.readFileSync(p))),p=read('reports/research-handoffs/20261223-lienchiang1993-mayor-group-intake.json',p=>JSON.parse(fs.readFileSync(p))),ds=read('assets/history-local-1993.json',p=>JSON.parse(fs.readFileSync(p)));
  const cid=raw.contestId,con=ds.contests.find(x=>x.contest_id===cid),roster=ds.candidacies.filter(x=>x.contest_id===cid),a=s.candidates?.[0],k=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(s.year!==1993||s.office!=='mayor'||s.ballot!=='regional'||s.electionDate!==raw.electionDate||s.nature!=='regular'||s.countyCode!=='09007'||s.county!=='连江县'||s.mapRenderable!==false||s.units?.length!==7||s.candidates?.length!==1||roster.length!==1||a.id!==roster[0].candidacy_id||a.number!==roster[0].ballot_number||a.nameOfficial!==roster[0].candidate_name_official||a.party!==roster[0].party_name||a.officialElected!==true||p.sourcePR!==459||p.sources.returns.sha256!==raw.sources.returns.sha256||p.sources.precinctJurisdiction.sha256!==raw.sources.precinctJurisdiction.sha256)return fail(s.county,'matsu1993_identity');
  let checks=0;const claims=new Set;
  for(let i=0;i<7;i++){const u=s.units[i],r=raw.precincts[i],g=p.groups[i],id='matsu:1993:mayor:'+r.station;
   if(u.id!==id||u.contestId!==cid||u.unitType!=='combined'||u.sourceCode!==null||u.town!==r.town||u.nameOfficial!==r.villagesAsPrinted.join('、')||JSON.stringify(u.stationIds)!==JSON.stringify([r.station])||u.stationEvidence?.[0]?.sourceFile!==raw.sources.precinctJurisdiction.url||g.unitId!==id||JSON.stringify(u.historicalHouseholdMemberCodes)!==JSON.stringify(g.referenceCodes)||JSON.stringify(u.referenceMemberNames)!==JSON.stringify(g.referenceNames)||JSON.stringify(u.votes)!==JSON.stringify([[a.id,r.votes[0]]])||!k.every((key,j)=>u.statistics[key]===r[key]&&r[key]===p.controls.groups[i][j]))return fail(id,'matsu1993_printed_group');
   for(const c of u.historicalHouseholdMemberCodes){if(claims.has(c)||!c.startsWith(u.townCode))return fail(id,'matsu1993_scope');claims.add(c)} checks+=5;
  }
  if(claims.size!==22)return fail(s.county,'matsu1993_member_scope');
  const ids=new Map([[a.id,a.number]]),county=compare(s.units,ids,con,{'1':roster[0].votes});checks+=county.checks;if(county.issues.length)return {checks,issues:county.issues};
  for(const t of new Set(s.units.map(u=>u.town))){const x=ds.townProfiles.find(z=>z.office==='mayor'&&z.county===s.county&&z.town===t),v=ds.rows.find(z=>z.type==='mayor'&&z.county===s.county&&z.town===t&&z.level==='town');const z=compare(s.units.filter(u=>u.town===t),ids,x,{'1':v?.votes});checks+=z.checks;if(z.issues.length)return {checks,issues:z.issues};}
  return {checks,issues:[]};
 }
 if(s?.coverageScope==='lanyu1994_contemporary_printed_village_returns'){
  try{return require('./lanyu-1994-township-village-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s);}
  catch(e){return {checks:0,issues:[{scope:s.county,field:'lanyu1994_township_scope',state:'conflict',reason:e.message}]};}
 }
 if(s?.coverageScope==='lanyu1994_council_d14_contemporary_partial_villages'){
  try{return require('./lanyu-1994-council-village-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s);}
  catch(e){return {checks:0,issues:[{scope:s.county,field:'lanyu1994_council_d14_scope',state:'conflict',reason:e.message}]};}
 }
 if(s?.coverageScope==='matsu1998_nccu_official_station_scope'){
  try{return require('./lienchiang-1998-township-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,read('assets/history-local-1998.json',p=>JSON.parse(fs.readFileSync(p))));}
  catch(e){return {checks:0,issues:[{scope:s.county,field:'matsu1998_township_scope',state:'conflict',reason:e.message}]};}
 }
 if(s?.coverageScope==='matsu1992_contemporary_village_group_returns')return reconcileMatsu1992(s);
 if(s?.coverageScope==='matsu1991_contemporary_village_group_returns')return reconcileMatsu1991(s);
 const localContest=s.year===2026&&['council','township'].includes(s.office)||s.year===2022&&['township','council'].includes(s.office);
 const island2018=s.year===2018&&s.electionDate==='2018-11-24'&&s.ballot==='regional'&&['10016','09020','09007','10004','10002','10013','65000','63000','10015','68000','64000','67000','66000','10020','10005','10008','10018','10007','10009','10010','10014','10017'].includes(s.countyCode);
 const metro2014=s.year===2014&&s.electionDate==='2014-11-29'&&s.office==='mayor'&&s.ballot==='regional'&&['63000','65000','68000','66000','67000','64000'].includes(s.countyCode);
 const county2014=s.year===2014&&s.electionDate==='2014-11-29'&&s.office==='mayor'&&s.ballot==='regional'&&["10004", "10005", "10007", "10008", "10009", "10010", "10013", "10002", "10014", "10016", "10017", "10018", "10020", "09020", "09007"].includes(s.countyCode);
 const metro2010=s.year===2010&&s.electionDate==='2010-11-27'&&s.office==='mayor'&&s.ballot==='regional'&&["63000", "65000", "66000", "67000", "64000"].includes(s.countyCode);
 const county2009=s.year===2009&&s.electionDate==='2009-12-05'&&s.office==='mayor'&&s.ballot==='regional'&&["10002", "10003", "10004", "10005", "10007", "10008", "10009", "10010", "10013", "10014", "10015", "10016", "09007", "09020", "10017", "10018", "10020"].includes(s.countyCode);
 const localMayor=s.office==='mayor'&&(s.year===2026||island2018||metro2014||metro2010||county2009||county2014||s.countyCode==='10020'&&s.year===2022||s.countyCode==='10015'&&s.year===2014);
 const candidates=new Map(s.candidates.map(c=>[c.id,String(c.number)]));
 const groups=new Map(),issues=[],versions=[],seen=new Set();let checks=0;
 const record=(scope,rows,profile,votes)=>{
  const result=compare(rows,candidates,profile,votes);checks+=result.checks;
  issues.push(...result.issues.map(i=>({scope,...i})));
 };
 for(const u of s.units){
  const key=localContest?u.contestId:localMayor?(island2018&&u.townOfficial==='烏坵鄉'?'乌丘乡':u.town):u.id.split(':').slice(0,4).join(':');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(u);
  if(u.sourceGrain==='explicit_station_village_mapping'||u.stationMappingPRs){
   if(!u.stationIds?.length||!u.stationIds.every((id,i)=>u.sourceRows?.[i]>0||u.stationEvidence?.some(e=>e.id===id&&(e.mappingSheetRow>0||keelungScopeEvidence(s,u,e,id)||
    (s.year===2026&&s.office==='council'&&s.ballot==='regional'&&
     ({'63000':784,'66000':792,'68000':787})[s.countyCode]===e.sourcePR&&
     typeof e.sourceFile==='string'&&e.sourceFile.length>0&&
     Array.isArray(e.pages)&&e.pages.length&&e.pages.every(p=>Number.isInteger(p)&&p>0))||
    (s.year===2026&&s.countyCode==='65000'&&[675,676,677,678].includes(e.sourcePR)&&
     Array.isArray(e.pages)&&e.pages.length&&e.pages.every(p=>Number.isInteger(p)&&p>0))||
    (s.year===2026&&s.office==='mayor'&&s.ballot==='regional'&&
     ({'63000':784,'66000':792,'67000':797})[s.countyCode]===e.sourcePR&&
     Array.isArray(e.pages)&&e.pages.length&&e.pages.every(p=>Number.isInteger(p)&&p>0)&&
     /^notice\.pdf$|^amend[12]\.pdf$/.test(e.sourceFile)&&e.statisticsRow===id&&typeof e.neighborhoodsOfficial==='string')))))
    issues.push({scope:u.id,field:'station_mapping_evidence',state:'unknown'});
   for(const id of u.stationIds||[]){
    if(seen.has(id))issues.push({scope:u.id,field:'duplicate_station',id,state:'conflict'});
    seen.add(id);
   }
  }
 }



 if(s.coverageScope==='matsu2002_official_station_scope_corrected'){
  try{
   const result=require('./lienchiang-2002-village-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,read('assets/history-local-2002.json',p=>JSON.parse(fs.readFileSync(p))));
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu2002_scope',state:'conflict',reason:e.message}]};}
 }
 if(s.coverageScope==='matsu2004_2012_verified_whole_group_reference'){
  try{const result=require('./lienchiang-2004-2012-combined-map-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,reconcile);return {checks:checks+result.checks,scopeChecks:result.scopeChecks,issues:[...issues,...result.issues]};}
  catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu_later_whole_group',state:'conflict',reason:e.message}]};}
 }
 if(s.coverageScope==='matsu2008_2014_verified_whole_group_reference'){
  try{const result=require('./lienchiang-2008-2014-combined-map-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,reconcile);return {checks:checks+result.checks,scopeChecks:result.scopeChecks,issues:[...issues,...result.issues]};}
  catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu_extra_whole_group',state:'conflict',reason:e.message}]};}
 }
 if(s.year===2012&&s.electionDate==='2012-01-14'&&['president','legislative'].includes(s.office)){
  const proof=miaoliChanghua2012ReferenceScopeProof(s,taoyuan2012ReferenceScopeProof(s,read('reports/research-handoffs/20261222-2012-national/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.office+'-'+s.ballot+'-'+s.countyCode],read),read);
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2012_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-'+s.office+'-2012.json',p=>JSON.parse(fs.readFileSync(p)));
  const names=new Map(s.candidates.map(a=>[a.id,a])),nr=new Map(s.candidates.map(a=>[a.party,a.number]));
  for(const u of s.units){
   const p=proof[u.id];
   if(!p||p[0]!==u.nameOfficial||p[1]!==((s.namasia2012Reference?.unitCodes?.[u.id]&&u.townCode==='64000380')?'64000000':u.townCode)||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.districtCode||p[5]!==u.referenceReportingKey||p[6]!== (m[u.id]??null)||u.sourceCode!==null||u.votes.some(([id])=>!names.has(id)))issues.push({scope:u.id,field:'2012_scope',state:'conflict'});
  }
  const q=s.office==='president'?null:read('assets/history-legislative-turnout-2012.json',p=>JSON.parse(fs.readFileSync(p))).ballots[s.ballot];
  const ps=arr=>Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,arr?.[i]]));
  const own=ds.rows.filter(a=>a.electorate===s.ballot&&a.county===c);
  const nums=(a)=>s.ballot==='party'?nr.get(a.party):String(a.number);
  const tally=arr=>{const z={};for(const a of arr){const n=nums(a);if(n===undefined)issues.push({scope:c,field:'2012_candidate_party_number',state:'conflict'});else z[n]=(z[n]||0)+a.votes}return z};
  const towns=[...new Set(s.units.map(u=>u.town))];
  if(s.office==='president'){
   const co=ds.contests.find(a=>a.county_name===c);
   record(c,s.units,co,tally(own.filter(a=>a.level==='county')));
   for(const town of towns){const p=ds.townProfiles.find(a=>a.county===c&&a.town===town);record(town,s.units.filter(u=>u.town===town),p,tally(own.filter(a=>a.level==='town'&&a.town===town)));}
  }else{
   record(c,s.units,ps(q.county[c]),s.ballot==='regional'?null:tally(own.filter(a=>a.level==='county')));
   if(s.ballot==='regional'){
    for(const d of [...new Set(s.units.map(u=>u.districtCode))]){
     const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&Number(a.district.match(/第(\d+)选区/)?.[1])===Number(d));
     record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]),tally(f));
    }
    for(const town of towns){
     const rows=s.units.filter(u=>u.town===town);record(town,rows,ps(q.town[c]?.[town]),null);
     for(const d of [...new Set(rows.map(u=>u.districtCode))]){
      const rs=rows.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='town'&&a.town===town&&Number(a.district.match(/第(\d+)选区/)?.[1])===Number(d));
      const expected=tally(f),actual={};for(const u of rs)for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
      for(const n of new Set([...Object.keys(expected),...Object.keys(actual)])){if(expected[n]===actual[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:expected[n],actual:actual[n],state:'conflict'});}
     }
    }
   }else for(const town of towns)record(town,s.units.filter(u=>u.town===town),ps(q.town[c]?.[town]),tally(own.filter(a=>a.level==='town'&&a.town===town)));
  }
  return {checks,issues};
 }
 if(s.year===2004&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&s.electionDate==='2004-12-11'&&s.countyCode==='10013'){
  const proof=read('reports/research-handoffs/20261222-pingtung-2004-indigenous/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.ballot];
  if(!proof||s.coverageScope!=='pingtung2004_indigenous_checked_printed_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||JSON.stringify(s.historicalReferenceScope?.unitCodes)!==JSON.stringify(proof.maps)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'pt2004_indigenous_scope',state:'conflict'}]};
  const ds=read('assets/history-legislative-2004.json',p=>JSON.parse(fs.readFileSync(p))),q=read('assets/history-legislative-turnout-2004.json',p=>JSON.parse(fs.readFileSync(p))).ballots[s.ballot],roster=ds.candidacies.filter(a=>a.contest_id===ds.contests.find(a=>a.electorate===s.ballot)?.contest_id);
  if(s.candidates.length!==9||s.candidates.some(a=>!roster.some(b=>a.id===b.candidacy_id&&a.number===String(b.ballot_number)&&a.name===b.candidate_name&&a.party===b.party_name&&a.officialElected===b.elected_official)))issues.push({scope:s.county,field:'pt2004_indigenous_identity',state:'conflict'});
  for(const u of s.units){const p=proof.units[u.id],v=Object.fromEntries(u.votes.map(([id,n])=>[candidates.get(id),n]));if(!p||p[0]!==u.nameOfficial||p[1]!==u.town||p[2]!==u.townCode||p[3]!==u.unitType||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[4][i])||p[5].some((n,i)=>v[i+1]!==n)||JSON.stringify(p[6])!==JSON.stringify(u.sourceRows)||p[7]!==u.regionalOriginalUnit||p[8]!==(u.historicalHouseholdVillageCode??null)||u.sourceCode!==null)issues.push({scope:u.id,field:'pt2004_indigenous_scope',state:'conflict'});}
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const profile=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,q.town[s.county]?.[town]?.[i]]));
   const v=Object.fromEntries(ds.rows.filter(a=>a.electorate===s.ballot&&a.county===s.county&&a.level==='town'&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),profile,v);
  }
  return {checks,issues};
 }
 if(s.year===2004&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&s.electionDate==='2004-12-11'&&s.countyCode==='10010'){
  const proof=read('reports/research-handoffs/20261222-chiayi-2004-indigenous/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.ballot];
  if(!proof||s.coverageScope!=='chiayi2004_indigenous_checked_printed_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||JSON.stringify(s.historicalReferenceScope?.unitCodes)!==JSON.stringify(proof.maps)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'cy2004_indigenous_scope',state:'conflict'}]};
  const ds=read('assets/history-legislative-2004.json',p=>JSON.parse(fs.readFileSync(p))),q=read('assets/history-legislative-turnout-2004.json',p=>JSON.parse(fs.readFileSync(p))).ballots[s.ballot],roster=ds.candidacies.filter(a=>a.contest_id===ds.contests.find(a=>a.electorate===s.ballot)?.contest_id);
  if(s.candidates.length!==9||s.candidates.some(a=>!roster.some(b=>a.id===b.candidacy_id&&a.number===String(b.ballot_number)&&a.name===b.candidate_name&&a.party===b.party_name&&a.officialElected===b.elected_official)))issues.push({scope:s.county,field:'cy2004_indigenous_identity',state:'conflict'});
  for(const u of s.units){const p=proof.units[u.id],v=Object.fromEntries(u.votes.map(([id,n])=>[candidates.get(id),n]));if(!p||p[0]!==u.nameOfficial||p[1]!==u.town||p[2]!==u.townCode||p[3]!==u.unitType||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[4][i])||p[5].some((n,i)=>v[i+1]!==n)||JSON.stringify(p[6])!==JSON.stringify(u.sourceRows)||p[7]!==u.regionalOriginalUnit||p[8]!==(u.historicalHouseholdVillageCode??null)||u.sourceCode!==null)issues.push({scope:u.id,field:'cy2004_indigenous_scope',state:'conflict'});}
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const profile=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,q.town[s.county]?.[town]?.[i]]));
   const v=Object.fromEntries(ds.rows.filter(a=>a.electorate===s.ballot&&a.county===s.county&&a.level==='town'&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),profile,v);
  }
  return {checks,issues};
 }
 if(s.coverageScope==='matsu1997_2001_mayor_station_scope_corrected'){
  try{const result=require('./lienchiang-1997-2001-mayor-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,reconcile);return {checks:checks+result.checks,issues:[...issues,...result.issues]};}
  catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu_mayor_scope',state:'conflict',reason:e.message}]};}
 }
 if([1997,2001].includes(s.year)&&s.office==='mayor'&&s.ballot==='regional'&&s.electionDate===({1997:'1997-11-29',2001:'2001-12-01'})[s.year]){
  const proof=read('reports/research-handoffs/20261222-1997-2001-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[String(s.year)]?.[s.countyCode];
  const c=s.county,ds=read('assets/history-local-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.coverageScope!=='early_mayor_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length||s.mapRenderable!==false||JSON.stringify(s.historicalReferenceScope?.unitCodes)!==JSON.stringify(proof.map))return {checks,issues:[...issues,{scope:c,field:'early_mayor_scope',state:'conflict'}]};
  const con=ds.contests.find(a=>a.election_id===s.year+'-mayor'&&a.county_name===c);
  const roster=ds.candidacies.filter(a=>a.contest_id===con?.contest_id),cv=Object.fromEntries(roster.map(a=>[String(a.ballot_number),a.votes]));
  if(!con||s.candidates.length!==roster.length||s.candidates.some(a=>!roster.some(b=>a.id===b.candidacy_id&&a.number===String(b.ballot_number)&&a.name===b.candidate_name&&a.party===b.party_name&&a.officialElected===b.elected_official)))issues.push({scope:c,field:'early_mayor_identity',state:'conflict'});
  for(const u of s.units){const p=proof.units[u.id],z=Object.fromEntries(u.votes.map(([id,n])=>[candidates.get(id),n]));if(!p||p[0]!==u.nameOfficial||p[1]!==u.town||p[2]!==u.townCode||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!==u.invalidVotesBasis||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(z)!==JSON.stringify(p[7])||u.sourceCode!==null||u.boundaryStatus!=='missing'||(proof.map[u.id]??null)!==(u.historicalHouseholdVillageCode??null))issues.push({scope:u.id,field:'early_mayor_scope',state:'conflict'});}
  if(s.coverage.status==='complete')record(c,s.units,con,cv);
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const p=ds.townProfiles.find(a=>a.office==='mayor'&&a.county===c&&a.town===town);
   const v=Object.fromEntries(ds.rows.filter(a=>a.type==='mayor'&&a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),p,v);
  }
  return {checks,issues};
 }
 if(s.coverageScope==='matsu1996_official_station_scope_corrected'){
  try{const result=require('./lienchiang-1996-village-map-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,reconcile);return {checks:checks+result.checks,issues:[...issues,...result.issues]};}
  catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu1996_scope',state:'conflict',reason:e.message}]};}
 }
 if(s.year===1996&&s.office==='national-assembly'&&s.ballot==='regional'&&s.electionDate==='1996-03-23'){
  const proof=read('reports/research-handoffs/20261222-1996-national-assembly/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='assembly1996_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'assembly1996_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assembly1996-runtime-snapshot',()=>{
   const A=require('../history-assembly-1996.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),b='sources/history-expansion/national-assembly-',load=p=>read(p,p=>JSON.parse(fs.readFileSync(p)));
   return A.workspaceSnapshot({regional:load(b+'1996-regional-raw-reconciled.json'),minority:load(b+'1996-minority-raw-reconciled.json'),lists:load(b+'1996-list-roster-staging.json'),yilan:load(b+'yilan-1991-1996-official.json'),evidence:load(b+'1996-list-election-evidence.json'),incumbentEvidence:A.incumbentEvidencePaths.map(load)},norm);
  });
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.invalidVotesBasis!==p[9]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[10])||JSON.stringify(u.sourceTownAlias??null)!==JSON.stringify(p[11])||u.sourceCode!==null||(m[u.id]&&(m[u.id]!==u.historicalHouseholdVillageCode||u.sourceTownAlias)))issues.push({scope:u.id,field:'assembly1996_scope',state:'conflict'});}
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const us=s.units.filter(u=>u.contestId===id),con=ds.contests.find(x=>x.contest_id===id),cs=ds.candidacies.filter(x=>x.contest_id===id),v=Object.fromEntries(cs.map(x=>[String(x.ballot_number),x.votes]));
   if(!con||con.county_name!==s.county||cs.some(x=>!s.candidates.some(c=>c.id===x.candidacy_id&&c.contestId===id&&c.nameOfficial===x.candidate_name_official&&c.officialElected===x.elected_official)))issues.push({scope:id,field:'assembly1996_candidate_scope',state:'conflict'});
   record(id,us,con,v);
   for(const t of new Set(us.map(u=>u.town))){const p=ds.townProfiles.find(x=>x.contest_id===id&&x.town===t),w=Object.fromEntries(ds.rows.filter(x=>x.contest_id===id&&x.level==='town'&&x.town===t).map(x=>[String(x.number),x.votes]));record(id+':'+t,us.filter(u=>u.town===t),p,w);}
  }
  return {checks,issues};
 }
 if(s.year===2005&&s.office==='national-assembly'&&s.ballot==='party'&&s.electionDate==='2005-05-14'){
  const proof=read('reports/research-handoffs/20261222-2005-national-assembly/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'assembly2005_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-national-assembly-2005.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.townOfficial||p[3]!==u.unitType||p[4]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'assembly2005_scope',state:'conflict'});}
  if(s.candidates.length!==12||s.candidates.some(c=>!c.listBallot||c.officialElected!==null||c.gender!==null||c.incumbent!==null||c.id!=='2005-national-assembly:list:'+c.number||ds.lists.find(x=>String(x.number)===c.number)?.name!==c.nameOfficial))issues.push({scope:s.county,field:'assembly2005_list_identity',state:'conflict'});
  const county=s.units[0].countyOfficial,con=ds.counties.find(a=>a.county===county),v=p=>Object.fromEntries((p?.votes||[]).map(a=>[String(a.number),a.votes]));
  record(county,s.units,con,v(con));
  for(const town of [...new Set(s.units.map(u=>u.townOfficial))]){
   const p=ds.towns.find(a=>a.county===county&&a.town===town);
   record(town,s.units.filter(u=>u.townOfficial===town),p,v(p));
  }
  return {checks,issues};
 }
 if([1996,2000].includes(s.year)&&s.office==='president'&&s.ballot==='regional'&&s.electionDate===({1996:'1996-03-23',2000:'2000-03-18'})[s.year]){
  const proof=read('reports/research-handoffs/20261222-1996-2000-president/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year+'-'+s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'early_president_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-president-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!==u.archiveReportingKey||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'early_president_scope',state:'conflict'});}
  const con=ds.contests.find(a=>a.county_name===c),cv=Object.fromEntries(ds.candidacies.filter(a=>a.contest_id===con.contest_id).map(a=>[String(a.ballot_number),a.votes]));
  const partial=s.year===1996&&s.countyCode==='10011';
  if(partial&&(s.coverageScope!=='tn1996_one_original_unit_conflict'||s.coverage?.excludedOriginalUnits!==1))return {checks,issues:[...issues,{scope:c,field:'held_original_conflict',state:'conflict'}]};
  const held=partial?read('reports/research-handoffs/20261222-1996-2000-president/held-original-conflict.json',p=>JSON.parse(fs.readFileSync(p))).unit:null;
  if(held&&(held.id!=='10:011:00:010:0011'||held.statistics.invalid_votes!==-9||held.statistics.valid_votes!==98||held.statistics.ballots_cast!==89||s.units.some(u=>u.id===held.id)))return {checks,issues:[...issues,{scope:c,field:'held_original_conflict',state:'conflict'}]};
  const sub=(p,v)=>{const q={...p},w={...v};for(const k of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])q[k]-=held.statistics[k];for(const [id,n] of held.votes){const no=ds.candidacies.find(a=>a.candidacy_id===id)?.ballot_number;w[no]-=n;}return [q,w];};
  record(c,s.units,...(partial?sub(con,cv):[con,cv]));
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const p=ds.townProfiles.find(a=>a.county===c&&a.town===town);
   const v=Object.fromEntries(ds.rows.filter(a=>a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),...(partial&&town===held.town?sub(p,v):[p,v]));
  }
  return {checks,issues};
 }
 if(s.year===2005&&s.office==='mayor'&&s.ballot==='regional'&&s.electionDate==='2005-12-03'){
  const proof=read('reports/research-handoffs/20261222-2005-county-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2005_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-local-2005.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!==u.archiveReportingKey||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'2005_scope',state:'conflict'});}
  const con=ds.contests.find(a=>a.election_id==='2005-mayor'&&a.county_name===c);
  const cv=Object.fromEntries(ds.candidacies.filter(a=>a.contest_id===con.contest_id).map(a=>[String(a.ballot_number),a.votes]));
  record(c,s.units,con,cv);
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const p=ds.townProfiles.find(a=>a.office==='mayor'&&a.county===c&&a.town===town);
   const v=Object.fromEntries(ds.rows.filter(a=>a.type==='mayor'&&a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));
   record(town,s.units.filter(u=>u.town===town),p,v);
  }
  return {checks,issues};
 }
 if(s.year===2006&&s.office==='mayor'&&s.ballot==='regional'&&s.countyCode==='64000'&&s.electionDate==='2006-12-09'){
  const proof=read('reports/research-handoffs/20261223-2006-kaohsiung-mayor/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='7aca93c551d78c31a1729816ddc4ff7f9f8b140ba1e2d348621d2374e8c1d20b')throw Error('Kaohsiung initial printed scope proof digest mismatch');return JSON.parse(b)});
  const ds=read('assets/history-local-2006.json',p=>JSON.parse(fs.readFileSync(p))), council=read('assets/village-elections/2006-council-regional/64000.json',p=>JSON.parse(fs.readFileSync(p)));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), m=s.historicalReferenceScope?.unitCodes||{}, keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const err=(scope,field)=>issues.push({scope,field,state:'conflict'});
  if(s.coverageScope!=='kaohsiung2006_initial_printed_village_return'||s.tallyBasis!=='initial_opening_2006_12_09'||s.judicialRecountLowerLevelAvailable!==false||!same(s.coverage,proof.coverage)||s.units.length!==457||proof.held.length!==2||Object.keys(proof.stationRows).length!==839||Object.keys(m).length!==200)return {checks,issues:[{scope:s.county,field:'kaohsiung2006_initial_scope',state:'conflict'}]};
  const used=new Set(), add=(row,town,name,ids,votes,st)=>{
   const gotV=Array(5).fill(0),gotS=Array(4).fill(0);
   for(const id of ids){const x=proof.stationRows[id];if(used.has(id)||!x||x.town!==town||x.name!==name){err(row,'kaohsiung2006_station_identity');continue;}used.add(id);for(let i=0;i<5;i++)gotV[i]+=x.votes[i];for(let i=0;i<4;i++)gotS[i]+=x.stats[i];if(x.votes.reduce((a,b)=>a+b,0)!==x.stats[2]||x.stats[2]+x.stats[3]!==x.stats[1])err(row,'kaohsiung2006_station_arithmetic');}
   if(!same(gotV,votes)||!same(gotS,st))err(row,'kaohsiung2006_station_sum');else checks+=9;
  };
  for(const u of s.units){const p=proof.units[u.id], st=keys.map(k=>u.statistics[k]);
   if(!p||!same(p,[u.nameOfficial,u.townCode,u.town,u.archiveReportingKey,u.contestId,m[u.id]??null,st,u.votes,u.printedStationIds])||u.unitType!=='village'||u.sourceCode!==null||u.tally_basis!=='initial_opening'){err(u.id,'kaohsiung2006_original_unit');continue;}
   add(u.id,u.townOfficial,u.nameOfficial,u.printedStationIds,u.votes.map(x=>x[1]),st);
   if(m[u.id]){const c=council.units.filter(x=>x.nameOfficial.trim()===u.nameOfficial&&x.townOfficial.trim()===u.townOfficial&&x.townCode===u.townCode&&x.originalReportingCode===u.archiveReportingKey[2]);if(c.length!==1||council.historicalReferenceScope.unitCodes[c[0].id]!==m[u.id]||u.historicalHouseholdVillageCode!==m[u.id])err(u.id,'kaohsiung2006_same_day_reference');}
  }
  const held=proof.held.map(r=>{add(r.name,r.town,r.name,r.stationIds,r.votes,r.stats);return {town:'左营区',votes:r.votes.map((v,i)=>[s.candidates[i].id,v]),statistics:Object.fromEntries(keys.map((k,i)=>[k,r.stats[i]]))};});
  if(used.size!==839)err(s.county,'kaohsiung2006_station_coverage');
  for(const [t,p] of Object.entries(proof.parents)){const st=ds.townProfiles.find(x=>x.office==='mayor'&&x.county===s.county&&x.town===t),v=Object.fromEntries(ds.rows.filter(x=>x.type==='mayor'&&x.level==='town'&&x.county===s.county&&x.town===t).map(x=>[String(x.number),x.votes]));const rows=[...s.units,...held].filter(x=>x.town===t);if(!same(keys.map(k=>st[k]),p.statistics)||!same(s.candidates.map(c=>v[c.number]),p.votes))err(t,'kaohsiung2006_parent_source');record(t,rows,st,v);}
  const p=ds.contests.find(x=>x.contest_id==='2006-mayor:高雄市:regional:高雄市'),v=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===p.contest_id).map(x=>[String(x.ballot_number),x.votes]));record(s.county,[...s.units,...held],p,v);
  return {checks,issues};
 }
 if([1994,1998,2002,2006].includes(s.year)&&s.office==='mayor'&&s.ballot==='regional'&&s.electionDate===({1994:'1994-12-03',1998:'1998-12-05',2002:'2002-12-07',2006:'2006-12-09'})[s.year]){
  let proof=read('reports/research-handoffs/20261222-'+(s.year<=1998?'1994-1998':'2002-2006')+'-city-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year]?.[s.countyCode];
  if(s.year===2006&&s.countyCode==='63000'&&proof){
   const supplemental=read('reports/research-handoffs/20261223-2006-taipei-wanhua/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!=='35d137d553284706cb68deeae27fc1bce48019d6e66f6809b551ae378160d010')throw Error('Wanhua source proof digest mismatch');return JSON.parse(b)});
   const source=supplemental.rows, original=proof.units, baseIds=Object.values(original)[0][7].map(x=>x[0]), extra={};
   if(Object.keys(original).length!==413||JSON.stringify(proof.coverage)!==JSON.stringify({status:'partial',includedOriginalUnits:413,remainingTowns:['万华区']})||source.length!==36)return {checks,issues:[{scope:s.county,field:'wanhua_original_scope',state:'conflict'}]};
   for(const [i,r] of source.entries()){
    const code=String(322+i).padStart(4,'0'),id='2006:city-mayor:01:010:'+code;
    if(r.code!==code||r.id!==id||Object.hasOwn(original,id)||Object.hasOwn(extra,id)||r.votes.length!==6||r.statistics.length!==4)return {checks,issues:[{scope:id,field:'wanhua_original_scope',state:'conflict'}]};
    extra[id]=[r.nameOfficial,'63000070','万华区',['01','010',code],'2006-mayor:台北市:regional:台北市',null,r.statistics,baseIds.map((c,j)=>[c,r.votes[j]])];
   }
   const prior=s.units.filter(u=>u.townOfficial!=='萬華區'),hash=require('node:crypto').createHash('sha256').update(JSON.stringify(prior)).digest('hex');
   if(hash!==supplemental.original413SHA256)return {checks,issues:[{scope:s.county,field:'wanhua_preserved_previous_rows',state:'conflict'}]};
   for(const r of source){const u=s.units.find(u=>u.id===r.id);if(!u||s.taipeiPre2010ReferenceSupplement?.unitCodes?.[r.id]!==r.mapId||((u.sourceNameAdjudication?.nccuVariant??u.nameOfficial)!==r.nccuName))issues.push({scope:r.id,field:'wanhua_original_roster_reference',state:'conflict'});}
   proof={coverage:{status:'complete',includedOriginalUnits:449,remainingTowns:[]},units:{...original,...extra}};
  }
  if(!proof||s.coverageScope!=='early_city_mayor_official_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'early_city_mayor_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-local-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){
   const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||JSON.stringify(p[3])!==JSON.stringify(u.archiveReportingKey)||p[4]!==u.contestId||p[5]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(u.votes)!==JSON.stringify(p[7])||u.sourceCode!==null||u.unitType!=='village'||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'early_city_mayor_scope',state:'conflict'});
  }
  for(const t of new Set(s.units.map(u=>u.town))){const p=ds.townProfiles.find(x=>x.office==='mayor'&&x.county===c&&x.town===t),v=Object.fromEntries(ds.rows.filter(x=>x.type==='mayor'&&x.level==='town'&&x.county===c&&x.town===t).map(x=>[String(x.number),x.votes]));record(t,s.units.filter(u=>u.town===t),p,v);}
  if(s.year<=1998){const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'early_city_name_variants',state:'conflict'});
   if(s.year===1994&&s.countyCode==='64000'){const e=read('reports/research-handoffs/20261222-1994-1998-city-mayor/wrong-election-exclusion.json',p=>JSON.parse(fs.readFileSync(p)));const v=s.candidates.map(c=>ds.candidacies.find(x=>x.candidacy_id===c.id)?.votes);if(JSON.stringify(v)!==JSON.stringify(e['correct-signed-city-roster'].votesByNumber)||s.verification?.nccu?.villageMirrorWrongElection!==true||s.verification?.nccu?.cityPartySummaryOnly!==true)issues.push({scope:s.county,field:'wrong_election_exclusion',state:'conflict'});}
  }
  if(s.coverage.status==='complete'){const p=ds.contests.find(x=>x.election_id===s.year+'-mayor'&&x.county_name===c),v=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===p.contest_id).map(x=>[String(x.ballot_number),x.votes]));record(c,s.units,p,v);}
  return {checks,issues};
 }
 if([1994,1998,2002,2006].includes(s.year)&&s.office==='council'&&s.ballot==='regional'&&['63000','64000'].includes(s.countyCode)){
  const proof=read('reports/research-handoffs/20261222-metro-council-1994-2006/scope-parent-proof.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year+'-'+s.countyCode];
  if(!proof||s.electionDate!==proof.date||s.coverageScope!=='metro_council_1994_2006_reconciled'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'metro_council_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const u of s.units){const p=proof.units[u.id],actual=[u.nameOfficial,u.townOfficial,u.townCode,u.contestId,u.districtCode,u.sourceAdjudication,u.statistics,u.votes,u.nccuOriginalVillageNameVariant??null,u.sameDayMayorVillageRecord??null,m[u.id]??null];if(!p||!same(p,actual)||u.originalReportingKey!==u.id||u.originalReportingCode!==u.id.split(':')[4]||!same(u.originalTownKey,u.id.split(':').slice(0,4))||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'metro_council_scope',state:'conflict'});}
  for(const [tk,p] of Object.entries(proof.parents)){
   const rows=s.units.filter(u=>u.originalTownKey?.join(':')===tk);if(!rows.length||rows.some(u=>u.townOfficial!==p.originalName||(u.townParentAdjudication??null)!==(p.adjudication??null)))issues.push({scope:tk,field:'metro_council_town',state:'conflict'});
   if(p.adjudication){const raw=read('reports/research-handoffs/20261222-metro-council-1994-2006/town-parent-adjudications.json',p=>JSON.parse(fs.readFileSync(p))).find(x=>x.year===s.year&&x.key.join(':')===tk),entry=s.townParentAdjudications?.find(x=>x.key.join(':')===tk);if(!raw||!same(raw,entry)||!same(raw.nccuPrintedTownVotes,p.votes)||!fields.every(k=>p.statistics[k]===raw.nccuPrintedTownStats[['registered_voters','ballots_cast','valid_votes','invalid_votes'].indexOf(k)]))issues.push({scope:tk,field:'metro_council_parent_adjudication',state:'conflict'});}

   record(tk,rows,p.statistics,p.votes);
  }
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),rows=s.units.filter(u=>u.contestId===id),roster=ds.candidacies.filter(x=>x.contest_id===id),rv=Object.fromEntries(roster.map(x=>[String(x.ballot_number),x.votes]));
   if(!c||c.county_name!==s.county||c.electorate!=='regional'||c.election_date!==s.electionDate||rows.some(u=>!c.scope_names.includes(u.town)))issues.push({scope:id,field:'metro_council_contest',state:'conflict'});
   else if(proof.fullDistricts.includes(rows[0].id.split(':').slice(0,3).join(':')))record(id,rows,c,rv);
   else for(const k of fields){const n=rows.reduce((a,u)=>a+u.statistics[k],0);if(n>c[k])issues.push({scope:id,field:k,state:'conflict'});}
  }
  return {checks,issues};
 }
 if(s.year===1998&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)&&s.electionDate==='1998-01-24'){
  const report='reports/research-handoffs/20261222-1998-county-council/',proof=read(report+'scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.ballot]?.[s.countyCode];
  if(!proof||s.coverageScope!=='council1998_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'council1998_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-1998.json',p=>JSON.parse(fs.readFileSync(p))),local=read('assets/history-council-town-1998.json',p=>JSON.parse(fs.readFileSync(p))).contests,parents=read(report+'town-parents.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
  let corrected1998Matsu=false;
  if(s.countyCode==='09007'&&s.ballot==='regional'){
   const V=require('../history-village-core.js'),p='reports/research-handoffs/20261225-lienchiang1998-council-original-scope.json';
   const hash=read(p+'#sha256',()=>require('node:crypto').createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',p))).digest('hex'));
   const registry=read('assets/village-geography.json',p=>JSON.parse(fs.readFileSync(p))),plan=V.shardGeometrySelection(registry,s);
   if(hash==='aa5e6f947368eeb5efeea2aa047d1286ff6e23d80795855d88f8ccf4f4be0fd3'&&hash===s.historicalReferenceScope?.scopeEvidenceSHA256&&plan.status==='historical_reference'&&plan.date==='2011-01-01'&&plan.exactElectionDayBoundary===false&&plan.wholeGroupOnlyReference===true){
    const f=read(plan.files[0],p=>JSON.parse(fs.readFileSync(p))),a=V.shardReferenceMatches(s,f),b=V.shardCombinedReferences(s,f);
    corrected1998Matsu=a.size===1&&b.size===7&&new Set([...a.values(),...b.values()].flatMap(x=>x.memberIds||[x.id])).size===22;
   }
   if(!corrected1998Matsu)issues.push({scope:s.county,field:'council1998_station_scope_correction',state:'conflict'});
  }
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==(corrected1998Matsu?u.originalScopeLabel:u.nameOfficial)||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(corrected1998Matsu?null:(m[u.id]??null))||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.invalidVotesBasis!==p[9]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[10])||(u.taiwanVotesOriginalVillageNameVariant??null)!==p[11]||JSON.stringify(u.originalTownKey)!==JSON.stringify(p[12])||(u.statisticsCoverage??null)!==p[13]||JSON.stringify(u.missingStatisticsFields??null)!==JSON.stringify(p[14])||(u.originalMissingStatisticsAsPrinted??null)!==p[15]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'council1998_scope',state:'conflict'});}
  const normalized=x=>String(x).replaceAll('臺','台').replaceAll('臺','台');
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),q=local.find(x=>x.contest_id===id);
   if(!c||!q||c.county_name!==s.county||c.electorate!==s.ballot||c.election_date!==s.electionDate){issues.push({scope:id,field:'council1998_contest',state:'conflict'});continue;}
   for(const tc of new Set(s.units.filter(u=>u.contestId===id).map(u=>u.townCode))){
    const rows=s.units.filter(u=>u.contestId===id&&u.townCode===tc),a=parents[s.ballot+'|'+id+'|'+tc];
    if(!a||rows.some(u=>JSON.stringify(u.originalTownKey)!==JSON.stringify(a.code))){issues.push({scope:tc,field:'council1998_parent',state:'conflict'});continue;}
    const p=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a.stats[i]])),v=Object.fromEntries(q.rows.filter(x=>normalized(x.town)===normalized(a.town)).map(x=>[String(x.ballot_number),x.votes]));
    const expected=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),a.votes[String(Number(x.ballot_number))]??0]));
    if(!Object.keys(v).length||Object.entries(v).some(([n,x])=>expected[n]!==x)||Object.entries(expected).some(([n,x])=>!(n in v)&&x!==0))issues.push({scope:tc,field:'council1998_formal_town_parent',state:'conflict'});
    for(const k of fields){const known=rows.map(u=>u.statistics[k]).filter(Number.isSafeInteger);if(known.reduce((a,b)=>a+b,0)>p[k])issues.push({scope:tc,field:k,state:'conflict',reason:'known statistical values exceed official parent'});}
    record(tc,rows,p,expected);
   }
  }
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'council1998_candidate_variants',state:'conflict'});
  return {checks,issues};
 }
 if(s.year===2002&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)&&s.electionDate==='2002-01-26'){
  const report='reports/research-handoffs/20261222-2002-county-council/',proof=read(report+'scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.ballot]?.[s.countyCode];
  if(!proof||s.coverageScope!=='council2002_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'council2002_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-2002.json',p=>JSON.parse(fs.readFileSync(p))),local=read('assets/history-council-town-2002.json',p=>JSON.parse(fs.readFileSync(p))).contests,parents=read('reports/research-handoffs/20261222-2002-county-council-preflight/town-parents.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.invalidVotesBasis!==p[9]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[10])||(u.taiwanVotesOriginalVillageNameVariant??null)!==p[11]||JSON.stringify(u.originalTownKey)!==JSON.stringify(p[12])||(u.statisticsCoverage??null)!==p[13]||JSON.stringify(u.missingStatisticsFields??null)!==JSON.stringify(p[14])||(u.originalMissingStatisticsAsPrinted??null)!==p[15]||(u.originalReportingKey??null)!==p[16]||(u.originalReportingCode??null)!==p[17]||u.directCECOriginalVillageVotesCrosschecked!==p[18]||u.originalCECRISTownCode!==u.townCode||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'council2002_scope',state:'conflict'});}
  const normalized=x=>String(x).replaceAll('臺','台').replaceAll('臺','台');
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),q=local.find(x=>x.contest_id===id);
   if(!c||!q||c.county_name!==s.county||c.electorate!==s.ballot||c.election_date!==s.electionDate){issues.push({scope:id,field:'council2002_contest',state:'conflict'});continue;}
   for(const tc of new Set(s.units.filter(u=>u.contestId===id).map(u=>u.townCode))){
    const rows=s.units.filter(u=>u.contestId===id&&u.townCode===tc),a=parents[s.ballot+'|'+id+'|'+tc];
    if(!a||rows.some(u=>JSON.stringify(u.originalTownKey)!==JSON.stringify(a.code))){issues.push({scope:tc,field:'council2002_parent',state:'conflict'});continue;}
    const p=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a.stats[i]])),v=Object.fromEntries(q.rows.filter(x=>normalized(x.town)===normalized(a.town)).map(x=>[String(x.ballot_number),x.votes]));
    const expected=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),a.votes[String(Number(x.ballot_number))]??0]));
    if(!Object.keys(v).length||Object.entries(v).some(([n,x])=>expected[n]!==x)||Object.entries(expected).some(([n,x])=>!(n in v)&&x!==0))issues.push({scope:tc,field:'council2002_formal_town_parent',state:'conflict'});
    if(s.ballot==='regional'&&rows.some(u=>!u.originalReportingKey||u.originalReportingKey.split(':').slice(0,4).join('|')!==a.code.slice(0,4).join('|')||u.originalReportingCode!==u.originalReportingKey.split(':')[4]||!u.directCECOriginalVillageVotesCrosschecked))issues.push({scope:tc,field:'council2002_original_village_key',state:'conflict'});
    if(s.ballot!=='regional'&&rows.some(u=>u.originalReportingKey!==null||u.originalReportingCode!==null||u.directCECOriginalVillageVotesCrosschecked))issues.push({scope:tc,field:'council2002_nonregional_village_key',state:'conflict'});
    for(const k of fields){const known=rows.map(u=>u.statistics[k]).filter(Number.isSafeInteger);if(known.reduce((a,b)=>a+b,0)>p[k])issues.push({scope:tc,field:k,state:'conflict',reason:'known statistical values exceed official parent'});}
    record(tc,rows,p,expected);
   }
  }
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'council2002_candidate_variants',state:'conflict'});
  return {checks,issues};
 }
 if(s.year===2005&&s.office==='council'&&['plains','mountain'].includes(s.ballot)&&s.electionDate==='2005-12-03'){
  const report='reports/research-handoffs/20261222-2005-county-council-indigenous/',proof=read(report+'scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.ballot]?.[s.countyCode];
  if(!proof||s.coverageScope!=='council2005_indigenous_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'council2005_indigenous_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-2005.json',p=>JSON.parse(fs.readFileSync(p))),local=read('assets/history-council-town-2005.json',p=>JSON.parse(fs.readFileSync(p))).contests,parents=read(report+'town-parents.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.invalidVotesBasis!==p[9]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[10])||(u.taiwanVotesOriginalVillageNameVariant??null)!==p[11]||JSON.stringify(u.originalTownKey)!==JSON.stringify(p[12])||(u.statisticsCoverage??null)!==p[13]||JSON.stringify(u.missingStatisticsFields??null)!==JSON.stringify(p[14])||(u.originalMissingStatisticsAsPrinted??null)!==p[15]||u.originalCECRISTownCode!==p[16]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'council2005_indigenous_scope',state:'conflict'});}
  const normalized=x=>String(x).replaceAll('臺','台').replaceAll('臺','台');
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),q=local.find(x=>x.contest_id===id);
   if(!c||!q||c.county_name!==s.county||c.electorate!==s.ballot||c.election_date!==s.electionDate){issues.push({scope:id,field:'council2005_indigenous_contest',state:'conflict'});continue;}
   for(const tc of new Set(s.units.filter(u=>u.contestId===id).map(u=>u.townCode))){
    const rows=s.units.filter(u=>u.contestId===id&&u.townCode===tc),a=parents[s.ballot+'|'+id+'|'+tc];
    if(!a||rows.some(u=>JSON.stringify(u.originalTownKey)!==JSON.stringify(a.code))){issues.push({scope:tc,field:'council2005_indigenous_parent',state:'conflict'});continue;}
    const p=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a.stats[i]])),v=Object.fromEntries(q.rows.filter(x=>normalized(x.town)===normalized(a.town)).map(x=>[String(x.ballot_number),x.votes]));
    const expected=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),a.votes[String(Number(x.ballot_number))]??0]));
    if(!Object.keys(v).length||Object.entries(v).some(([n,x])=>expected[n]!==x)||Object.entries(expected).some(([n,x])=>!(n in v)&&x!==0))issues.push({scope:tc,field:'council2005_indigenous_formal_town_parent',state:'conflict'});
    for(const k of fields){const known=rows.map(u=>u.statistics[k]).filter(Number.isSafeInteger);if(known.reduce((a,b)=>a+b,0)>p[k])issues.push({scope:tc,field:k,state:'conflict',reason:'known statistical values exceed official parent'});}
    record(tc,rows,p,expected);
   }
  }
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'council2005_indigenous_candidate_variants',state:'conflict'});
  return {checks,issues};
 }
 if(s.year===2005&&s.office==='council'&&s.ballot==='regional'&&s.electionDate==='2005-12-03'){
  const report='reports/research-handoffs/20261222-2005-county-council/',proof=read(report+'scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='council2005_official_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'council2005_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-2005.json',p=>JSON.parse(fs.readFileSync(p))),local=read('assets/history-council-town-2005.json',p=>JSON.parse(fs.readFileSync(p))).contests,parents=read(report+'town-parents.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.originalReportingCode!==p[9]||u.originalReportingKey!==p[10]||u.originalCECRISTownCode!==p[11]||u.nccuStatsCrosschecked!==p[12]||u.nccuVotesCrosschecked!==p[13]||u.taiwanVotesCrosschecked!==p[14]||(u.officialParentBasis??null)!==p[15]||(u.formalTownNameVariant??null)!==p[16]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'council2005_scope',state:'conflict'});}
  const normalized=x=>String(x).replaceAll('臺','台').replaceAll('臺','台');
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),q=local.find(x=>x.contest_id===id);
   if(!c||!q||c.county_name!==s.county||c.electorate!==s.ballot||c.election_date!==s.electionDate){issues.push({scope:id,field:'council2005_contest',state:'conflict'});continue;}
   for(const tc of new Set(s.units.filter(u=>u.contestId===id).map(u=>u.townCode))){
    const rows=s.units.filter(u=>u.contestId===id&&u.townCode===tc),a=parents[id+'|'+tc];
    if(!a||rows.some(u=>u.originalReportingKey.split(':').slice(0,4).join('|')!==a.code.slice(0,4).join('|'))){issues.push({scope:tc,field:'council2005_parent',state:'conflict'});continue;}
    const p=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a.stats[i]])),v=Object.fromEntries(q.rows.filter(x=>normalized(x.town)===normalized(rows[0].formalTownNameVariant||a.town)).map(x=>[String(x.ballot_number),x.votes]));
    if(rows.some(u=>u.formalTownNameVariant)&&!(s.county==='金门县'&&a.town==='乌坵乡'&&rows.every(u=>u.formalTownNameVariant==='乌丘乡')))issues.push({scope:tc,field:'council2005_formal_town_variant',state:'conflict'});
    if(a.basis==='official_A_single_town'){const raw=a.originalD,scope=c.scope_names||[];if(scope.length!==1||scope[0]!==a.town||!rows.every(u=>u.officialParentBasis==='official_A_single_town')||fields.some(k=>c[k]!==p[k])||!raw||JSON.stringify(raw.fixedVotes)===JSON.stringify(a.votes)&&JSON.stringify(raw.directVotes)===JSON.stringify(a.votes)&&JSON.stringify(raw.fixedProfile)===JSON.stringify(a.stats)&&JSON.stringify(raw.directProfile)===JSON.stringify(a.stats))issues.push({scope:tc,field:'council2005_single_town_A_basis',state:'conflict'});}else if(a.basis!=='official_D'||rows.some(u=>u.officialParentBasis))issues.push({scope:tc,field:'council2005_D_basis',state:'conflict'});
    const expected=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),a.votes[String(Number(x.ballot_number))]??0]));
    if(!Object.keys(v).length||Object.entries(v).some(([n,x])=>expected[n]!==x)||Object.entries(expected).some(([n,x])=>!(n in v)&&x!==0))issues.push({scope:tc,field:'council2005_formal_town_parent',state:'conflict'});
    for(const k of fields){const known=rows.map(u=>u.statistics[k]).filter(Number.isSafeInteger);if(known.reduce((a,b)=>a+b,0)>p[k])issues.push({scope:tc,field:k,state:'conflict',reason:'known statistical values exceed official parent'});}
    record(tc,rows,p,expected);
   }
  }
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'council2005_candidate_variants',state:'conflict'});
  return {checks,issues};
 }
 if(s.year===1992&&s.office==='legislative'&&s.ballot==='regional'&&s.electionDate==='1992-12-19'){
  const proof=read('reports/research-handoffs/20261222-1992-legislative-regional/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='legislative1992_tv_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'legislative1992_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-legislative-1992.json',p=>JSON.parse(fs.readFileSync(p))),local=read('assets/history-legislative-1992-local.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional.districts;
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==u.districtCode||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.invalidVotesBasis!==p[9]||JSON.stringify(u.officialVillageProfilePages)!==JSON.stringify(p[10])||(u.statisticsCoverage??null)!==p[11]||JSON.stringify(u.missingStatisticsFields??null)!==JSON.stringify(p[12])||(u.originalMissingStatisticsAsPrinted??null)!==p[13]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'legislative1992_scope',state:'conflict'});}
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const c=ds.contests.find(x=>x.contest_id===id),q=local.find(x=>x.county===s.county&&x.district===c?.district_name);
   if(!c||!q||c.county_name!==s.county){issues.push({scope:id,field:'legislative1992_contest',state:'conflict'});continue;}
   for(const town of new Set(s.units.filter(u=>u.contestId===id).map(u=>u.town))){
    const a=q.towns.find(x=>x[0]===town),rows=s.units.filter(u=>u.contestId===id&&u.town===town);if(!a){issues.push({scope:town,field:'legislative1992_parent',state:'conflict'});continue;}
    const p=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a[2][i]])),v=Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),a[1][Number(x.ballot_number)-1]]));
    record(town,rows,p,v);
   }
  }
  return {checks,issues};
 }
 if(s.year===1994&&s.office==='provincial-council'&&s.ballot==='regional'&&s.electionDate==='1994-12-03'){
  const proof=read('reports/research-handoffs/20261222-1994-provincial-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='provincial1994_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'provincial1994_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-provincial-council-1994.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(u.votes)!==JSON.stringify(p[7])||u.invalidVotesBasis!==p[8]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[9])||p[10]!==u.formalParentTown||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'provincial1994_scope',state:'conflict'});}
  const id=s.units[0]?.contestId, c=ds.contests.find(x=>x.contest_id===id);
  if(!c||s.units.some(u=>u.contestId!==id||u.originalTownKey.slice(0,2).join('|')!==c.source_code))issues.push({scope:s.county,field:'provincial1994_contest',state:'conflict'});
  for(const town of new Set(s.units.map(u=>u.formalParentTown))){
   const rows=s.units.filter(u=>u.formalParentTown===town),p=ds.townProfiles.find(a=>a.contest_id===id&&a.town===town),v=Object.fromEntries(ds.rows.filter(a=>a.level==='town'&&a.contest_id===id&&a.town===town).map(a=>[String(a.number),a.votes]));record(town,rows,p,v);
  }
  record(s.county,s.units,c,Object.fromEntries(ds.candidacies.filter(x=>x.contest_id===id).map(x=>[String(x.ballot_number),x.votes])));
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'provincial1994_name_variants',state:'conflict'});
  return {checks,issues};
 }
 if(s.year===1994&&s.office==='governor'&&s.ballot==='regional'&&s.electionDate==='1994-12-03'){
  const proof=read('reports/research-handoffs/20261222-1994-governor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='governor1994_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'governor1994_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-governor-1994.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.formalParentTown||p[4]!==u.unitType||p[5]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(u.votes)!==JSON.stringify(p[7])||u.invalidVotesBasis!==p[8]||JSON.stringify(u.derivedVoteZeros)!==JSON.stringify(p[9])||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'governor1994_scope',state:'conflict'});}
  for(const town of new Set(s.units.map(u=>u.formalParentTown))){
   const rows=s.units.filter(u=>u.formalParentTown===town),p=ds.townProfiles.find(a=>a.county===c&&a.town===town),v=Object.fromEntries(ds.rows.filter(a=>a.level==='town'&&a.county===c&&a.town===town).map(a=>[String(a.number),a.votes]));record(town,rows,p,v);
  }
  const p=ds.countyProfiles.find(a=>a.county===c),v=Object.fromEntries(ds.rows.filter(a=>a.level==='county'&&a.county===c).map(a=>[String(a.number),a.votes]));record(c,s.units,p,v);
  return {checks,issues};
 }
 if(s.year===1998&&s.office==='township'&&s.ballot==='regional'&&s.electionDate==='1998-01-24'){
  const proof=read('reports/research-handoffs/20261222-1998-township/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.coverageScope!=='township1998_nccu_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'township1998_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},ds=read('assets/history-local-1998.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.townOfficial||p[4]!==u.contestId||p[5]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(u.votes)!==JSON.stringify(p[7])||u.invalidVotesBasis!==p[8]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'township1998_scope',state:'conflict'});}
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const rows=s.units.filter(u=>u.contestId===id),p=ds.contests.find(x=>x.contest_id===id&&x.election_id==='1998-township'),cs=ds.candidacies.filter(x=>x.contest_id===id),v=Object.fromEntries(cs.map(x=>[String(x.ballot_number),x.votes]));
   if(!p||p.county_name!==s.county||cs.some(x=>!s.candidates.some(c=>c.id===x.candidacy_id&&c.contestId===id&&c.nameOfficial===x.candidate_name_official&&c.officialElected===x.elected_official)))issues.push({scope:id,field:'township1998_candidate_scope',state:'conflict'});
   record(rows[0].town,rows,p,v);
  }
  const variants=Object.fromEntries(s.candidates.filter(c=>c.originalSourceNameVariant).map(c=>[c.id,c.originalSourceNameVariant]));if(JSON.stringify(variants)!==JSON.stringify(proof.variants))issues.push({scope:s.county,field:'township1998_candidate_variants',state:'conflict'});
  return {checks,issues};
 }
 if([2002,2005].includes(s.year)&&s.office==='township'&&s.ballot==='regional'&&s.electionDate===({2002:'2002-01-26',2005:'2005-12-03'})[s.year]){
  const proof=read('reports/research-handoffs/20261222-2002-2005-township/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year]?.[s.countyCode];
  if(!proof||s.coverageScope!=='early_township_official_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'early_township_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-local-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){
   const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.contestId||p[5]!== (m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[6][i])||JSON.stringify(u.votes)!==JSON.stringify(p[7])||(u.invalidVotesBasis??null)!==p[8]||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'early_township_scope',state:'conflict'});
  }
  for(const id of new Set(s.units.map(u=>u.contestId))){
   const rows=s.units.filter(u=>u.contestId===id),p=ds.contests.find(a=>a.contest_id===id&&a.election_id===s.year+'-township'),v=Object.fromEntries(ds.candidacies.filter(a=>a.contest_id===id).map(a=>[String(a.ballot_number),a.votes]));record(rows[0].town,rows,p,v);
  }
  return {checks,issues};
 }
 if(s.coverageScope==='matsu1995_1998_official_station_scope_corrected'){
  try{
   const result=require('./lienchiang-1995-1998-village-map-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,reconcile);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu1995_1998_scope',state:'conflict',reason:e.message}]};}
 }
 if(s.coverageScope==='matsu2001_official_station_scope_corrected'){
  try{
   const result=require('./lienchiang-2001-village-audit.cjs').audit(k=>read(k,p=>JSON.parse(fs.readFileSync(p))),s,read('assets/history-legislative-2001.json',p=>JSON.parse(fs.readFileSync(p))),read('assets/history-legislative-turnout-2001.json',p=>JSON.parse(fs.readFileSync(p))));
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }catch(e){return {checks,issues:[...issues,{scope:s.county,field:'matsu2001_scope',state:'conflict',reason:e.message}]};}
 }
 if([1995,1998,2001].includes(s.year)&&s.office==='legislative'&&s.ballot==='regional'&&s.electionDate===({1995:'1995-12-02',1998:'1998-12-05',2001:'2001-12-01'})[s.year]){
  const proof=read('reports/research-handoffs/20261222-'+(s.year===1995?'1995':'1998-2001')+'-legislative-regional/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.year]?.[s.countyCode];
  if(!proof||s.coverageScope!=='early_legislative_official_checked_towns'||JSON.stringify(s.coverage)!==JSON.stringify(proof.coverage)||s.units.length!==Object.keys(proof.units).length)return {checks,issues:[...issues,{scope:s.county,field:'early_legislative_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-legislative-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){
   const p=proof.units[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.districtCode||p[5]!==u.contestId||p[6]!==(m[u.id]??null)||!['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>u.statistics[k]===p[7][i])||JSON.stringify(u.votes)!==JSON.stringify(p[8])||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'early_legislative_scope',state:'conflict'});
  }
  const q=read('assets/history-legislative-turnout-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional;
  const ps=arr=>Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,arr?.[i]]));
  const own=ds.rows.filter(a=>a.electorate==='regional'&&a.county===c);
  const district=a=>Number(a.district.match(/第(\d+)选/)?.[1]||1);
  const tally=arr=>Object.fromEntries(arr.map(a=>[String(a.number),a.votes]));
  const partial=s.coverage.status==='partial';
  const districts=[...new Set(s.units.map(u=>u.districtCode))];
  if(!partial){
   record(c,s.units,ps(q.county[c]),null);
   for(const d of districts){
    const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&district(a)===Number(d));
    record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]||(districts.length===1?q.county[c]:null)),tally(f));
   }
  }
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const rows=s.units.filter(u=>u.town===town),codes=[...new Set(rows.map(u=>u.districtCode))];
   record(town,rows,ps(q.town[c]?.[town]),codes.length===1?tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(codes[0]))):null);
   if(codes.length>1)for(const d of codes){
    const actual={};for(const u of rows.filter(u=>u.districtCode===d))for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
    const exp=tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(d)));
    for(const n of new Set([...Object.keys(actual),...Object.keys(exp)])){if(actual[n]===exp[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:exp[n],actual:actual[n],state:'conflict'});}
   }
  }
  return {checks,issues};
 }
 if(s.year===2004&&s.office==='legislative'&&s.ballot==='regional'&&s.electionDate==='2004-12-11'){
  const proof=read('reports/research-handoffs/20261222-2004-legislative-regional/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2004_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-legislative-2004.json',p=>JSON.parse(fs.readFileSync(p)));
  for(const u of s.units){
   const p=proof[u.id];if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.districtCode||p[5]!==u.contestId||p[6]!==(m[u.id]??null)||u.sourceCode!==null||(m[u.id]&&m[u.id]!==u.historicalHouseholdVillageCode))issues.push({scope:u.id,field:'2004_scope',state:'conflict'});
  }
  const q=read('assets/history-legislative-turnout-2004.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional;
  const ps=arr=>Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,arr?.[i]]));
  const own=ds.rows.filter(a=>a.electorate==='regional'&&a.county===c);
  const district=a=>Number(a.district.match(/第(\d+)选/)?.[1]||1);
  const tally=arr=>Object.fromEntries(arr.map(a=>[String(a.number),a.votes]));
  const partial=s.countyCode==='10002'&&s.coverageScope==='yl2004_regional_five_towns_verified_partial'&&s.coverage?.excludedOriginalUnits===144;
  const districts=[...new Set(s.units.map(u=>u.districtCode))];
  if(!partial){
   record(c,s.units,ps(q.county[c]),null);
   for(const d of districts){
    const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&district(a)===Number(d));
    record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]||(districts.length===1?q.county[c]:null)),tally(f));
   }
  }
  for(const town of [...new Set(s.units.map(u=>u.town))]){
   const rows=s.units.filter(u=>u.town===town),codes=[...new Set(rows.map(u=>u.districtCode))];
   record(town,rows,ps(q.town[c]?.[town]),codes.length===1?tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(codes[0]))):null);
   if(codes.length>1)for(const d of codes){
    const actual={};for(const u of rows.filter(u=>u.districtCode===d))for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
    const exp=tally(own.filter(a=>a.level==='town'&&a.town===town&&district(a)===Number(d)));
    for(const n of new Set([...Object.keys(actual),...Object.keys(exp)])){if(actual[n]===exp[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:exp[n],actual:actual[n],state:'conflict'});}
   }
  }
  return {checks,issues};
 }
 if(s.year===2008&&s.electionDate===(s.office==='president'?'2008-03-22':'2008-01-12')&&['president','legislative'].includes(s.office)){
  if(s.chiayi2008HistoricalReferenceSupplement){
   const a=s.chiayi2008HistoricalReferenceSupplement,cp=read('reports/research-handoffs/20261226-2008-chiayi-pre2010-vector-reference/proof.json',p=>{const b=fs.readFileSync(p);if(require('node:crypto').createHash('sha256').update(b).digest('hex')!==a.proofSHA256)throw Error('Chiayi 2008 historical vector proof checksum mismatch');return JSON.parse(b)}),q=cp.shards[s.office+'-'+s.ballot],rows=new Map(s.units.map(u=>[u.id,u])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
   if(s.countyCode!=='10020'||s.county!=='嘉义市'||s.nature!=='regular'||s.mapRenderable!==false||s.boundaryVersion!==null||a.version!=='chiayi-pre201002-2008-stable-roster'||a.date!=='2006-03-11'||a.proofSHA256!=='5f2af707f3e753a621ac7ddd1a94f46589b37dcdabaf1f7329943e63921c9fe9'||cp.exactElectionDayBoundary!==false||q?.electionDate!==s.electionDate||q?.originalUnits!==s.units.length||q?.rows.length!==106||Object.keys(a.unitCodes||{}).length!==106||rows.size!==s.units.length||!eq(s.provenance.slice(0,3),q.sources)||!q.rows.every(v=>{const u=rows.get(v.id);return u&&u.unitType==='village'&&u.sourceCode===null&&u.boundaryStatus==='missing'&&u.originalReportingKey===v.id&&u.townCode===v.townCode&&u.townOfficial===v.townOfficial&&u.nameOfficial===v.nameOfficial&&a.unitCodes[v.id]===v.mapId&&eq(u.votes,v.votes)&&eq(u.statistics,v.statistics)})||q.held.length!==(s.office==='president'?2:4)||!q.held.every(v=>{const u=rows.get(v.id);return u&&u.townCode===v.townCode&&u.nameOfficial===v.nameOfficial&&!Object.hasOwn(a.unitCodes,v.id)&&eq(u.votes,v.votes)&&eq(u.statistics,v.statistics)}))issues.push({scope:s.county,field:'chiayi_2008_historical_reference_scope',state:'conflict'});
  }
  const proof=kaohsiung2008OfficeSplitReferenceScopeProof(s,metro2008ReferenceScopeProof(beforeKaohsiung2008OfficeSplit(s,read),hsinchu2008ReferenceScopeProof(s,miaoliChanghua2008ReferenceScopeProof(s,taoyuan2008ReferenceScopeProof(s,read('reports/research-handoffs/20261222-2008-national/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.office+'-'+s.ballot+'-'+s.countyCode],read),read),read),read),read);
  if(!proof||s.units.length!==Object.keys(proof).length)return {checks,issues:[...issues,{scope:s.county,field:'2008_scope',state:'conflict'}]};
  const m=s.historicalReferenceScope?.unitCodes||{},c=s.county,ds=read('assets/history-'+s.office+'-2008.json',p=>JSON.parse(fs.readFileSync(p)));
  const names=new Map(s.candidates.map(a=>[a.id,a])),nr=new Map(s.candidates.map(a=>[a.party,a.number]));
  for(const u of s.units){
   const p=proof[u.id];
   if(!p||p[0]!==u.nameOfficial||p[1]!==u.townCode||p[2]!==u.town||p[3]!==u.unitType||p[4]!==u.districtCode||p[5]!==u.originalReportingKey||p[6]!== (m[u.id]??null)||u.sourceCode!==null||u.votes.some(([id])=>!names.has(id)))issues.push({scope:u.id,field:'2008_scope',state:'conflict'});
  }
  const q=s.office==='president'?null:read('assets/history-legislative-turnout-2008.json',p=>JSON.parse(fs.readFileSync(p))).ballots[s.ballot];
  const ps=arr=>Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,arr?.[i]]));
  const own=ds.rows.filter(a=>a.electorate===s.ballot&&a.county===c);
  const nums=(a)=>s.ballot==='party'?nr.get(a.party):String(a.number);
  const tally=arr=>{const z={};for(const a of arr){const n=nums(a);if(n===undefined)issues.push({scope:c,field:'2008_candidate_party_number',state:'conflict'});else z[n]=(z[n]||0)+a.votes}return z};
  const towns=[...new Set(s.units.map(u=>u.town))];
  if(s.office==='president'){
   const co=ds.contests.find(a=>a.county_name===c);
   record(c,s.units,co,tally(own.filter(a=>a.level==='county')));
   for(const town of towns){const p=ds.townProfiles.find(a=>a.county===c&&a.town===town);record(town,s.units.filter(u=>u.town===town),p,tally(own.filter(a=>a.level==='town'&&a.town===town)));}
  }else{
   record(c,s.units,ps(q.county[c]),s.ballot==='regional'?null:tally(own.filter(a=>a.level==='county')));
   if(s.ballot==='regional'){
    for(const d of [...new Set(s.units.map(u=>u.districtCode))]){
     const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&Number(a.district.match(/第(\d+)选区/)?.[1])===Number(d));
     record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]),tally(f));
    }
    for(const town of towns){
     const rows=s.units.filter(u=>u.town===town);record(town,rows,ps(q.town[c]?.[town]),null);
     for(const d of [...new Set(rows.map(u=>u.districtCode))]){
      const rs=rows.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='town'&&a.town===town&&Number(a.district.match(/第(\d+)选区/)?.[1])===Number(d));
      const expected=tally(f),actual={};for(const u of rs)for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
      for(const n of new Set([...Object.keys(expected),...Object.keys(actual)])){if(expected[n]===actual[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:expected[n],actual:actual[n],state:'conflict'});}
     }
    }
   }else for(const town of towns)record(town,s.units.filter(u=>u.town===town),ps(q.town[c]?.[town]),tally(own.filter(a=>a.level==='town'&&a.town===town)));
  }
  return {checks,issues};
 }
 if(s.year===2009&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)){
  const proof=read('reports/research-handoffs/20261222-2009-county-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode+'-'+s.ballot];
  const data=read('assets/history-local-2009.json',p=>JSON.parse(fs.readFileSync(p))),towns=read('assets/history-council-town-2009.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'county2009_council_scope',state:'conflict'}]};
  const contests=data.contests.filter(c=>c.election_id==='2009-council'&&c.county_name===s.county&&c.electorate===s.ballot),batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'county2009_council_parent',state:'conflict'}]};
  for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.contestId!==r[5]||u.districtCode!==r[6]||u.originalReportingKey!==r[7]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[8]||(u.referenceMayorReportingKey??null)!==r[9]||u.archiveReportingKey!==r[10]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'county2009_council_scope',state:'conflict'});continue;}batches.get(u.contestId).push(u);}
  for(const contest of contests){const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'county2009_council_candidates',state:'conflict'});record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
   const t=towns.contests.find(x=>x.contest_id===contest.contest_id);if(t){const seen=new Set(),actual=new Map();for(const u of group){for(const [id,n] of u.votes){const k=u.townOfficial+'|'+id;actual.set(k,(actual.get(k)||0)+n);}}for(const r of t.rows){const k=r.town_official+'|'+r.candidacy_id;seen.add(k);if(actual.get(k)===r.votes)checks++;else issues.push({scope:k,field:'county2009_council_town',actual:actual.get(k),expected:r.votes,state:'conflict'});}if(seen.size!==actual.size||[...actual.keys()].some(k=>!seen.has(k)))issues.push({scope:contest.contest_id,field:'county2009_council_town_scope',state:'conflict'});}
  }
  return {checks,issues};
 }
 if(s.year===2010&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)){
  const proof=metro2010AliasScopeProof(s,read('reports/research-handoffs/20261222-2010-metro-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode+'-'+s.ballot],read);
  const data=read('assets/history-local-2010.json',p=>JSON.parse(fs.readFileSync(p))),towns=read('assets/history-council-town-2010.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2010_council_scope',state:'conflict'}]};
  const contests=data.contests.filter(c=>c.election_id==='2010-council'&&c.county_name===s.county&&c.electorate===s.ballot),batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2010_council_parent',state:'conflict'}]};
  for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.contestId!==r[5]||u.districtCode!==r[6]||u.originalReportingKey!==r[7]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[8]||(u.referenceMayorReportingKey??null)!==r[9]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'metro2010_council_scope',state:'conflict'});continue;}batches.get(u.contestId).push(u);}
  for(const contest of contests){const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'metro2010_council_candidates',state:'conflict'});record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
   const t=towns.contests.find(x=>x.contest_id===contest.contest_id);if(t){const seen=new Set(),actual=new Map();for(const u of group){for(const [id,n] of u.votes){const k=u.townOfficial+'|'+id;actual.set(k,(actual.get(k)||0)+n);}}for(const r of t.rows){const k=r.town_official+'|'+r.candidacy_id;seen.add(k);if(actual.get(k)===r.votes)checks++;else issues.push({scope:k,field:'metro2010_council_town',actual:actual.get(k),expected:r.votes,state:'conflict'});}if(seen.size!==actual.size||[...actual.keys()].some(k=>!seen.has(k)))issues.push({scope:contest.contest_id,field:'metro2010_council_town_scope',state:'conflict'});}
  }
  return {checks,issues};
 }
 if(s.year===2014&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)){
  const proof=read(['63000','65000','68000','66000','67000','64000'].includes(s.countyCode)?'reports/research-handoffs/20261222-2014-metro-council/scope-index.json.gz':'reports/research-handoffs/20261222-2014-county-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode+'-'+s.ballot];
  const data=read('assets/history-local-2014.json',p=>JSON.parse(fs.readFileSync(p))),towns=read('assets/history-council-town-2014.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2014_council_scope',state:'conflict'}]};
  const contests=data.contests.filter(c=>c.election_id==='2014-council'&&c.county_name===s.county&&c.electorate===s.ballot),batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2014_council_parent',state:'conflict'}]};
  for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.contestId!==r[5]||u.districtCode!==r[6]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'metro2014_council_scope',state:'conflict'});continue;}batches.get(u.contestId).push(u);}
  for(const contest of contests){const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'metro2014_council_candidates',state:'conflict'});record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
   const t=towns.contests.find(x=>x.contest_id===contest.contest_id);if(t){const seen=new Set(),actual=new Map();for(const u of group){for(const [id,n] of u.votes){const k=u.townOfficial+'|'+id;actual.set(k,(actual.get(k)||0)+n);}}for(const r of t.rows){const k=r.town_official+'|'+r.candidacy_id;seen.add(k);if(actual.get(k)===r.votes)checks++;else issues.push({scope:k,field:'metro2014_council_town',actual:actual.get(k),expected:r.votes,state:'conflict'});}if(seen.size!==actual.size||[...actual.keys()].some(k=>!seen.has(k)))issues.push({scope:contest.contest_id,field:'metro2014_council_town_scope',state:'conflict'});}
  }
  return {checks,issues};
 }
 if(s.year===2009&&s.office==='township'&&s.ballot==='regional'){
  const proof=read('reports/research-handoffs/20261222-2009-township/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
  const data=read('assets/history-local-2009.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'ordinary_township_scope',state:'conflict'}]};
  const contests=data.contests.filter(c=>c.election_id==='2009-township'&&c.county_name===s.county&&c.electorate==='regional'),batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'ordinary_township_parent',state:'conflict'}]};
  for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.contestId!==r[5]||u.originalReportingKey!==r[7]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[8]||(u.referenceMayorReportingKey??null)!==r[9]||u.archiveReportingKey!==r[10]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'ordinary_township_scope',state:'conflict'});continue;}batches.get(u.contestId).push(u);}
  for(const contest of contests){const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'ordinary_township_candidates',state:'conflict'});record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));}
  return {checks,issues};
 }
 if(s.year===2014&&s.office==='township'&&s.ballot==='regional'){
  const proof=read('reports/research-handoffs/20261222-2014-ordinary-township/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode];
  const data=read('assets/history-local-2014.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'ordinary_township_scope',state:'conflict'}]};
  const contests=data.contests.filter(c=>c.election_id==='2014-township'&&c.county_name===s.county&&c.electorate==='regional'),batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'ordinary_township_parent',state:'conflict'}]};
  for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.contestId!==r[5]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'ordinary_township_scope',state:'conflict'});continue;}batches.get(u.contestId).push(u);}
  for(const contest of contests){const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'ordinary_township_candidates',state:'conflict'});record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));}
  return {checks,issues};
 }
 if([2014,2022,2026].includes(s.year)&&s.office==='township'&&s.ballot==='mountain'){
  const proof=read('reports/research-handoffs/20261222-mountain-chief-three-years/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.year+'-'+s.countyCode];
  const data=read('assets/history-'+(s.year===2014?'local-2014':s.year)+'.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'mountain_chief_scope',state:'conflict'}]};
  const expected=new Set(Object.values(proof).map(r=>r[2])),contests=data.contests.filter(c=>expected.has(c.contest_id)&&c.election_id===s.year+'-township'&&c.county_name===s.county);
  const batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(contests.length!==expected.size)return {checks,issues:[...issues,{scope:s.county,field:'mountain_chief_parent_scope',state:'conflict'}]};
  for(const u of s.units){
   const r=proof[u.id];
   if(!r||u.unitType!=='village'||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.contestId!==r[2]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'mountain_chief_scope',state:'conflict'});continue;}
   batches.get(u.contestId).push(u);
  }
  for(const contest of contests){
   const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);
   if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'mountain_chief_candidates',state:'conflict'});
   record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
  }
  return {checks,issues};
 }
 if(s.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&(['10014','63000','10002','10005','10013'].includes(s.countyCode)||s.ballot==='mountain'&&s.countyCode==='10017'||s.coverageScope==='cec2016_direct_indigenous_village_returns')){
  const p=read('assets/history-legislative-2016.json',x=>JSON.parse(fs.readFileSync(x)));
  const q=read('assets/history-legislative-turnout-2016.json',x=>JSON.parse(fs.readFileSync(x))).ballots[s.ballot];
  const c=s.county,byNumber=new Map(s.candidates.map(a=>[a.number,a]));
  const st=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const towns=q.town[c],n=s.ballot==='plains'?13:10;
  if(byNumber.size!==n||!towns||!q.county[c])return {checks,issues:[...issues,{scope:c,field:'cec2016_indigenous_parent',state:'conflict'}]};
  for(const u of s.units)if(!Object.hasOwn(towns,u.town)||u.districtCode!=='01'||u.votes.length!==n||u.votes.some(([id])=>!s.candidates.some(a=>a.id===id)))
   issues.push({scope:u.id,field:'cec2016_indigenous_ballot_scope',state:'conflict'});
  if(s.coverageScope==='cec2016_direct_indigenous_village_returns'){
   const proof=read('reports/research-handoffs/20261223-2016-native-direct/scope.json',x=>JSON.parse(fs.readFileSync(x))).scopes[s.ballot+'-'+s.countyCode];
   if(!proof||proof.units!==s.units.length||proof.mapReferences!==Object.keys(s.historicalReferenceScope?.unitCodes||{}).length||(proof.combinedMapReferences||0)!==Object.keys(s.historicalReferenceScope?.combinedCodes||{}).length)return {checks,issues:[...issues,{scope:c,field:'cec2016_direct_fixed_scope',state:'conflict'}]};
   const original=new Map(proof.originalRecords.map(r=>[r[0],r]));
   for(const u of s.units){
    const r=original.get(u.id);
    if(!r||r[1]!==u.originalReportingKey||r[2]!==u.originalCECRISTownCode||r[3]!==u.townCode||r[4]!==u.nameOfficial||!st.every((k,i)=>u.statistics[k]===r[5][i])||!u.votes.every(([id,v])=>v===r[6][Number(candidates.get(id))-1]))
     issues.push({scope:u.id,field:'cec2016_direct_original_row',state:'conflict'});
   }
  }
  const all=p.rows.filter(r=>r.county===c&&r.electorate===s.ballot);
  for(const [town,profile] of [...Object.entries(towns),['',q.county[c]]]){
   const rows=all.filter(r=>town?r.level==='town'&&r.town===town:r.level==='county');
   if(rows.length!==n||new Set(rows.map(a=>a.number)).size!==n||rows.some(a=>byNumber.get(a.number)?.name!==a.name))
    issues.push({scope:town||c,field:'cec2016_indigenous_roster',state:'conflict'});
   record(town||c,town?s.units.filter(u=>u.town===town):s.units,Object.fromEntries(st.map((k,i)=>[k,profile[i]])),Object.fromEntries(rows.map(a=>[a.number,a.votes])));
  }
  return {checks,issues};
 }
 if(s.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='regional'&&s.historicalReferenceScope?.version==='atlas-10412-local-2016'){
  const p=read('assets/history-legislative-2016.json',x=>JSON.parse(fs.readFileSync(x)));
  const q=read('assets/history-legislative-turnout-2016.json',x=>JSON.parse(fs.readFileSync(x))).ballots.regional;
  const c=s.county,formal=p.candidacies.filter(a=>a.contest_id.startsWith('legislative:2016:regional:'+c+':'));
  const towns=q.town[c],districts=q.district[c],byId=new Map(s.candidates.map(a=>[a.id,a]));
  const st=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(!towns||!districts||byId.size!==formal.length||formal.some(a=>!byId.has(a.candidacy_id)))
   return {checks,issues:[...issues,{scope:c,field:'cec2016_regional_roster',state:'conflict'}]};
  const all=p.rows.filter(r=>r.type==='legislative'&&r.electorate==='regional'&&r.county===c);
  for(const u of s.units){
   const expected=s.candidates.filter(a=>a.districtCode===u.districtCode);
   if(!Object.hasOwn(towns,u.town)||!expected.length||u.votes.length!==expected.length||u.votes.some(([id])=>byId.get(id)?.districtCode!==u.districtCode))
    issues.push({scope:u.id,field:'cec2016_regional_ballot_scope',state:'conflict'});
  }
  for(const [d,profile] of Object.entries(districts)){
   const code=d.padStart(2,'0'),name=c+'第'+code+'选区',units=s.units.filter(u=>u.districtCode===code),rows=all.filter(r=>r.level==='district'&&r.district===name);
   if(!units.length||rows.length!==s.candidates.filter(a=>a.districtCode===code).length)
    issues.push({scope:name,field:'cec2016_regional_district_scope',state:'conflict'});
   record(name,units,Object.fromEntries(st.map((k,i)=>[k,profile[i]])),Object.fromEntries(rows.map(r=>[r.number,r.votes])));
  }
  for(const [town,profile] of Object.entries(towns)){
   const units=s.units.filter(u=>u.town===town);
   if(!units.length)issues.push({scope:town,field:'cec2016_regional_town_scope',state:'conflict'});
   record(town,units,Object.fromEntries(st.map((k,i)=>[k,profile[i]])),null);
   for(const [d,dus] of Object.entries(Object.groupBy(units,u=>u.districtCode))){
    const name=c+'第'+d+'选区',rows=all.filter(r=>r.level==='town'&&r.town===town&&r.district===name);
    const tally=new Map();
    for(const u of dus)for(const [id,votes] of u.votes)tally.set(candidates.get(id),(tally.get(candidates.get(id))??0)+votes);
    if(rows.length!==s.candidates.filter(a=>a.districtCode===d).length||new Set(rows.map(x=>x.number)).size!==rows.length)
     issues.push({scope:town+':'+d,field:'cec2016_regional_town_district_roster',state:'conflict'});
    for(const r of rows)if(tally.get(r.number)!==r.votes)issues.push({scope:town+':'+d,field:'votes:'+r.number,state:'conflict',actual:tally.get(r.number)??null,expected:r.votes});else checks++;
   }
  }
  record(c,s.units,Object.fromEntries(st.map((k,i)=>[k,q.county[c][i]])),null);
  return {checks,issues};
 }
 if(s.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='party'&&s.provenance?.some(x=>x.delivery==='official_structured_village_as_published'&&x.sha256==='147cf3cec1180a307ade3c13e5e1ff5af76f658ad59c64a15e30e98938eac51f')){
  const p=read('assets/history-legislative-2016.json',x=>JSON.parse(fs.readFileSync(x)));
  const q=read('assets/history-legislative-turnout-2016.json',x=>JSON.parse(fs.readFileSync(x))).ballots.party;
  const c=s.county,n=new Map(s.candidates.map(a=>[a.party,a.number])),towns=q.town[c],fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(n.size!==18||!towns||!q.county[c])return {checks,issues:[...issues,{scope:c,field:'cec2016_party_election_scope',state:'conflict'}]};
  for(const u of s.units)if(!Object.hasOwn(towns,u.town)||u.votes.length!==18||u.districtCode!=='01'||!u.townCode.startsWith(s.countyCode))
   issues.push({scope:u.id,field:'cec2016_party_source_scope',state:'conflict'});
  const all=p.rows.filter(r=>r.type==='legislative'&&r.electorate==='party'&&r.county===c);
  for(const [town,profile] of [...Object.entries(towns),['',q.county[c]]]){
   const rows=all.filter(a=>town?a.level==='town'&&a.town===town:a.level==='county');
   if(rows.length!==18||new Set(rows.map(a=>a.party)).size!==18||rows.some(a=>!n.has(a.party)))
    issues.push({scope:town||c,field:'cec2016_party_identity',state:'conflict'});
   record(town||c,town?s.units.filter(u=>u.town===town):s.units,Object.fromEntries(fields.map((k,i)=>[k,profile[i]])),Object.fromEntries(rows.map(a=>[n.get(a.party),a.votes])));
  }
  return {checks,issues};
 }
 if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)&&["10004","10005","10007","10008","10009","10010","10013","10014","10017","10018","10020","63000","64000","65000","66000","67000","68000"].includes(s.countyCode)){
  const parent=read('assets/history-legislative-2020.json',x=>JSON.parse(fs.readFileSync(x)));
  const profiles=read('assets/history-legislative-turnout-2020.json',x=>JSON.parse(fs.readFileSync(x))).ballots[s.ballot];
  const n=s.ballot==='plains'?10:11,c=s.county,byNumber=new Map(s.candidates.map(a=>[a.number,a]));
  const st=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const towns=profiles.town[c];
  if(byNumber.size!==n||!towns||!profiles.county[c])return {checks,issues:[...issues,{scope:c,field:'cec2020_indigenous_parent',state:'conflict'}]};
  for(const u of s.units)if(!Object.hasOwn(towns,u.town)||u.districtCode!=='01'||u.votes.length!==n||u.votes.some(([id])=>!s.candidates.some(x=>x.id===id)))
   issues.push({scope:u.id,field:'cec2020_indigenous_original_scope',state:'conflict'});
  const all=parent.rows.filter(r=>r.county===c&&r.electorate===s.ballot);
  for(const [town,p] of [...Object.entries(towns),['',profiles.county[c]]]){
   const rows=all.filter(r=>town?r.level==='town'&&r.town===town:r.level==='county');
   if(rows.length!==n||new Set(rows.map(a=>a.number)).size!==n||rows.some(a=>byNumber.get(a.number)?.name!==a.name))
    issues.push({scope:town||c,field:'cec2020_indigenous_roster',state:'conflict'});
   record(town||c,town?s.units.filter(u=>u.town===town):s.units,Object.fromEntries(st.map((k,i)=>[k,p[i]])),Object.fromEntries(rows.map(a=>[a.number,a.votes])));
  }
  return {checks,issues};
 }
 if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='party'&&['10004','10005','10007','10008','10009','10010','10013','10014','10017','10018','10020','63000','64000','65000','66000','67000','68000'].includes(s.countyCode)){
  const p=read('assets/history-legislative-2020.json',x=>JSON.parse(fs.readFileSync(x)));
  const q=read('assets/history-legislative-turnout-2020.json',x=>JSON.parse(fs.readFileSync(x))).ballots.party;
  const c=s.county, towns=q.town[c], names=s.candidates, num=new Map(names.map(k=>[k.party,k.number]));
  if(!towns||!q.county[c]||num.size!==19||new Set(names.map(k=>k.id)).size!==19||
     names.some(x=>x.id!=='00:000:01:'+x.number||!x.listBallot||x.officialElected!==null))
   return {checks,issues:[...issues,{scope:c,field:'party_national_ballot_scope',state:'conflict'}]};
  const compareScope=(scope,units,profile,rows)=>{
   if(rows.length!==19||new Set(rows.map(b=>b.party)).size!==19||rows.some(b=>!num.has(b.party)))
    issues.push({scope,field:'party_candidate_identity',state:'conflict'});
   const vals=Object.fromEntries(rows.map(b=>[num.get(b.party),b.votes]));
   record(scope,units,Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,profile[i]])),vals);
  };
  for(const u of s.units)if(u.districtCode!=='01'||!Object.hasOwn(towns,u.town)||!u.townCode?.startsWith(s.countyCode)||
     u.votes.length!==19||new Set(u.votes.map(x=>x[0])).size!==19||u.votes.some(([id])=>!names.some(z=>z.id===id)))
   issues.push({scope:u.id,field:'party_historical_exact_ballot',state:'conflict'});
  const rows=p.rows.filter(z=>z.type==='legislative'&&z.electorate==='party'&&z.county===c);
  for(const [n,profile] of Object.entries(towns))compareScope(n,s.units.filter(u=>u.town===n),profile,rows.filter(z=>z.level==='town'&&z.town===n));
  compareScope(c,s.units,q.county[c],rows.filter(z=>z.level==='county'));
  return {checks,issues};
 }

 if(s.year===2018&&s.electionDate==='2018-11-24'&&s.office==='township'&&s.ballot==='mountain'){
  const proof=read('reports/research-handoffs/20261222-2018-mountain-chief/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode];
  const data=read('assets/history-local-2018.json',p=>JSON.parse(fs.readFileSync(p)));
  const contests=data.contests.filter(c=>c.election_id==='2018-township'&&c.county_name===s.county&&c.electorate==='mountain');
  const batches=new Map(contests.map(c=>[c.contest_id,[]]));
  if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length||!contests.length)return {checks,issues:[...issues,{scope:s.county,field:'mountain_chief_2018_scope',state:'conflict'}]};
  for(const u of s.units){
   const r=proof[u.id];
   if(!r||u.unitType!=='village'||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.contestId!==r[2]||!batches.has(u.contestId)){issues.push({scope:u.id,field:'mountain_chief_2018_scope',state:'conflict'});continue;}
   batches.get(u.contestId).push(u);
  }
  for(const contest of contests){
   const roster=data.candidacies.filter(c=>c.contest_id===contest.contest_id),ids=new Set(roster.map(c=>c.candidacy_id)),group=batches.get(contest.contest_id);
   if(!roster.length||!group.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))issues.push({scope:contest.contest_id,field:'mountain_chief_2018_candidates',state:'conflict'});
   record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
  }
  return {checks,issues};
 }
 const finalFour2018=['10014','10017','10018','09007'].includes(s.countyCode)&&((s.office==='council'&&(s.ballot==='regional'||s.ballot==='plains'&&s.countyCode!=='09007'||s.ballot==='mountain'&&s.countyCode==='10014'))||s.office==='township'&&s.ballot==='regional'&&['10014','09007'].includes(s.countyCode));
 const threeMunicipal2018=['68000','66000','64000'].includes(s.countyCode)&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot);
 const threeCounty2018Local=['10007','10005','10008'].includes(s.countyCode)&&((s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)&&!(s.countyCode==='10007'&&s.ballot==='mountain'))||s.office==='township'&&s.ballot==='regional');
 const tainan2018Local=s.countyCode==='67000'&&s.office==='council'&&['regional','plains','mountain'].includes(s.ballot);
 const pingtung2018Local=s.countyCode==='10013'&&((s.office==='council'&&['regional','plains','mountain'].includes(s.ballot))||s.office==='township'&&s.ballot==='regional');
 const yunlinLocal=s.countyCode==='10009'&&s.ballot==='regional'&&['council','township'].includes(s.office);
 const chiayiCountyLocal=s.countyCode==='10010'&&((s.office==='council'&&['regional','mountain'].includes(s.ballot))||s.office==='township'&&s.ballot==='regional');
 const chiayiCityLocal=s.countyCode==='10020'&&s.ballot==='regional'&&s.office==='council';
 const kinmenLocal=s.countyCode==='09020'&&s.ballot==='regional'&&['council','township'].includes(s.office);
 const hualienLocal=s.countyCode==='10015'&&['council','township'].includes(s.office);
 const hsinchuTownship=s.countyCode==='10004'&&s.office==='township'&&s.ballot==='regional';
 const penghu2018Local=s.countyCode==='10016'&&s.ballot==='regional'&&['council','township'].includes(s.office);
 const city2018Council=s.office==='council'&&(['63000','65000'].includes(s.countyCode));
 if(s.year===2018&&s.electionDate==='2018-11-24'&&(s.countyCode==='10002'||s.countyCode==='10004'&&s.office==='council'||city2018Council||penghu2018Local||hsinchuTownship||hualienLocal||kinmenLocal||chiayiCityLocal||chiayiCountyLocal||yunlinLocal||pingtung2018Local||tainan2018Local||threeCounty2018Local||threeMunicipal2018||finalFour2018)&&
    (s.office==='council'&&['regional','plains','mountain'].includes(s.ballot)||s.office==='township'&&s.ballot==='regional')){
  const yilan=s.countyCode==='10002',expectedUnits=finalFour2018?({'10014':147,'10017':157,'10018':122,'09007':9}[s.countyCode]):threeMunicipal2018?({'68000':504,'66000':625,'64000':891}[s.countyCode]):threeCounty2018Local?({'10007':589,'10005':275,'10008':262}[s.countyCode]):tainan2018Local?649:pingtung2018Local?463:yunlinLocal?391:chiayiCountyLocal?357:chiayiCityLocal?84:kinmenLocal?37:hualienLocal?176:penghu2018Local?96:city2018Council?(s.countyCode==='63000'?456:1032):yilan?233:192,scopeFlag=finalFour2018?'cec_2018_final_four':threeMunicipal2018?'cec_2018_three_municipal':threeCounty2018Local?'cec_2018_three_county':tainan2018Local?'cec_2018_tainan':pingtung2018Local?'cec_2018_pingtung':yunlinLocal?'cec_2018_yunlin':chiayiCountyLocal?'cec_2018_chiayi_county':chiayiCityLocal?'cec_2018_chiayi_city':kinmenLocal?'cec_2018_kinmen':hualienLocal?'cec_2018_hualien':hsinchuTownship?'cec_2018_hsinchu_township':penghu2018Local?'cec_2018_penghu':city2018Council?'cec_2018_two_city':yilan?'cec_2018_yilan':'cec_2018_hsinchu';
  const e=read(finalFour2018?'reports/research-handoffs/20261222-final-four-2018-ten-ballots/scope-index.json':threeMunicipal2018?'reports/research-handoffs/20261222-three-municipal-2018-nine-ballots/scope-index.json':threeCounty2018Local?'reports/research-handoffs/20261222-three-county-2018-eleven-ballots/scope-index.json':tainan2018Local?'reports/research-handoffs/20261222-tainan-2018-three-ballots/scope-index.json':pingtung2018Local?'reports/research-handoffs/20261222-pingtung-2018-four-ballots/scope-index.json':yunlinLocal?'reports/research-handoffs/20261222-yunlin-2018-two-ballots/scope-index.json':chiayiCountyLocal?'reports/research-handoffs/20261222-chiayi-county-2018-three-ballots/scope-index.json':chiayiCityLocal?'reports/research-handoffs/20261222-chiayi-city-2018-council/scope-index.json':kinmenLocal?'reports/research-handoffs/20261222-kinmen-2018-two-ballots/scope-index.json':hualienLocal?'reports/research-handoffs/20261222-hualien-2018-four-ballots/scope-index.json':hsinchuTownship?'reports/research-handoffs/20261222-hsinchu-2018-township-adjudication/scope-index.json':penghu2018Local?'reports/research-handoffs/20261222-penghu-2018-council-township/scope-index.json':city2018Council?'reports/research-handoffs/20261222-two-city-2018-council/scope-index.json':yilan?'reports/research-handoffs/20261222-yilan-2018-four-ballots/scope-index.json':'reports/research-handoffs/20261222-hsinchu-2018-council-three/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[((city2018Council||threeCounty2018Local||threeMunicipal2018||finalFour2018)?s.countyCode+'-':'')+s.office+'-'+s.ballot];
  if(city2018Council&&s.countyCode==='65000'&&s.ballot==='regional'){
   const path='reports/research-handoffs/20261222-newtaipei-2018-regional-adjudication/correction-evidence.json';
   const v=read(path,p=>JSON.parse(fs.readFileSync(p))),u=s.units.find(x=>x.id==='65:000:04:010:0004');
   if(s.verification?.sourceVariant!==path||v?.scope?.unitId!==u?.id||u?.nameOfficial!=='黃石里'||u?.townCode!=='65000010'||u?.contestId!=='2018-council:新北市:regional:第4选举区'||
     v.formalNotice?.date!=='2018-11-30'||v.formalNotice?.number!=='中選務字第1073150509號'||v.formalNotice?.sha256!=='41d32ecf7fe1577ecf3a6e1deb50de9375427b039e6fccf789bf4e28ec4d649b'||v.formalNotice?.districtVotes!==16532||
     v.earlyPrinted?.districtVotes!==16488||v.earlyPrinted?.villageVotes!==8||v.publishedElectronic?.villageVotes!==52||v.publishedElectronic?.districtVotes!==16532||v.nccu?.districtVillageRowsExact!==126||v.taiwanVotes?.exactCandidateVoteCells!==13301||v.courtRecountCertified!==false||
     !u.votes.some(([id,n])=>id==='2018-council:新北市:regional:第4选举区:18'&&n===52)||u.statistics?.registered_voters!==868||u.statistics?.ballots_cast!==570||u.statistics?.valid_votes!==562||u.statistics?.invalid_votes!==8)
     issues.push({scope:s.county,field:'cec_2018_newtaipei_0897_source_variants',state:'conflict'});
  }
  if(hsinchuTownship){
   const path='reports/research-handoffs/20261222-hsinchu-2018-township-adjudication/evidence.json',v=read(path,p=>JSON.parse(fs.readFileSync(p))),u=s.units.find(x=>x.id==='10:004:00:040:0008');
   if(s.verification?.sourceVariant!==path||v?.scope?.unitId!==u?.id||u?.nameOfficial!=='東安里'||u?.townCode!=='10004040'||u?.contestId!=='2018-township:新竹县:regional:关西镇'||
      v.notice?.date!=='2018-11-30'||v.notice?.number!=='竹縣選一字第1073150293號'||v.notice?.winnerVotes!==8782||v.notice?.sha256!=='5e48f72f928103fdc4c776dc3a79dbaf642a4e6d078ebf44d66e715380542e6e'||
      v.nccu?.KMT!==8782||v.nccu?.independent!==7813||v.taiwanVotes?.exactVoteCells!==537||v.courtRecountCertified!==false||
      JSON.stringify(v.earlyPrinted?.villageVotes)!=='[1020,1000,123]'||JSON.stringify(v.electronic?.villageVotes)!=='[803,1217,123]'||
      !u.votes.some(([id,n])=>id==='2018-township:新竹县:regional:关西镇:1'&&n===803)||!u.votes.some(([id,n])=>id==='2018-township:新竹县:regional:关西镇:2'&&n===1217)||
      u.statistics?.registered_voters!==3489||u.statistics?.ballots_cast!==2221||u.statistics?.valid_votes!==2143||u.statistics?.invalid_votes!==78)
      issues.push({scope:s.county,field:'cec_2018_hsinchu_0216_source_variants',state:'conflict'});
  }
  const d=read('assets/history-local-2018.json',p=>JSON.parse(fs.readFileSync(p)));
  if(!e||s.units.length!==expectedUnits||Object.keys(e).length!==expectedUnits)
    return {checks,issues:[...issues,{scope:s.county,field:scopeFlag+'_original_scope',state:'conflict'}]};
  const cs=d.contests.filter(x=>x.election_id==='2018-'+s.office&&x.county_name===s.county&&x.electorate===s.ballot);
  const batch=new Map(cs.map(x=>[x.contest_id,[]]));
  for(const u of s.units){
   const want=e[u.id],id='2018-'+s.office+':'+s.county+':'+s.ballot+':'+(s.office==='council'?'第'+Number(u.districtCode)+'选举区':(kinmenLocal&&u.townCode==='09020060'&&u.town==='乌坵乡'?'乌丘乡':u.town));
   if(!want||want[0]!==u.nameOfficial||want[1]!==u.townCode||want[2]!==u.districtCode||
      u.contestId!==id||!batch.has(id)||u.unitType!==(finalFour2018?want[3]:'village')){
     issues.push({scope:u.id,field:scopeFlag+'_original_scope',state:'conflict'});continue;
   }
   batch.get(id).push(u);
  }
  for(const contest of cs){
   const roster=d.candidacies.filter(c=>c.contest_id===contest.contest_id);
   const ids=new Set(roster.map(c=>c.candidacy_id));
   const group=batch.get(contest.contest_id);
   if(!roster.length||group.some(u=>u.votes.length!==ids.size||u.votes.some(([id])=>!ids.has(id))))
    issues.push({scope:contest.contest_id,field:scopeFlag+'_candidate_scope',state:'conflict'});
   record(contest.contest_id,group,contest,Object.fromEntries(roster.map(c=>[c.ballot_number,c.votes])));
  }
  return {checks,issues};
 }
 if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='regional'&&['10005','10008','10014','10017','10018','10020','10007','10009','10010','10013','66000','10004','64000','67000','63000','68000','65000'].includes(s.countyCode)){
  const parent=read('assets/history-legislative-2020.json',p=>JSON.parse(fs.readFileSync(p)));
  const q=read('assets/history-legislative-turnout-2020.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional;
  const x=s.county;
  const towns=q.town[x],districts=q.district[x],stats=a=>a&&Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a[i]]));
  const safe=(u,scope)=>u.districtCode===scope&&u.townCode?.startsWith(s.countyCode);
  if(!towns||!districts)return {checks,issues:[...issues,{scope:x,field:'historical_data_parent',state:'unknown'}]};
  const rosterByDistrict=new Map();
  for(const [scope,summary] of Object.entries(districts)){
   const n=String(scope).padStart(2,'0'),k=x+'第'+n+'选区',id='legislative:2020:regional:'+x+':'+k;
   const roster=parent.candidacies.filter(c=>c.contest_id===id);
   if(!roster.length)issues.push({scope:k,field:'district_candidate_coverage',state:'unknown'});
   const expected=new Map(roster.map(r=>[r.candidacy_id,r.votes]));
   rosterByDistrict.set(n,expected);
   record(k,s.units.filter(u=>safe(u,n)),stats(summary),Object.fromEntries(roster.map(r=>[r.ballot_number,r.votes])));
  }
  for(const [town,summary] of Object.entries(towns)){
   const returns=parent.rows.filter(r=>r.electorate==='regional'&&r.type==='legislative'&&r.level==='town'&&r.county===x&&r.town===town);
   const modes=new Set(returns.map(u=>u.district));
   const group=s.units.filter(u=>u.town===town);
   const signedCounty=['10004','64000','67000','63000','68000','65000'].includes(s.countyCode)&&
      read('reports/research-handoffs/20261222-2020-zhubei-lingya-regional/exact-split-scope.json',p=>JSON.parse(fs.readFileSync(p))).counties[s.countyCode];
   const splitEvidence=signedCounty?.towns?Object.values(signedCounty.towns).find(x=>x.town===town):signedCounty;
   if(splitEvidence&&splitEvidence.town===town){
    const keys=Object.keys(splitEvidence.districts);
    const all=Array.from(new Set(group.map(u=>u.districtCode))).sort();
    if(all.join()!==keys.join()||keys.length!==2||modes.size!==keys.length||keys.some(n=>!modes.has(x+'第'+n+'选区'))||
       group.some(u=>u.townCode!==splitEvidence.code||u.unitType!=='village')){
     issues.push({scope:town,field:'signed_split_town_scope',state:'conflict'});continue;
    }
    for(const n of keys){
     const expected=splitEvidence.districts[n],part=group.filter(u=>u.districtCode===n);
     const actualCodes=new Set();
     for(const u of part){
      const exact=u.townCode+u.originalReportingCode.slice(1);
      if(actualCodes.has(exact)||expected.originalNamesByVillageCode[exact]!==u.nameOfficial)
       issues.push({scope:u.id,field:'signed_split_village_scope',state:'conflict'});
      actualCodes.add(exact);
     }
     if(actualCodes.size!==Object.keys(expected.originalNamesByVillageCode).length)
       issues.push({scope:town+'#'+n,field:'signed_split_village_coverage',state:'conflict'});
     const partScope=x+'第'+n+'选区';
     record(town+'#'+n,part,stats(expected.sourceStats),Object.fromEntries(returns.filter(r=>r.district===partScope).map(r=>[r.number,r.votes])));
    }
    // Four administrative statistics may combine; candidate numbers cannot cross ballot scopes.
    record(town,group,stats(summary),null);
    continue;
   }
   if(modes.size!==1||new Set(group.map(u=>u.districtCode)).size!==1||!group.every(u=>modes.has(x+'第'+u.districtCode+'选区'))){
    issues.push({scope:town,field:'district_town_relation',state:'conflict'});continue;
   }
   record(town,group,stats(summary),Object.fromEntries(returns.map(r=>[r.number,r.votes])));
  }
  for(const u of s.units){
   const expected=rosterByDistrict.get(u.districtCode);
   if(!expected||!Object.hasOwn(towns,u.town)||!u.townCode?.startsWith(s.countyCode)||
      u.votes.length!==expected.size||u.votes.some(([k])=>!expected.has(k)))
    issues.push({scope:u.id,field:'historical_exact_ballot_scope',state:'conflict'});
  }
  record(x,s.units,stats(q.county[x]),null);
  return {checks,issues};
 }
 if(s.year===2020&&s.office==='legislative'&&s.ballot==='regional'&&s.countyCode==='10016'){
  const p=read('assets/history-legislative-2020.json',p=>JSON.parse(fs.readFileSync(p)));
  const q=read('assets/history-legislative-turnout-2020.json',p=>JSON.parse(fs.readFileSync(p))).ballots.regional;
  const id='legislative:2020:regional:澎湖县:澎湖县第01选区';
  const roster=p.candidacies.filter(x=>x.contest_id===id);
  const expected=new Map(roster.map(x=>[x.candidacy_id,x.ballot_number]));
  const stats=a=>a&&Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map((k,i)=>[k,a[i]]));
  const stationWitness=new Set(s.units.flatMap(u=>u.sourceStationWitness||[]));
  if(s.mapRenderable!==false||s.units.length!==96||stationWitness.size!==119||s.candidates.length!==expected.size||s.candidates.some(c=>expected.get(c.candidacyRef)!==c.number))issues.push({scope:s.county,field:'stable_scope_or_roster',state:'conflict'});
  for(const [town,profile] of Object.entries(q.town[s.county])){
   const returns=p.rows.filter(x=>x.type==='legislative'&&x.level==='town'&&x.electorate==='regional'&&x.county===s.county&&x.town===town&&x.district==='澎湖县第01选区');
   record(town,s.units.filter(u=>u.town===town),stats(profile),Object.fromEntries(returns.map(x=>[x.number,x.votes])));
  }
  if(s.units.some(u=>!Object.hasOwn(q.town[s.county],u.town)))issues.push({scope:s.county,field:'town_scope',state:'conflict'});
  record(s.county,s.units,stats(q.county[s.county]),Object.fromEntries(roster.map(x=>[x.ballot_number,x.votes])));
 }else if(localContest){
  const parent=read('assets/history-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10013'&&['plains','mountain'].includes(s.ballot)&&s.coverageScope==='pt681_'+s.ballot+'_disjoint_verified_villages'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-pingtung-681-village-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  // This exact two-layer return retains the original archive. #862 has its own
  // amendment audit: one new canonical original unit replaces (not adds to)
  // its archive-only role while the same town and district parents still close.
  if(s.year===2026&&s.office==='council'&&s.ballot==='mountain'&&s.countyCode==='64000'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-kaohsiung-803-mountain-audit.cjs').audit(readJSON,s,parent);
   const extension=!!s.mountain862Reference;
   if(result.newGroups!==(extension?788:787)||result.archiveOnlyGroups!==(extension?26:27)||result.mountain161ExtensionGroups!==161||result.allParentRowsReconciled!==true||(extension&&result.mountain862ExtensionGroups!==1))issues.push({scope:s.county,field:'kaohsiung_mountain_original_return_audit',state:'conflict'});
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.ballot==='plains'&&s.countyCode==='64000'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-kaohsiung-803-plains-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.ballot==='mountain'&&s.countyCode==='67000'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-tainan-798-mountain-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='68000'&&['plains','mountain'].includes(s.ballot)){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-taoyuan-790-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10009'&&s.coverageScope==='yl873_'+s.ballot+'_verified_partial_villages'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-yunlin-873-village-intake.cjs').audit(readJSON,s,parent);
   const checkedIssues=issues.filter(i=>i.field!=='station_mapping_evidence'||!s.units.some(u=>u.id===i.scope));
   return {checks:checks+result.checks,issues:[...checkedIssues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10002'&&['plains','mountain'].includes(s.ballot)){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-yilan-807-intake-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10004'&&s.coverageScope==='hc811_'+s.ballot+'_verified_partial_villages'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const audit=require('./council-reporting-hsinchu-811-amendment-intake.cjs');
   const result=audit.audit(readJSON,s,parent);
   const checkedIssues=issues.filter(i=>i.field!=='station_mapping_evidence'||!s.units.some(u=>u.id===i.scope&&/^hc811-(?:xinpu-)?verified-scope$/.test(u.sourceId||'')));
   return {checks:checks+result.checks,issues:[...checkedIssues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10004'&&s.ballot==='mountain'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-hsinchu-777-intake-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10010'&&s.ballot==='mountain'){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-chiayi-772-intake-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10007'&&['plains','mountain'].includes(s.ballot)){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-changhua-783-intake-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  if(s.year===2026&&s.office==='council'&&s.countyCode==='10017'&&['plains','mountain'].includes(s.ballot)){
   const readJSON=file=>read(file,p=>JSON.parse(fs.readFileSync(p)));
   const result=require('./council-reporting-keelung-762-intake-audit.cjs').audit(readJSON,s,parent);
   return {checks:checks+result.checks,issues:[...issues,...result.issues]};
  }
  const contests=parent.contests.filter(r=>r.election_id===s.year+'-'+s.office&&r.county_name===s.county&&(s.year===2022&&s.office==='township'||r.electorate===s.ballot));
  const expected=new Set(contests.map(c=>c.contest_id));
  for(const key of groups.keys())if(!expected.has(key))issues.push({scope:key,field:'contest',state:'conflict'});
  for(const c of contests){
   const units=groups.get(c.contest_id)||[];
   const roster=parent.candidacies.filter(r=>r.contest_id===c.contest_id);
   const official=new Map(roster.map(r=>[r.candidacy_id,r.ballot_number]));
   for(const u of units)if(u.votes.length!==official.size||u.votes.some(([id])=>!official.has(id)||candidates.get(id)!==official.get(id)))
    issues.push({scope:u.id,field:'candidate_roster',state:'conflict'});
   const splitVersion=datongVersionParents(s,c,units,roster,parent);
   if(splitVersion){
    record(c.contest_id,units,splitVersion.profile,splitVersion.votes);
    versions.push(splitVersion.metadata);
   }else record(c.contest_id,units,c,Object.fromEntries(roster.map(r=>[r.ballot_number,r.votes])));
   if(s.office!=='council')continue;
   const towns=new Map(units.map(u=>[u.townOfficial,u.town]));
   const split=s.year===2022
    ? (read('assets/history-council-town-2022.json',p=>JSON.parse(fs.readFileSync(p))).contests.find(r=>r.contest_id===c.contest_id)?.rows||[]).map(r=>({town:s.office==='council'&&s.countyCode==='09020'&&s.ballot==='regional'&&r.town==='乌丘乡'&&r.town_official==='烏坵鄉'&&units.some(u=>u.townCode==='09020060'&&u.townOfficial==='烏坵鄉')?'乌坵乡':r.town,candidateId:r.candidacy_id,votes:r.votes}))
    : parent.rows.filter(r=>r.level==='town'&&official.has(r.candidateId)).map(r=>({...r,town:towns.get(r.town)||r.town}));
   if(s.year===2026&&s.countyCode==='65000'){
    const profiles=read('sources/history-council-town-profiles-2026-new-taipei.json',p=>JSON.parse(fs.readFileSync(p)));
    const rows=profiles.contests.find(r=>r.contest_id===c.contest_id)?.town_profiles||[];
    for(const town of new Set([...towns.keys(),...rows.map(r=>r.town)])){
     record(c.contest_id+':'+town,units.filter(u=>u.townOfficial===town),rows.find(r=>r.town===town));
    }
   }
   for(const town of new Set([...units.map(u=>u.town),...split.map(r=>r.town)])){
    const local=units.filter(u=>u.town===town);
    const rows=split.filter(r=>r.town===town);
    if(!local.length||rows.length!==official.size)issues.push({scope:town,field:'town_roster',state:'unknown'});
    for(const r of rows){
     const actual=local.reduce((n,u)=>n+new Map(u.votes).get(r.candidateId),0);
     if(actual===r.votes)checks++;
     else issues.push({scope:town,field:r.candidateId,actual,expected:r.votes,state:'conflict'});
    }
   }
  }
 }else if(localMayor){
  if(county2009){
   const proof=read('reports/research-handoffs/20261222-2009-county-mayor/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode];
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'county2009_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.originalReportingKey!==r[5]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[6]||u.archiveReportingKey!==r[7]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'county2009_source_scope',state:'conflict'});}
  }
  if(metro2010){
   const proof=metro2010AliasScopeProof(s,read('reports/research-handoffs/20261222-2010-five-metro-mayor/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode],read);
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2010_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.originalReportingKey!==r[5]||(s.historicalReferenceScope?.unitCodes?.[u.id]??null)!==r[6]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'metro2010_source_scope',state:'conflict'});}
  }
  if(metro2014||county2014){
   const proof=read(county2014?'reports/research-handoffs/20261222-2014-fifteen-county-mayor/scope-index.json':'reports/research-handoffs/20261222-2014-six-metro-mayor/scope-index.json',p=>JSON.parse(fs.readFileSync(p)))[s.countyCode];
   if(!proof||s.units.length!==Object.keys(proof).length||new Set(s.units.map(u=>u.id)).size!==s.units.length)return {checks,issues:[...issues,{scope:s.county,field:'metro2014_source_scope',state:'conflict'}]};
   for(const u of s.units){const r=proof[u.id];if(!r||u.nameOfficial!==r[0]||u.townCode!==r[1]||u.unitType!==r[2]||u.sourceCode!==r[3]||u.town!==r[4]||u.votes.length!==s.candidates.length||new Set(u.votes.map(([id])=>id)).size!==s.candidates.length)issues.push({scope:u.id,field:'metro2014_source_scope',state:'conflict'});}
  }
  const parent=read((s.year===2014||metro2010||county2009||island2018)?'assets/history-local-'+s.year+'.json':'assets/history-'+s.year+'.json',p=>JSON.parse(fs.readFileSync(p)));
  const rows=parent.rows.filter(r=>r.type==='mayor'&&r.county===s.county);
  const voteTable=town=>Object.fromEntries(rows.filter(r=>r.town===town&&r.level===(town?'town':'county')).map(r=>[r.number,r.votes]));
  for(const [town,units] of groups){
   const stats=parent.townProfiles.find(r=>r.office==='mayor'&&r.county===s.county&&r.town===town);
   record(town,units,stats,(s.year===2026||s.year===2014||metro2010||county2009||island2018)?voteTable(town):null);
  }
  const contest=parent.contests.find(r=>r.election_id===s.year+'-mayor'&&r.county_name===s.county);
  const official=s.year===2022?Object.fromEntries(parent.candidacies.filter(r=>r.contest_id===contest.contest_id).map(r=>[r.ballot_number,r.votes])):voteTable('');
  record(s.county,s.units,contest,official);
 }else{
  const group=s.units[0]?.sourceGroup;
  const file=type=>s.provenance?.find(f=>f.file?.endsWith('/'+type+'.csv.gz')&&(!group||f.file.includes('/'+group+'/')))?.file;
  if(!file('elprof')||!file('elctks'))return {checks,issues:[...issues,{scope:s.county,field:'parent_archive',state:'unknown'}]};
  const get=type=>archive(file(type));
  const profiles=get('elprof'),votes=get('elctks');
  for(const [key,units] of groups)record(key,units,profiles.get(key),votes.get(key));
  const key=s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:000';
  record(s.county,s.units,profiles.get(key),s.office==='legislative'&&s.ballot==='regional'?null:votes.get(key));
 }
 return {checks,issues,...(versions.length?{versions}:{})};
}
module.exports={compare,reconcile,datongVersionParents,verifiedMayor1993BracketSource,restoreWestNorthDecemberSourceBytes,restoreChiayi0405DecemberSourceBytes};
