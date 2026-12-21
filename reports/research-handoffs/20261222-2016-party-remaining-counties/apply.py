from pathlib import Path
import collections as C,json,re,sys
root,proof=map(Path,sys.argv[1:3])
rd=lambda p:json.loads(p.read_text())
def put(p,x):
 t=p.with_suffix(p.suffix+'.tmp');t.write_text(x);t.replace(p)
def saved(p,x):put(p,json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
sc=rd(proof/'scope.json')['counties'];tv=rd(proof/'tv-proof-checked.json');geo=rd(proof/'reference-proof.json')
m=root/'assets/village-elections/manifest.json';j=rd(m);d=next(x for x in j['datasets'] if x['id']=='2016-legislative-party')
assert len(sc)==17 and len(d['counties'])==5
sizes={}; aliases={}; totals=C.Counter()
for c,o in sorted(sc.items()):
 assert not o['holds'];rv=geo[c];tx=tv[c]
 assert tx.get('exactAfterDocumentedAlias',tx['exact'])==o['voteCells'] and not tx['conflicts']
 assert rv['version']=='atlas-10412-local-2016' and rv['date']=='2015-10-01' and rv['legal'] is False
 s=rd(proof/(c+'.json'));p=root/f'assets/village-elections/2016-legislative-party/{c}.json';assert not p.exists()
 s['historicalReferenceScope']={'version':rv['version'],'date':rv['date'],'unitCodes':rv['joins']}
 s['verification']['taiwanvotes']={'status':'same_cec_derivative_crosscheck','matched':tx.get('exactAfterDocumentedAlias',tx['exact']),'conflicts':0,'url':tx['url'],'sha256':tx['sha256'],**({'retainedAlias':tx['exactAlias']} if 'exactAlias' in tx else {})}
 saved(p,s)
 sizes[c]=rv['units']
 for a in rv['aliases']:
  assert a[0] not in aliases and a[1].startswith(c)
  aliases[a[0]]=[c,*a[1:]]
 d['counties'].append(dict(code=c,name=s['county'],file=str(p.relative_to(root)),units=o['units'],villages=o['scopeTypes'].get('village',0),combined=o['scopeTypes'].get('combined',0),unresolved=0,towns=len({u['townCode'] for u in s['units']})))
 d['unitCount']+=o['units'];d['candidateVoteCells']+=o['voteCells'];d['parentChecks']+=o['parentChecks']
 totals.update({k:o[k] for k in ['units','voteCells','statistics','parentChecks']})
 totals.update(maps=rv['units'],holds=len(rv['holds']))
d['coverage'].update(includedCounties=22,scope='22 县市原列政党票统计单元可查；参考地图不等于选举日法定边界。')
assert d['unitCount']==7825 and totals['maps']==7238
saved(m,j)
p=root/'history-village-core.js';text=p.read_text()
anchor='function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope)return central2020Plan(registry,s);'
assert text.count(anchor)==1
fun="""const party2016Counts=Object.freeze(%COUNTS%);
const party2016Aliases=Object.freeze(%ALIASES%);
function checkedParty2016(s){
 const a=s?.historicalReferenceScope,cs=s?.candidates;
 return s?.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='party'&&s.mapRenderable===false&&
  Object.hasOwn(party2016Counts,s.countyCode)&&a?.version==='atlas-10412-local-2016'&&a.date==='2015-10-01'&&
  a.unitCodes&&!Array.isArray(a.unitCodes)&&Object.keys(a.unitCodes).length===party2016Counts[s.countyCode]&&
  cs?.length===18&&new Set(cs.map(c=>c.number)).size===18&&cs.every(c=>c.id==='00:000:01:'+c.number&&c.listBallot===true&&c.officialElected===null);
}
function party2016Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedParty2016(s))return pending;
 const a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.status==='historical_reference'&&q.available===true&&q.exactElectionDayBoundary===false);
 const expected='assets/village-history/'+a.date+'/'+s.countyCode+'.json';
 if(!v||v.countyFiles?.[s.countyCode]!==expected||!/^[0-9a-f]{64}$/.test(v.renderSHA256ByCounty?.[s.countyCode]||''))return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[expected],source:v.source,sha256:v.renderSHA256ByCounty[s.countyCode],attribution:v.attribution,exactElectionDayBoundary:false};
}
function party2016Matches(s,features){
 const found=new Map(),byId=new Map(),counts=new Map();
 if(!checkedParty2016(s))return found;
 for(const f of usableVillageFeatures(s,features))byId.set(f.id,byId.has(f.id)?null:f);
 const m=s.historicalReferenceScope.unitCodes;
 for(const u of s.units){
  if(u.unitType!=='village'||!Object.hasOwn(m,u.id))continue;
  const key=m[u.id],f=byId.get(key),a=party2016Aliases[u.id];
  if(!f||!/^[0-9]{11}$/.test(key)||!key.startsWith(u.townCode)||u.county!==s.county||f.county!==s.county||f.townId!==u.townCode||!f.d)continue;
  if(f.nameOfficial!==u.nameOfficial&&!(a?.[0]===s.countyCode&&a[1]===key&&a[2]===u.nameOfficial&&a[3]===f.nameOfficial))continue;
  found.set(u.id,f);counts.set(key,(counts.get(key)||0)+1);
 }
 for(const [id,f] of found)if(counts.get(f.id)!==1)found.delete(id);
 return found;
}
""".replace('%COUNTS%',json.dumps(sizes,separators=(',',':'))).replace('%ALIASES%',json.dumps(aliases,ensure_ascii=False,separators=(',',':')))
text=text.replace(anchor,fun+anchor.replace('return central2020Plan(registry,s);',"return s.year===2016?party2016Plan(registry,s):central2020Plan(registry,s);")).replace("if(s?.historicalReferenceScope)return central2020Matches(s,features);","if(s?.historicalReferenceScope)return s.year===2016?party2016Matches(s,features):central2020Matches(s,features);")
put(p,text)
p=root/'history-villages.js';text=p.read_text()
old="m.path?.endsWith('/elctks.csv')";assert text.count(old)==1
put(p,text.replace(old,"/\\/elctks(?:_T4)?\\.csv$/.test(m.path||'')"))
p=root/'scripts/village-reconciliation.cjs';text=p.read_text()
anchor=" if(s.year===2020&&s.electionDate==='2020-01-11'&&s.office==='legislative'&&['plains','mountain'].includes(s.ballot)"
assert text.count(anchor)==1
block=""" if(s.year===2016&&s.electionDate==='2016-01-16'&&s.office==='legislative'&&s.ballot==='party'&&s.provenance?.some(x=>x.delivery==='official_structured_village_as_published'&&x.sha256==='147cf3cec1180a307ade3c13e5e1ff5af76f658ad59c64a15e30e98938eac51f')){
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
"""
put(p,text.replace(anchor,block+anchor))
old='20261222-indigenous-2020-central-ref-v1';new='20261222-party-2016-all-v1'
for f in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f;text=p.read_text();assert old in text;put(p,text.replace(old,new))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text();tok="'2016-president-regional':7777,"
assert s.count(tok)==1
put(p,s.replace(tok,tok+f"'2016-legislative-party':{totals['maps']},").replace('[17735,23]',f"[{17735+totals['maps']},23]"))
print(dict(totals))
