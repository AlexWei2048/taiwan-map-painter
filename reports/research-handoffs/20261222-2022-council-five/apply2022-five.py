import collections as C,json,sys
from pathlib import Path
root,src=map(Path,sys.argv[1:3]);get=lambda p:json.loads(p.read_text())
def put(p,d):p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
by=get(src/'scope.json');refs=get(src/'reference.json')
p=root/'assets/village-elections/manifest.json';m=get(p)
counts={}
hist=get(root/'assets/history-2022.json')
for b in ('regional','plains','mountain'):
 key='2022-council-'+b;assert not any(d['id']==key for d in m['datasets'])
 ds=dict(id=key,year=2022,nature='regular',office='council',ballot=b,electionDate='2022-11-26',counties=[],unitCount=0,candidateVoteCells=0,parentChecks=0,coverage=dict(includedCounties=5,scope='宜兰县、新竹县、南投县、台东县、花莲县；按该票种原表保留真零值，其他适用县市待核。参考底图为 2022-11-18 历史版本，非投票日法定边界。'))
 for c in ('10002','10004','10008','10014','10015'):
  s=get(src/f'{b}-{c}.json');z=by[f'{b}-{c}'];expected=refs['matches'][f'{b}-{c}']['matched'];assert expected==len(s['units'])
  counts[b,c]=expected
  f=root/f'assets/village-elections/{key}/{c}.json';f.parent.mkdir(parents=True,exist_ok=True);assert not f.exists();put(f,s)
  kinds=C.Counter(u['unitType'] for u in s['units'])
  ds['counties'].append(dict(code=c,name=s['county'],file=str(f.relative_to(root)),units=z['units'],villages=kinds['village'],combined=kinds['combined'],unresolved=kinds['unresolved'],towns=len({u['townCode'] for u in s['units']})))
  ds['unitCount']+=z['units'];ds['candidateVoteCells']+=z['votes'];ds['parentChecks']+=z['controls']
 m['datasets'].append(ds)
