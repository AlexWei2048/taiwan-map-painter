from pathlib import Path
import json
v=next(x for x in json.load(open('assets/village-geography.json'))['versions'] if x['version']=='atlas-10711-mountain-chief-corroborated')
a=json.load(open('/tmp/isl1253/sources/mountain-chief-2018/scope-index.json'))
scope={c:dict(rows=rows,file=v['countyFiles'][c],hash=v['renderSHA256ByCounty'][c]) for c,rows in a.items()}
p=Path('history-village-core.js');s=p.read_text()
part='const mountainChief2018Reference=Object.freeze('+json.dumps(scope,ensure_ascii=False,separators=(',',':'))+');\n'
part+='''
function checkedMountainChief2018Reference(s){
 const a=s?.historicalReferenceScope,m=a?.unitCodes,c=mountainChief2018Reference[s?.countyCode];
 if(!c||s.year!==2018||s.electionDate!=='2018-11-24'||s.nature!=='regular'||s.office!=='township'||s.ballot!=='mountain'||s.mapRenderable!==false||a?.version!=='atlas-10711-mountain-chief-corroborated'||a.date!=='2018-11-30'||!m||Array.isArray(m))return false;
 const n=Object.keys(c.rows).length;
 return s.units?.length===n&&new Set(s.units.map(u=>u.id)).size===n&&Object.keys(m).length===n&&new Set(Object.values(m)).size===n&&s.units.every(u=>{
  const r=c.rows[u.id];
  return r&&u.unitType==='village'&&u.countyCode===s.countyCode&&u.county===s.county&&u.nameOfficial===r[0]&&u.townCode===r[1]&&u.contestId===r[2]&&m[u.id]===r[3]&&u.sourceCode?.slice(0,8)+u.sourceCode?.slice(-3)===r[3]&&u.votes.every(([id])=>id.startsWith(r[2]+':'));
 });
}
function mountainChief2018Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedMountainChief2018Reference(s))return pending;
 const c=mountainChief2018Reference[s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(x=>x.version===a.version&&x.date===a.date&&x.available===true&&x.status==='historical_reference'&&x.exactElectionDayBoundary===false);
 if(!v||v.countyFiles?.[s.countyCode]!==c.file||v.sha256!=='HASH'||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function mountainChief2018Matches(s,features){
 const out=new Map();if(!checkedMountainChief2018Reference(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(x&&x.county===s.county&&x.townId===u.townCode&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
'''.replace('HASH',v['sha256'])
s=s.replace('const finalFour2018References=',part+'\nconst finalFour2018References=')
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Plan"," if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Plan(registry,s);\n if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Plan")
s=s.replace(" if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Matches"," if(s?.historicalReferenceScope?.version==='atlas-10711-mountain-chief-corroborated')return mountainChief2018Matches(s,features);\n if(s?.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated')return finalFour2018Matches")
p.write_text(s)
p=Path('scripts/village-reconciliation.cjs');s=p.read_text();marker=' const finalFour2018='
branch='''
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
'''
assert marker in s;s=s.replace(marker,branch+marker);p.write_text(s)
p=Path('history-villages.js');s=p.read_text();s=s.replace("function ballotOptions(office=context.office){if(office==='council')","function ballotOptions(office=context.office){if(office==='township'&&context.year===2018)return [['regional','乡镇市长'],['mountain','山地少数民族区长']];if(office==='council')")
s=s.replace("township:'乡镇市区长'","township:d.ballot==='mountain'?'山地少数民族区长':'乡镇市区长'")
s=s.replace("if(shard.historicalReferenceScope?.version==='atlas-10711-final-four-corroborated'){","if(['atlas-10711-final-four-corroborated','atlas-10711-mountain-chief-corroborated'].includes(shard.historicalReferenceScope?.version)){")
p.write_text(s)
p=Path('history-2022.js');s=p.read_text();old="(allCouncil()?f.electorate:electorate):'regional';";new="(allCouncil()?f.electorate:electorate):kind==='township'&&rows.length&&rows.every(r=>r.electorate==='mountain')?'mountain':'regional';";assert old in s;s=s.replace(old,new,1);p.write_text(s)
p=Path('tests/village-all-ballots.test.cjs');s=p.read_text().replace("assert.deepEqual(ids('mayor',2026),[]);","assert.deepEqual(ids('mayor',2026),[]);assert.deepEqual(ids('township',2018),['regional','mountain']);assert.deepEqual(ids('township',2022),[]);").replace("assert.equal(scope('mayor',2026).effectiveBallot(),'regional');","assert.equal(scope('mayor',2026).effectiveBallot(),'regional');assert.equal(scope('township',2018,[],'mountain').effectiveBallot(),'mountain');assert.equal(scope('township',2018).effectiveBallot(),'regional');");p.write_text(s)
# Match version changes exactly for cache invalidation.
for p in map(Path,['index.html','map-v60.html','history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']):
 s=p.read_text().replace('20261222-2018-final-four-v1','20261222-2018-mountain-chief-v1');p.write_text(s)
# Add isolated map count and date to existing global invariant tests.
p=Path('tests/history-dated-village-map.test.cjs');s=p.read_text().replace("plan.date<=s.electionDate||","plan.date<=s.electionDate||(plan.version==='atlas-10711-mountain-chief-corroborated'&&s.office==='township'&&s.ballot==='mountain'&&plan.date==='2018-11-30'&&s.electionDate==='2018-11-24')||",1).replace("'2018-township-regional':3185,","'2018-township-regional':3185,'2018-township-mountain':37,").replace('[97992,47]','[98029,47]');p.write_text(s)
p=Path('tests/history-east-coast-village-reference.test.cjs');p.write_text(p.read_text().replace('a.equal(v.length,26)','a.equal(v.length,27)'))
