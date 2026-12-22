from pathlib import Path
import json,hashlib,gzip,collections as C
src=Path(__file__).parent;out=src/'candidate';root=Path('/tmp/isl2008/main');load=lambda p:json.loads(Path(p).read_text())
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
M=load(root/'assets/village-elections/manifest.json');G=load(root/'assets/village-geography.json');d=load(out/'manifest-additions.json');pin=load(out/'registry-pins.json');proof=load(out/'geometry-registry-proof.json');v='atlas-segis-201101-2008-national-corroborated'
assert not any(x['year']==2008 for x in M['datasets'])
M['datasets']+=d;write(root/'assets/village-elections/manifest.json',M)
prior=next(x for x in G['versions'] if x['version']=='atlas-segis-201101-2009-county-mayor-corroborated')
counties=proof['renderFiles'];hashes={c:counties[c]['sha256'] for c in counties}
combined=hashlib.sha256(''.join(hashes[c] for c in sorted(hashes)).encode()).hexdigest()
version=dict(version=v,date='2011-01-01',datePrecision='month',displayDate='2011-01（2008年大选历史参考，投票日之后）',available=True,status='historical_reference',electionScope={'2008-03-22':{'president':['regional']},'2008-01-12':{'legislative':['regional','party','plains','mountain']}},countyFiles={c:counties[c]['file'] for c in counties},sha256=combined,sha256Basis='sha256(concatenated lowercase SHA-256 of render files sorted by county code)',renderSHA256ByCounty=hashes,source=prior['source'],attribution=prior['attribution'],exactElectionDayBoundary=False,notes='SEGIS 10012历史村里图层（2011-01）；CEC当届镇码、原名、2010改制前后官方逐里代码对照；官方SEGIS 2008M01至2011M01变更乡镇排除。2011图为投票日之后的历史参考，非2008法定边界。')
assert not any(x['version']==v for x in G['versions']);G['versions'].append(version);(root/'assets/village-geography.json').write_text(json.dumps(G,ensure_ascii=False,indent=2)+'\n')
scope={}
for ds in d:
 for e in ds['counties']:
  s=load(root/e['file']);key=f"{s['office']}-{s['ballot']}-{s['countyCode']}";m=s['historicalReferenceScope']['unitCodes']
  scope[key]={u['id']:[u['nameOfficial'],u['townCode'],u['town'],u['unitType'],u['districtCode'],u['originalReportingKey'],m.get(u['id'])] for u in s['units']}