put(p,m)
p=root/'history-village-core.js';s=p.read_text()
a='function shardGeometrySelection(registry,s){'
b='const council2022FirstCounts=Object.freeze('+json.dumps({b+'-'+c:n for (b,c),n in counts.items()},separators=(',',':'))+');\n'
b+='const council2022FirstAliases=Object.freeze('+json.dumps(refs['aliases'],ensure_ascii=False,separators=(',',':'))+');\n'
b+="""function checkedCouncil2022Reference(s){
 const a=s?.historicalReferenceScope,c=s?.candidates;
 const n=council2022FirstCounts[s?.ballot+'-'+s?.countyCode];
 return s?.office==='council'&&s?.year===2022&&s.electionDate==='2022-11-26'&&s.nature==='regular'&&s.mapRenderable===false&&
  Number.isInteger(n)&&a?.version==='atlas-111-local-2022'&&a.date==='2022-11-18'&&a.unitCodes&&!Array.isArray(a.unitCodes)&&
  Object.keys(a.unitCodes).length===n&&s.units?.length===n&&Array.isArray(c)&&c.length>0&&new Set(c.map(x=>x.id)).size===c.length&&
  c.every(x=>typeof x.id==='string'&&x.id===x.candidacyRef&&/^cand-[a-z0-9]+$/.test(x.id)&&/^2022-council:[a-z0-9]+$/.test(x.contestId)&&x.listBallot===false);
}
function council2022FirstPlan(registry,s){
 const pending={status:'boundary_pending',version:null,date:null,files:[]};
 if(!checkedCouncil2022Reference(s))return pending;
 const a=s.historicalReferenceScope,v=registry.versions?.find(q=>q.version===a.version&&q.date===a.date&&q.status==='historical_reference'&&q.available===true&&q.exactElectionDayBoundary===false);
 const expected='assets/village-history/'+a.date+'/'+s.countyCode+'.json';
 if(!v||v.sha256!=='8d56188e62c77076356c77e7a1c3cc5aed20b19521ffed7ebc4a94468f916d02'||v.countyFiles?.[s.countyCode]!==expected||!/^[0-9a-f]{64}$/.test(v.renderSHA256ByCounty?.[s.countyCode]||''))return pending;
 return {status:'historical_reference',version:v.version,date:v.date,displayDate:v.displayDate,files:[expected],source:v.source,sha256:v.renderSHA256ByCounty[s.countyCode],attribution:v.attribution,exactElectionDayBoundary:false};
}
function council2022FirstMatches(s,features){
 const out=new Map(),index=new Map(),uses=new Map();
 if(!checkedCouncil2022Reference(s))return out;
 for(const f of features)index.set(f.id,index.has(f.id)?null:f);
 for(const u of s.units){
  if(u.unitType!=='village'||u.county!==s.county||!s.candidates.some(q=>q.contestId===u.contestId&&q.districtCode===u.districtCode))continue;
  const id=s.historicalReferenceScope.unitCodes[u.id],f=index.get(id),a=council2022FirstAliases[u.id];
  if(!f||!/^[0-9]{11}$/.test(id)||!id.startsWith(u.townCode)||f.townId!==u.townCode||f.county!==s.county||!f.d||
     (f.nameOfficial!==u.nameOfficial&&!(a?.[0]===s.countyCode&&a[1]===id&&a[2]===u.nameOfficial&&a[3]===f.nameOfficial)))continue;
  out.set(u.id,f);uses.set(id,(uses.get(id)||0)+1);
 }
 for(const [id,f] of out)if(uses.get(f.id)!==1)out.delete(id);
 return out;
}
"""
assert s.count(a)==1;s=s.replace(a,b+a)
a="if(s?.historicalReferenceScope)return s.year===2016?party2016Plan(registry,s):central2020Plan(registry,s);"
assert s.count(a)==1;s=s.replace(a,"if(s?.historicalReferenceScope)return s.year===2016?party2016Plan(registry,s):s.year===2022?council2022FirstPlan(registry,s):central2020Plan(registry,s);")
a="if(s?.historicalReferenceScope)return s.year===2016?party2016Matches(s,features):central2020Matches(s,features);"
assert s.count(a)==1;s=s.replace(a,"if(s?.historicalReferenceScope)return s.year===2016?party2016Matches(s,features):s.year===2022?council2022FirstMatches(s,features):central2020Matches(s,features);")
p.write_text(s)
p=root/'scripts/village-reconciliation.cjs';s=p.read_text()
a="||s.year===2022&&s.office==='township';"
assert s.count(a)==1;s=s.replace(a,"||s.year===2022&&['township','council'].includes(s.office);")
a="   const split=parent.rows.filter(r=>r.level==='town'&&official.has(r.candidateId)).map(r=>({...r,town:towns.get(r.town)||r.town}));"
assert s.count(a)==1;s=s.replace(a,"""   const split=s.year===2022
    ? (read('assets/history-council-town-2022.json',p=>JSON.parse(fs.readFileSync(p))).contests.find(r=>r.contest_id===c.contest_id)?.rows||[]).map(r=>({town:r.town,candidateId:r.candidacy_id,votes:r.votes}))
    : parent.rows.filter(r=>r.level==='town'&&official.has(r.candidateId)).map(r=>({...r,town:towns.get(r.town)||r.town}));""")
a="   if(s.countyCode==='65000'){"
assert s.count(a)==1;s=s.replace(a,"   if(s.year===2026&&s.countyCode==='65000'){")
p.write_text(s)
for f in ['index.html','map-v60.html','history-loader.js','history-villages.js','tests/yunlin-village-assets-version.test.cjs']:
 p=root/f; s=p.read_text();assert '20261222-indigenous-2016-tp-tt-v1' in s;p.write_text(s.replace('20261222-indigenous-2016-tp-tt-v1','20261222-2022-council-five-v1'))
p=root/'tests/history-dated-village-map.test.cjs';s=p.read_text()
assert s.count("'2022-mayor-regional':7726,")==1
p.write_text(s.replace("'2022-mayor-regional':7726,","'2022-mayor-regional':7726,'2022-council-regional':1004,'2022-council-plains':1004,'2022-council-mountain':1004,").replace('[44470,23]','[47482,23]'))
