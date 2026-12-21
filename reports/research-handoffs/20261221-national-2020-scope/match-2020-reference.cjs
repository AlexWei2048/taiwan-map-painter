'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [src,dir,opencc,out]=process.argv.slice(2);if(!out)throw Error('usage: match-2020-reference.cjs SCOPE_JSON VILLAGE_DIRECTORY ABS_OPENCC OUTPUT');
const O=require(opencc).Converter({from:'t',to:'cn'}),norm=x=>O(String(x??'')).replace(/\s+/g,'');
const scope=JSON.parse(fs.readFileSync(src));
assert.equal(scope.geometryVerified,false);assert.equal(scope.districts.length,73);
const byCode=Map.groupBy(scope.districts,x=>x.siteDistrictId.split('-')[0]);assert.equal(byCode.size,22);
const counties=[],details=[];
for(const [code,ns] of byCode){
 const blob=fs.readFileSync(path.join(dir,code+'.json'));
 const rows=JSON.parse(blob);
 const ids=new Set(rows.map(x=>x.id));assert.equal(ids.size,rows.length);
 assert.ok(rows.every(x=>norm(x.county)===ns[0].countySite&&x.d&&x.townId&&x.id));
 const local=Map.groupBy(rows,x=>norm(x.town)),keys=Map.groupBy(rows,x=>norm(x.town)+'|'+norm(x.nameOfficial??x.name));
 const used=new Map(),unmatched=[];
 for(const s of ns){
   const found=[];
   if(s.wholeCounty){ for(const r of rows)found.push(r.id); }
   else for(const town of s.wholeMunicipalities){
    const here=local.get(norm(town));if(!here)unmatched.push([s.siteDistrictId,town,'whole-municipality']);else for(const r of here)found.push(r.id);
   }
   if(s.splitMunicipality){const y=s.splitMunicipality;for(const place of y.villages){
    const matches=keys.get(norm(y.parent)+'|'+norm(place))??[];
    if(matches.length===1)found.push(matches[0].id);else unmatched.push([s.siteDistrictId,y.parent,place,matches.length]);
   }}
   for(const id of found){if(!used.has(id))used.set(id,[]);used.get(id).push(s.siteDistrictId);}
   details.push({districtId:s.siteDistrictId,count:found.length,ids:found.sort()});
 }
 const unassigned=rows.filter(x=>!used.has(x.id)).map(x=>[x.id,x.town,x.nameOfficial??x.name]);
 const ambiguous=[...used].filter(([,v])=>v.length!==1);
 counties.push({code,county:ns[0].countySite,shapes:rows.length,matchedUnique:used.size,inputSha256:crypto.createHash('sha256').update(blob).digest('hex'),unmatched,unassigned,ambiguous,completeReferenceAssociation:!unmatched.length&&!unassigned.length&&!ambiguous.length});
}
const result={schemaVersion:1,geometryVerified:false,referenceDate:'2019-11-21',electionDate:'2020-01-11',method:'Exact district-year announced names after repository normalization, constrained by county and parent town. No inferred reassignment.',completeCounties:counties.filter(x=>x.completeReferenceAssociation).length,distinctMatched:counties.reduce((n,c)=>n+c.matchedUnique,0),totalInputShapes:counties.reduce((n,c)=>n+c.shapes,0),counties,details};
fs.writeFileSync(out,JSON.stringify(result)+'\n');
console.log(result.completeCounties,result.totalInputShapes,result.distinctMatched,counties.filter(x=>!x.completeReferenceAssociation).map(x=>[x.county,x.unmatched,x.unassigned,x.ambiguous]));
