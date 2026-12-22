from pathlib import Path
import os
import json
root=Path(os.environ['ISLAND_ROOT']);src=Path(__file__).parent;registry=json.load(open(src/'registry-pins.json'))
c=root/'history-village-core.js';s=c.read_text();marker='const county2014MayorReference='
part='const township2014Reference=Object.freeze('+json.dumps(registry['counties'],ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedTownship2014Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=township2014Reference[s?.countyCode];
 if(!c||s.year!==2014||s.electionDate!=='2014-11-29'||s.nature!=='regular'||s.office!=='township'||s.ballot!=='regional'||s.county!==c.county||s.mapRenderable!==false||a?.version!=='atlas-10309-township-corroborated'||a.date!=='2014-07-01'||!m||Array.isArray(m))return false;
 if(s.units?.length!==c.rows||new Set(s.units.map(u=>u.id)).size!==c.rows||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>{
  if(u.county!==s.county||u.countyCode!==s.countyCode||u.contestId!=='2014-township:'+s.county+':regional:'+u.town||!u.votes?.every(([id])=>id.startsWith(u.contestId+':')&&s.candidates.some(x=>x.id===id&&x.contestId===u.contestId)))return false;
  if(u.unitType==='combined')return c.combined[u.id]?.[0]===u.nameOfficial&&c.combined[u.id]?.[1]===u.townCode&&u.sourceCode===null&&!Object.hasOwn(m,u.id);
  return u.unitType==='village'&&new RegExp('^'+s.countyCode+'[0-9]{7}$').test(u.sourceCode)&&u.id===s.countyCode.slice(0,2)+':'+s.countyCode.slice(2)+':00:'+u.townCode.slice(-3)+':'+u.sourceCode.slice(-4)&&u.sourceCode.startsWith(u.townCode)&&(c.held.includes(u.id)?!Object.hasOwn(m,u.id):m[u.id]===u.sourceCode.slice(0,8)+u.sourceCode.slice(-3));
 });
}
function township2014Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};if(!checkedTownship2014Reference(s))return pending;
 const a=s.historicalReferenceScope,c=township2014Reference[s.countyCode],v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='COMBINED_HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function township2014Matches(s,features){
 const out=new Map();if(!checkedTownship2014Reference(s))return out;
 features=usableVillageFeatures(s,features);
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('COMBINED_HASH',registry['combinedHash'])
assert marker in s;s=s.replace(marker,part+'\n'+marker,1).replace('function shardGeometrySelection(registry,s){','function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope?.version===\'atlas-10309-township-corroborated\')return township2014Plan(registry,s);').replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===\'atlas-10309-township-corroborated\')return township2014Matches(s,features);');c.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();marker=' if([2014,2022,2026].includes(s.year)&&s.office==='
branch='''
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
'''
assert marker in s;i=s.index(marker);s=s[:i]+branch+s[i:];p.write_text(s)
p=root/'history-villages.js';s=p.read_text().replace("'atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated'","'atlas-10309-township-corroborated','atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated'").replace('2018-|2014-mayor-regional\\/','2018-|2014-(?:mayor|township)-regional\\/');p.write_text(s)
for p in ['history-loader.js','history-villages.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 q=root/p;q.write_text(q.read_text().replace('20261222-mountain-chief-three-years-v1','20261222-2014-ordinary-township-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text().replace("'2014-township-mountain':37,","'2014-township-mountain':37,'2014-township-regional':3187,").replace('[105724,47]','[108911,47]');p.write_text(s)
p=root/'tests/history-east-coast-village-reference.test.cjs';p.write_text(p.read_text().replace('a.equal(v.length,32)','a.equal(v.length,33)'))
p=root/'tests/village-all-ballots.test.cjs';p.write_text(p.read_text().replace("assert.deepEqual(ids('township',2018)","assert.deepEqual(ids('township',2014),['regional','mountain']);assert.deepEqual(ids('township',2018)"))