report=root/'reports/research-handoffs/20261222-2008-national';report.mkdir(parents=True,exist_ok=True)
(report/'scope-index.json.gz').write_bytes(gzip.compress(json.dumps(scope,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
write(report/'registry-pins.json',pin);write(report/'summary.json',load(out/'scope-summary.json'));write(report/'geometry-proof.json',proof)
p=root/'history-village-core.js';s=p.read_text();anchor='function shardGeometrySelection(registry,s){'
patch="""const national2008Reference=Object.freeze(%PINS%);
const national2008Version='%VERSION%';
function checkedNational2008(s){
 const a=s?.historicalReferenceScope,c=national2008Reference[s?.office+'-'+s?.ballot+'-'+s?.countyCode],m=a?.unitCodes;
 if(!c||s.year!==2008||s.electionDate!==(s.office==='president'?'2008-03-22':'2008-01-12')||s.nature!=='regular'||s.county!==c.county||s.mapRenderable!==false||a?.version!==national2008Version||a.date!=='2011-01-01'||s.units?.length!==c.rows||!m||Object.keys(m).length!==c.n||new Set(Object.values(m)).size!==c.n)return false;
 return s.units.every(u=>u.county===s.county&&u.countyCode===s.countyCode&&u.sourceCode===null&&u.originalReportingKey===u.id&&(!Object.hasOwn(m,u.id)||u.unitType==='village'));
}
function national2008Plan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedNational2008(s)||!s.historicalReferenceScope?.unitCodes||!Object.keys(s.historicalReferenceScope.unitCodes).length)return pending;
 const c=national2008Reference[s.office+'-'+s.ballot+'-'+s.countyCode],a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.available===true&&q.status==='historical_reference'&&q.exactElectionDayBoundary===false);
 if(!v||v.sha256!=='%HASH%'||v.countyFiles?.[s.countyCode]!==c.file||v.renderSHA256ByCounty?.[s.countyCode]!==c.hash)return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[c.file],source:v.source,sha256:c.hash,attribution:v.attribution,exactElectionDayBoundary:false};
}
function national2008Matches(s,features){
 const out=new Map();if(!checkedNational2008(s))return out;
 const byId=new Map();for(const f of features)byId.set(f.id,byId.has(f.id)?null:f);
 for(const u of s.units){const x=byId.get(s.historicalReferenceScope.unitCodes[u.id]);if(u.unitType==='village'&&x&&x.county===s.county&&x.townId===u.townCode&&x.town===u.town&&x.nameOfficial===u.nameOfficial&&x.d)out.set(u.id,x);}
 return out;
}
""".replace('%PINS%',json.dumps(pin,ensure_ascii=False,separators=(',',':'))).replace('%VERSION%',v).replace('%HASH%',combined)
assert s.count(anchor)==1;s=s.replace(anchor,patch+anchor+f"\n if(s?.historicalReferenceScope?.version===national2008Version)return national2008Plan(registry,s);")
s=s.replace('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope?.version===national2008Version)return national2008Matches(s,features);');p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text();anchor=" if(s.year===2009&&s.office==='council'"
i=s.index(anchor)
block=""" if(s.year===2008&&s.electionDate===(s.office==='president'?'2008-03-22':'2008-01-12')&&['president','legislative'].includes(s.office)){
  const proof=read('reports/research-handoffs/20261222-2008-national/scope-index.json.gz',p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))))[s.office+'-'+s.ballot+'-'+s.countyCode];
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
     const rows=s.units.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='district'&&Number(a.district.match(/第(\\d+)选区/)?.[1])===Number(d));
     record(c+':'+d,rows,ps(q.district[c]?.[String(Number(d))]),tally(f));
    }
    for(const town of towns){
     const rows=s.units.filter(u=>u.town===town);record(town,rows,ps(q.town[c]?.[town]),null);
     for(const d of [...new Set(rows.map(u=>u.districtCode))]){
      const rs=rows.filter(u=>u.districtCode===d),f=own.filter(a=>a.level==='town'&&a.town===town&&Number(a.district.match(/第(\\d+)选区/)?.[1])===Number(d));
      const expected=tally(f),actual={};for(const u of rs)for(const [id,n] of u.votes){const no=candidates.get(id);actual[no]=(actual[no]||0)+n}
      for(const n of new Set([...Object.keys(expected),...Object.keys(actual)])){if(expected[n]===actual[n])checks++;else issues.push({scope:town+':'+d,field:'vote:'+n,expected:expected[n],actual:actual[n],state:'conflict'});}
     }
    }
   }else for(const town of towns)record(town,s.units.filter(u=>u.town===town),ps(q.town[c]?.[town]),tally(own.filter(a=>a.level==='town'&&a.town===town)));
  }
  return {checks,issues};
 }
"""
p.write_text(s[:i]+block+s[i:])
old='20261222-2012-national-v1';new='20261222-2008-national-v1'
for file in ['history-villages.js','history-loader.js','index.html','map-v60.html','tests/yunlin-village-assets-version.test.cjs']:
 p=root/file;s=p.read_text();assert old in s;s=s.replace(old,new)
 if file=='history-villages.js':s=s.replace('|2012-', '|2008-(?:president|legislative)-(?:regional|party|plains|mountain)\\/|2012-')
 p.write_text(s)
print('integrated',len(d),len(scope),combined)
