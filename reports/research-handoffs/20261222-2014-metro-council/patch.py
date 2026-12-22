from pathlib import Path
import os
import json
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;reg=json.load(open(src/'registry-pins.json'))
c=root/'history-village-core.js';s=c.read_text();marker='const township2014Reference='
part='const metro2014CouncilReference=Object.freeze('+json.dumps(reg['scopes'],ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedMetro2014CouncilReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=metro2014CouncilReference[s?.countyCode+'-'+s?.ballot];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='council'||!['regional','plains','mountain'].includes(s.ballot)||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-metro-council-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-council:'+s.county+':'+s.ballot+':第'+Number(u.districtCode)+'选举区'||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')&&s.candidates.some(x=>x.id===id&&x.contestId===u.contestId)))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':'+u.districtCode+':'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function metro2014CouncilPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedMetro2014CouncilReference(s))return pending;
 const a=s.historicalReferenceScope,c=metro2014CouncilReference[s.countyCode+'-'+s.ballot],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='COMBINED_HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function metro2014CouncilMatches(s,features){
 const out=new Map();if(!checkedMetro2014CouncilReference(s))return out;features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('COMBINED_HASH',reg['combinedHash'])
assert marker in s;s=s.replace(marker,part+'\n'+marker,1).replace('function shardGeometrySelection(registry,s){',"function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version==='atlas-10309-metro-council-corroborated')return metro2014CouncilPlan(registry,s);").replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version==='atlas-10309-metro-council-corroborated')return metro2014CouncilMatches(s,features);");c.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();marker=" if(s.year===2014&&s.office==='township'&&s.ballot==='regional'){"
branch='''
 if(s.year===2014&&s.office==='council'&&['63000','65000','68000','66000','67000','64000'].includes(s.countyCode)&&['regional','plains','mountain'].includes(s.ballot)){
  const proof=read('reports/research-handoffs/20261222-2014-metro-council/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.countyCode+'-'+s.ballot];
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
'''
assert marker in s;i=s.index(marker);s=s[:i]+branch+s[i:];p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-10309-township-corroborated','atlas-10309-mountain-chief-corroborated'","'atlas-10309-metro-council-corroborated','atlas-10309-township-corroborated','atlas-10309-mountain-chief-corroborated'").replace('2014-(?:mayor|township)-regional\\/','2014-(?:mayor|township|council)-(?:regional|plains|mountain)\\/');p.write_text(s)
for p in ['history-loader.js','history-villages.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 q=root/p;q.write_text(q.read_text().replace('20261222-2014-ordinary-township-v1','20261222-2014-metro-council-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("'2014-township-regional':3187,","'2014-township-regional':3187,'2014-council-regional':4211,'2014-council-plains':4211,'2014-council-mountain':4211,").replace('[108911,47]','[121544,47]');p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,33)','a.equal(v.length,34)'))
