from pathlib import Path
import json
src=Path(__file__).parent;a=json.load(open(src/'scope-index.json'));g=json.load(open('assets/village-geography.json'));sums=json.load(open(src/'summary.json'));scope={}
for k,rows in a.items():
 y,c=k.split('-');q=sums[k];v=next(x for x in g['versions'] if x['version']==q['version'])
 scope[k]={'rows':rows,'version':v['version'],'date':v['date'],'hash':v['renderSHA256ByCounty'][c],'file':v['countyFiles'][c],'combinedHash':v['sha256'],'electionDate':{'2014':'2014-11-29','2022':'2022-11-26','2026':'2026-11-28'}[y]}
p=Path('history-village-core.js');s=p.read_text();part='const nextMountainChiefReferences=Object.freeze('+json.dumps(scope,ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedNextMountainChiefReference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=nextMountainChiefReferences[s?.year+'-'+s?.countyCode];
 if(!c||s.electionDate!==c.electionDate||s.nature!=='regular'||s.office!=='township'||s.ballot!=='mountain'||s.mapRenderable!==false||a?.version!==c.version||a.date!==c.date||!m||Array.isArray(m))return false;
 const n=Object.keys(c.rows).length;
 return s.units?.length===n&&new Set(s.units.map(u=>u.id)).size===n&&Object.keys(m).length===n&&new Set(Object.values(m)).size===n&&s.units.every(u=>{
  const r=c.rows[u.id];
  return r&&u.unitType==='village'&&u.countyCode===s.countyCode&&u.county===s.county&&u.nameOfficial===r[0]&&u.townCode===r[1]&&u.contestId===r[2]&&m[u.id]===r[3]&&u.sourceCode?.slice(0,8)+u.sourceCode?.slice(-3)===r[3]&&u.votes.every(([id])=>s.candidates.some(a=>a.id===id&&a.contestId===r[2]));
 });
}
function nextMountainChiefPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedNextMountainChiefReference(s))return pending;
 const c=nextMountainChiefReferences[s.year+'-'+s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!==c.combinedHash||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function nextMountainChiefMatches(s,features){
 const out=new Map();if(!checkedNextMountainChiefReference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''
s=s.replace('const mountainChief2018Reference=',part+'\nconst mountainChief2018Reference=',1).replace('function shardGeometrySelection(registry,s){',"function shardGeometrySelection(registry,s){\n if(['atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(s?.historicalReferenceScope?.version))return nextMountainChiefPlan(registry,s);").replace('function shardReferenceMatches(s,features){',"function shardReferenceMatches(s,features){\n if(['atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(s?.historicalReferenceScope?.version))return nextMountainChiefMatches(s,features);");p.write_text(s)
p=Path('scripts/village-reconciliation.cjs');s=p.read_text();marker=' if(s.year===2016&&s.electionDate'
branch='''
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
'''
i=s.index(marker);s=s[:i]+branch+s[i:];p.write_text(s)
p=Path('history-villages.js');s=p.read_text().replace("office==='township'&&context.year===2018","office==='township'&&[2014,2018,2022,2026].includes(context.year)").replace("'atlas-10309-fifteen-county-mayor-corroborated'].includes(shard.historicalReferenceScope?.version)","'atlas-10309-fifteen-county-mayor-corroborated','atlas-10309-mountain-chief-corroborated','atlas-111-mountain-chief-corroborated','nlsc-2026-mountain-chief-corroborated'].includes(shard.historicalReferenceScope?.version)")
# Only when requested regional township has no matching unit, use exact actual mountain ballot data in same county and town.
s=s.replace("const m=await getManifest(),d=m.datasets.find(x=>x.office===office&&x.year===Number(year)&&x.ballot===ballot),entry=d?.counties.find(c=>c.name===county);\n if(!entry)return null;\n const data=await shard(entry),units=data.units.filter(u=>u.town===town);\n if(!units.length)return null;","const m=await getManifest(),d=m.datasets.find(x=>x.office===office&&x.year===Number(year)&&x.ballot===ballot),entry=d?.counties.find(c=>c.name===county);\n let units=entry?(await shard(entry)).units.filter(u=>u.town===town):[];\n if(!units.length&&office==='township'&&ballot==='regional'){const alt=m.datasets.find(x=>x.office===office&&x.year===Number(year)&&x.ballot==='mountain')?.counties.find(c=>c.name===county);if(alt){units=(await shard(alt)).units.filter(u=>u.town===town);if(units.length)ballot='mountain';}}\n if(!units.length)return null;")
p.write_text(s)
for p in map(Path,['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']):
 p.write_text(p.read_text().replace('20261222-2014-fifteen-county-mayor-v1','20261222-mountain-chief-three-years-v1'))
p=Path('tests/village-all-ballots.test.cjs');p.write_text(p.read_text().replace("assert.deepEqual(ids('township',2022),[]);","assert.deepEqual(ids('township',2022),['regional','mountain']);assert.deepEqual(ids('township',2026),['regional','mountain']);"))
p=Path('tests/history-dated-village-map.test.cjs');s=p.read_text().replace("'2014-mayor-regional':7759,","'2014-mayor-regional':7759,'2014-township-mountain':37,'2022-township-mountain':37,'2026-township-mountain':38,").replace('[105612,47]','[105724,47]');s=s.replace("filter(v=>!v.version.startsWith('atlas-'))","filter(v=>!v.version.startsWith('atlas-')&&v.version!=='nlsc-2026-mountain-chief-corroborated')").replace("if(!plan.version?.startsWith('atlas-'))","if(!plan.version?.startsWith('atlas-')&&plan.version!=='nlsc-2026-mountain-chief-corroborated')");p.write_text(s)
p=Path('tests/history-east-coast-village-reference.test.cjs');p.write_text(p.read_text().replace('a.equal(v.length,29)','a.equal(v.length,32)'))
