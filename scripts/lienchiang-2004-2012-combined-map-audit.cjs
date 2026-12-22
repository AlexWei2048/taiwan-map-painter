'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const dir='reports/research-handoffs/20261223-2004-2012-lienchiang-maps/',pin='88f1441fc519bb1b92dde9a1540526d31beb466eb38b91ba2a7843a5ce8d2b71';
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',dir+f))).digest('hex');
function audit(read,s,reconcile){
 let scopeChecks=0;const eq=(a,b)=>{A.deepEqual(a,b);scopeChecks++},ok=a=>{A.ok(a);scopeChecks++};
 eq(hash('pins.json'),pin);const pins=read(dir+'pins.json');for(const [f,h] of Object.entries(pins))eq(hash(f),h);
 const key=[s.year,s.office,s.ballot].join('-'),ev=read(dir+'scope-evidence.json'),p=ev.spec[key],n=ev.sources[s.year],old=read(dir+'previous/'+key+'.json');
 ok(p&&n);eq([s.county,s.countyCode,s.electionDate,s.nature,s.coverageScope,s.mapRenderable],['连江县','09007',p.electionDate,'regular','matsu2004_2012_verified_whole_group_reference',false]);
 const base=structuredClone(s);if(Object.hasOwn(base,'file')&&!Object.hasOwn(old,'file')){eq(base.file,'assets/village-elections/'+key+'/09007.json');delete base.file;}base.historicalReferenceScope=old.historicalReferenceScope;if(Object.hasOwn(old,'coverageScope'))base.coverageScope=old.coverageScope;else delete base.coverageScope;
 const added={url:n.url,access:'record',delivery:'contemporary_village_allocation',...(n.sha256?{sha256:n.sha256}:{})};eq(base.provenance.pop(),added);
 eq(s.units.length,8);const claims=[];
 for(let i=0;i<8;i++){
  const u=s.units[i],v=old.units[i],b=base.units[i],r=p.rows[u.id],station=String(i+1).padStart(4,'0');ok(r&&v);
  eq(u.originalReportingNameAsStored,v.nameOfficial);eq(u.verifiedHistoricalReportingScope,{source:n.url,sourceDate:n.date,originalStation:station,printedScope:ev.groups[s.year][i]});
  const canon=x=>x.replaceAll('福澳','福沃').replaceAll('后澳','后沃').replaceAll('田澳','田沃').replaceAll('板里','坂里').split('、').sort();
  eq(canon(v.nameOfficial),canon(ev.groups[s.year][i]));eq(canon(u.referenceMemberNames.join('、')),canon(ev.groups[s.year][i]));
  eq([u.townCode,u.nameOfficial,u.unitType,u.originalReportingCode,s.historicalReferenceScope.unitCodes[u.id]??null,s.historicalReferenceScope.combinedCodes[u.id]??null,u.referenceMemberNames,u.historicalHouseholdMemberCodes||[u.historicalHouseholdVillageCode]],r);
  claims.push(...r[7]);
  for(const k of ['originalReportingNameAsStored','verifiedHistoricalReportingScope','referenceMemberNames','historicalHouseholdVillageCode','historicalHouseholdMemberCodes','unitType']){if(Object.hasOwn(v,k))b[k]=v[k];else delete b[k];}
 }
 eq(claims.length,22);eq(new Set(claims).size,22);eq(base,old); // all numeric/identity/source data and original keys must be byte-semantically the old release
 const oldResult=reconcile(old);eq(oldResult.issues,[]);ok(oldResult.checks>0);
 eq(C.validate(s),[]);const g=read('assets/village-geography.json'),f=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),plan=C.shardGeometrySelection(g,s);
 eq(plan.status,'historical_reference');eq(plan.version,p.version);eq(plan.exactElectionDayBoundary,false);eq(C.shardReferenceMatches(s,f).size,1);eq(C.shardCombinedReferences(s,f).size,6);
 return {checks:oldResult.checks,scopeChecks,issues:[]};
}
module.exports={audit};
