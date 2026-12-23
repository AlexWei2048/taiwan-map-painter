'use strict';
const A=require('node:assert/strict'),C=require('../history-by-election-core.js'),H=require('node:crypto').createHash;
const id='by:mayor:2020-08-15:高雄市:all',date='2020-08-15',pre='reports/research-handoffs/20261221-kaohsiung-2020-';
const proofPath='reports/research-handoffs/20261223-kaohsiung2020-direct-full-village/proof.json';
const digest='6a9b9493ef5ab39d4af48456a75330d4054027cb98c90d8a94ce5b94098f6d81';
const pinHashes=['5604d4c60357efa14887a485e27b6f52f8427efa9a7f1292604ae425f1767d31','f77e607672c4732e132c6ebef1c371a4794ec608c712fb760d220e23b14960f1','45055cedd66f1fbbdcbd773e212448859aeac5774e28443acbe995b11f8aed44','a0706bee5b9cf0e2e065f24cbba143d5720a6ee975b962c4ab7658f34993d714','8345a81da96a5f76dc32db9f4d953b6e10df533ec0e9a347bdb8515ead4291a3','4f861389f629ae1c14b452d1e9a89d4dfb4e34cf88438f5fa057b99888a67e08']; 
const fields=['valid','invalid','ballots','electorate'], sha=s=>H('sha256').update(s).digest('hex'),count=x=>Number.isSafeInteger(x)&&x>=0;
const sourceRoot='https://db.cec.gov.tw/static/elections/data/';
function verify(read,c){
 const m=C.villageReference(id),d=read(m.returns),shapes=read(m.file),p=read(proofPath);
 A.equal(c.id,id);A.equal(c.date,date);A.equal(c.office,'mayor');A.equal(c.electorate,'regional');A.equal(c.nature,'by-election');
 A.equal(p.contestId,id);A.equal(p.date,date);A.equal(p.originalPDF.sha256,digest);A.equal(d.source.sha256,digest);
 A.deepEqual(p.originalPDF.physicalPages,[406,470]);A.equal(d.publicationStatus,'official-cec-database-village-results');
 A.equal(m.partialCoverage,false);A.equal(p.newUnits,764);A.equal(p.mapped,891);A.equal(d.units.length,891);
 A.equal(p.reference.date,'2019-11-21');A.equal(p.reference.exactElectionDayBoundary,false);A.equal(p.reference.sha256,'de9768caac3e68c64e76c8145d87a9c78368fa14b043140e359cd90271f040f0');
 A.deepEqual(d.source.directOriginals,p.sourceFiles);A.deepEqual(p.sourceFiles.map(x=>x.sha256),pinHashes);
 A.deepEqual(p.sourceFiles.map(x=>x.url),['tickets','profiles'].flatMap(k=>['D','L','T'].map(g=>sourceRoot+k+'/BEL/C1/00/4f9c64c708b10bbee8ff568fcc3529b8/'+g+'/64_000_00_000_0000.json')));
 A.equal(p.dataFingerprint,sha(JSON.stringify(d)+'\n'));A.equal(p.mapCanonicalSHA256,'45b3bf90f428d6e2a0aeb00b874c35211fb8fa3d033b799acb17dbb60ac7378f');A.equal(p.mapCanonicalSHA256,sha(JSON.stringify(shapes)));A.equal(p.mapFingerprint,m.sha256);
 A.deepEqual(d.ballotOrder,c.candidates.map(({name,number})=>({name,number})));
 A.deepEqual(p.stationLabelDifferences,[]);A.equal(p.rows.length,891);A.deepEqual(p.scopeTowns,m.scopeTowns);
 A.equal(C.villageReferenceRows(d,shapes)?.length,891);
 // Preserve every previously accepted original vote, reference and repaired map; the original proof remains valid.
 const oldUnits=d.units.slice(0,127),oldShapes=shapes.slice(0,127);
 A.equal(sha(JSON.stringify(oldUnits)),p.oldUnitFingerprint);A.equal(p.oldUnitFingerprint,'619fa0beff1b6c3269afdff0cd8f78d49c67c9327018e53ee7c2da7ea35f9cff');
 A.deepEqual(oldUnits.map(x=>x.villageOfficialCode),p.oldUnitCodes);A.equal(p.oldMapCanonicalSHA256,'c79362400b7d7364f48f9d340f89a10b1699d4dc709355a495aeb60366c3084e');A.equal(sha(JSON.stringify(oldShapes)),p.oldMapCanonicalSHA256);A.equal(p.oldMapSHA256,'32aa8042cb3b52d781effd4686623a3a2de6e08d649e9629cec0d1532f5a45c8');
 const mountain=read(pre+'mountain-village-evidence.json'), e=read(pre+'four-more-districts.json'),q=read(pre+'qishan-meinong.json'),k=read(pre+'alian-tianliao-yongan.json'),repair=read(pre+'yuemei-reference-repair.json');
 A.equal(mountain.source.sha256,digest);A.equal(q.officialReportSHA256,digest);A.equal(k.officialReportSHA256,digest);A.equal(q.quarantinedRows.length,0);A.equal(k.quarantinedRows.length,0);A.equal(repair.candidateMapSHA256,p.oldMapSHA256);
 const oldStations=[...mountain.acceptedScope.stations,...e.scope,...q.scopeVerifiedRows,...k.scopeVerifiedRows];A.equal(oldStations.length,174);
 for(const u of oldUnits){const x=oldStations.filter(s=>s.code===u.villageOfficialCode);A.ok(x.length);A.deepEqual(u.originalRowReferences,x.map(y=>({id:y.station,pdfPage:y.returnsPage,scopePage:y.scopePage,officialGazetteScope:y.scope})));A.ok(x.every(y=>(y.village??y.villageInScope)===u.villageNameAsPrinted&&y.district===u.townNameAsPrinted));}
 const sourceShapes=new Map(read(p.reference.path).map(x=>[x.id,x]));A.equal(sourceShapes.size,891);
 for(const s of shapes){const prior=sourceShapes.get(s.id);A.ok(prior);if(!repair.reprojectedCodes.includes(s.id)){A.deepEqual(s,{...prior,town:s.town});continue;}A.equal(s.nameOfficial,prior.nameOfficial);A.equal(s.townId,prior.townId);A.ok(s.box.every((v,i)=>Math.abs(v-prior.box[i])<=0.012));}
 const pr=new Map(),seen=new Set(),tally=new Map(),city=Array(7).fill(0);
 for(const row of p.rows){const code=row.townCode+row.sourceKey.slice(-3);A.ok(!pr.has(code));pr.set(code,row);}
 for(const u of d.units){const row=pr.get(u.villageOfficialCode);A.ok(row);A.equal(row.town,u.townNameAsPrinted);A.equal(row.name,u.villageNameAsPrinted);A.equal(row.townCode,u.villageOfficialCode.slice(0,8));A.ok(/^64:000:00:\d{3}:\d{4}$/.test(row.sourceKey));A.equal(row.sourceKey.slice(-3),u.villageOfficialCode.slice(-3));
  const v=u.ballotVotes.concat(fields.map(k=>u.turnout[k]));A.deepEqual(row.values,v);A.ok(v.every(count));A.equal(v[0]+v[1]+v[2],v[3]);A.equal(v[3]+v[4],v[5]);A.ok(v[5]<=v[6]);A.ok(row.stationRows.length);A.deepEqual(u.originalRowReferences.map(x=>[x.id,x.pdfPage]).sort((a,b)=>a[0]-b[0]),row.stationRows.map(x=>[x.id,x.pdfPage]).sort((a,b)=>a[0]-b[0]));
  const sum=Array(7).fill(0);for(const x of row.stationRows){A.ok(Number.isSafeInteger(x.id)&&x.id>=1&&x.id<=1823&&!seen.has(x.id));seen.add(x.id);A.ok(x.pdfPage>=406&&x.pdfPage<=470);A.equal(x.printedName,row.name);A.equal(x.values.length,7);A.ok(x.values.every(count));x.values.forEach((n,i)=>sum[i]+=n);}A.deepEqual(sum,v);
  const t=tally.get(row.town)||Array(7).fill(0);v.forEach((n,i)=>{t[i]+=n;city[i]+=n;});tally.set(row.town,t);
 }
 A.equal(seen.size,1823);A.equal(tally.size,38);A.deepEqual(city,p.cityTotals);A.deepEqual(city,c.candidates.map(x=>x.votes).concat(fields.map(k=>c.turnout[k])));
 for(const t of c.town_results){A.deepEqual(tally.get(t.name),t.candidates.map(x=>x.votes).concat(fields.map(k=>t.turnout[k])));}
 return {file:m.returns,units:891,verifiedDistricts:38,expectedDistricts:38,voteCells:2673,statisticsFields:3564,referenceMapUnits:891,grain:'official_cec_direct_complete_village',mapRenderable:false,fields:['original_returns','statistics']};
}
function apply(read,by,special){
 const row=special.find(x=>x.id==='village:'+id),c=by.contests.find(x=>x.id===id);A.ok(row);row.verifiedVillageReturns=verify(read,c);
 row.verifiedActualScope={file:proofPath,scope:'official_direct_38_district_891_village_complete_scope',fields:['actual_scope','mapping'],mapRenderable:false};
 row.verifiedElectionRoster={file:proofPath,scope:'official_direct_election_day_village_codes_and_roster',administrativeUnits:891,fields:['election_date_roster'],mapRenderable:false};
 row.state='partial';row.status.votes=row.status.statistics=row.status.roster='recorded';
}
module.exports={id,verify,apply};
