import json,collections as C
from pathlib import Path
R=Path('/tmp/islnext/main');d=json.load(open('preflight-tv.json'));M=json.load(open(R/'assets/village-elections/manifest.json'));index={}
for c in next(x for x in M['datasets']if x['id']=='2002-township-regional')['counties']:
 s=json.load(open(R/c['file']));g=C.defaultdict(list)
 for u in s['units']:g[u['townCode']].append(u)
 for tc,us in g.items():
  names=[u['nameOfficial']for u in us]
  if len(set(names))!=len(names):continue
  index[tc]=dict(county=s['county'],townOfficial=us[0]['townOfficial'],names={u['nameOfficial']:[s['historicalReferenceScope']['unitCodes'].get(u['id']),u.get('originalReportingCode')]for u in us})
g=C.defaultdict(list)
for t in d['good']:g[t['ballot'],t['townCode']].append(t)
maps={};held={};used=C.Counter()
for (b,tc),ts in g.items():
 p=index.get(tc);names=[u['nameOfficial']for t in ts for u in t['units']]
 if not p or set(names)!=set(p['names'])or len(set(names))!=len(names)or any(p['county']!=t['county']or p['townOfficial']!=t['townOfficial']for t in ts):
  held[b+'|'+tc]='same-day complete original town roster not closed';continue
 if b=='regional' and any(not u.get('originalReportingKey')or u['originalReportingKey'][4]!=p['names'][u['nameOfficial']][1]for t in ts for u in t['units']):
  held[b+'|'+tc]='same-day raw village code differs';continue
 for t in ts:
  for u in t['units']:
   n=u['nameOfficial'];v=p['names'][n][0]
   if v:assert v.startswith(tc);maps[b+'|'+t['contestId']+'|'+tc+'|'+n]=v;used[b]+=1
for b in ['regional','plains','mountain']:
 a=[x for k,x in maps.items()if k.startswith(b+'|')];assert len(a)==len(set(a))
print('maps',used,'held',len(held))
json.dump(dict(maps=maps,held=held),open('map-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
