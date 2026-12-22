'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const dir='reports/research-handoffs/20261223-2008-2014-lienchiang-maps/',pin='0e744fd25c7508bc9cdf4329a39f2fd9569b450c35ea018a64d3b99ec71a3ebf';
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',dir+f))).digest('hex');
function audit(read,s,reconcile){
 let scopeChecks=0;const eq=(a,b)=>{A.deepEqual(a,b);scopeChecks++},ok=a=>{A.ok(a);scopeChecks++};
 eq(hash('pins.json'),pin);const pins=read(dir+'pins.json');for(const [f,h] of Object.entries(pins))eq(hash(f),h);
 const key=[s.year,s.office,s.ballot].join('-'),ev=read(dir+'scope-evidence.json'),p=ev.spec[key],n=ev.sources[key],old=read(dir+'previous/'+key+'.json');
 ok(p&&n);eq([s.county,s.countyCode,s.electionDate,s.nature,s.coverageScope,s.mapRenderable],['连江县','09007',p.electionDate,'regular','matsu2008_2014_verified_whole_group_reference',false]);
 const base=structuredClone(s);if(Object.hasOwn(base,'file')&&!Object.hasOwn(old,'file')){eq(base.file,'assets/village-elections/'+key+'/09007.json');delete base.file;}base.historicalReferenceScope=old.historicalReferenceScope;if(Object.hasOwn(old,'coverageScope'))base.coverageScope=old.coverageScope;else delete base.coverageScope;
 const added={url:n.url,access:'record',delivery:'contemporary_village_allocation',...(n.sha256?{sha256:n.sha256}:{})};eq(base.provenance.pop(),added);
 eq(s.units.length,8);const claims=[];
 for(let i=0;i<8;i++){
  const u=s.units[i],v=old.units[i],b=base.units[i],r=p.rows[u.id],station=v.originalReportingCode;ok(r&&v);
  eq(u.originalReportingNameAsStored,v.nameOfficial);eq(u.verifiedHistoricalReportingScope,{source:n.url,sourceDate:n.date,originalStation:station,printedScope:r[6].join('、')});
  const canon=x=>x.replaceAll('福澳','福沃').replaceAll('后澳','后沃').replaceAll('田澳','田沃').replaceAll('板里','坂里').split('、').sort();
  eq(canon(v.nameOfficial),canon(r[6].join('、')));eq(canon(u.referenceMemberNames.join('、')),canon(r[6].join('、')));
  eq([u.townCode,u.nameOfficial,u.unitType,u.originalReportingCode,s.historicalReferenceScope.unitCodes[u.id]??null,s.historicalReferenceScope.combinedCodes[u.id]??null,u.referenceMemberNames,u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode],u.sourceCode,u.districtCode,u.townOfficial,u.originalReportingKey??null],r);
  claims.push(...r[7]);
  for(const k of ['originalReportingNameAsStored','verifiedHistoricalReportingScope','referenceMemberNames','historicalHouseholdVillageCode','historicalHouseholdMemberCodes','unitType']){if(Object.hasOwn(v,k))b[k]=v[k];else delete b[k];}
 }
 eq(claims.length,22);eq(new Set(claims).size,22);eq(base,old); // all numeric/identity/source data and original keys must be byte-semantically the old release
 const oldResult=reconcile(old);eq(oldResult.issues,[]);ok(oldResult.checks>0);
 eq(C.validate(s),[]);const g=read('assets/village-geography.json'),f=read(p.file),plan=C.shardGeometrySelection(g,s);
 eq(plan.status,'historical_reference');eq(plan.version,p.version);eq(plan.exactElectionDayBoundary,false);eq(C.shardReferenceMatches(s,f).size,1);eq(C.shardCombinedReferences(s,f).size,p.counts[2]);
 return {checks:oldResult.checks,scopeChecks,issues:[]};
}
module.exports={audit};
