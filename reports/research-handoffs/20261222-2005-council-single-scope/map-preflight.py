import json,collections as C
from pathlib import Path
R=Path('/tmp/islnext/main');d=json.load(open('/tmp/isl2005single/preflight.json'));M=json.load(open(R/'assets/village-elections/manifest.json'));index=C.defaultdict(list)
for ds in ['2005-mayor-regional','2005-township-regional']:
 for c in next(x for x in M['datasets']if x['id']==ds)['counties']:
  s=json.load(open(R/c['file']));g=C.defaultdict(list)
  for u in s['units']:
   a=u.get('archiveReportingKey') or u['id'];k=a.split(':')
   if len(k)==5 and k[2]=='00':g[(k[0],k[1],k[3])].append((k[4],u))
  for tc,us in g.items():
   codes=[a for a,u in us];m=s.get('historicalReferenceScope',{}).get('unitCodes',{})
   if len(set(codes))!=len(codes):continue
   if len({u['townCode']for a,u in us})!=1:continue
   index[tc].append(dict(source=ds,county=s['county'],countyCode=s['countyCode'],townCode=us[0][1]['townCode'],townOfficial=us[0][1]['townOfficial'],names={a:[u['nameOfficial'],m.get(u['id'])]for a,u in us}))
g=C.defaultdict(list)
for t in d['good']:g[tuple(t['code'][i]for i in (0,1,3))].append(t)
maps={};held={};reused=C.Counter();scopes={}
for tc,ts in g.items():
 codes=[u['key'][4]for t in ts for u in t['units']];names={u['key'][4]:u['nameOfficial']for t in ts for u in t['units']}
 candidates=[p for p in index.get(tc,[])if all(p['county']==t['county']and p['townOfficial']==t['townOfficial']for t in ts)]
 exact=[p for p in candidates if set(codes)==set(p['names'])and len(set(codes))==len(codes)and all(p['names'][a][0]==names[a]for a in codes)]
 # Town canonical code can be used from matching same-election official archive town keys
 # even if no legally dated village polygon is available.
 canonical={(p['countyCode'],p['townCode'])for p in candidates}
 if len(canonical)==1:scopes['|'.join(tc)]=list(next(iter(canonical)))
 elif candidates and all(p['townCode'].startswith('source:')for p in candidates):
  q=[p for p in candidates if p['source']=='2005-mayor-regional'];assert len(q)==1;scopes['|'.join(tc)]=[q[0]['countyCode'],q[0]['townCode']]
 if not exact:held['|'.join(tc)]='same-day complete village code/name roster not closed';continue
 for t in ts:
  for u in t['units']:
   n=u['key'][4];m={p['names'][n][1]for p in exact if p['names'][n][1]}
   if len(m)!=1:continue
   code=next(iter(m));assert any(code.startswith(p['townCode'])for p in exact);maps['|'.join(u['key'])]=code;reused[[p['source']for p in exact if p['names'][n][1]==code][0]]+=1
assert len(set(maps.values()))==len(maps)
print('maps',len(maps),'source',reused,'held',len(held),'canonical town codes',len(scopes),flush=True)
json.dump(dict(maps=maps,held=held,scopes=scopes),open('/tmp/isl2005single/map-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
