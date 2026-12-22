import json,collections as C
from pathlib import Path
R=Path('/tmp/islnext/main');d=json.load(open('/tmp/isl1998partial/preflight-tv.json'));M=json.load(open(R/'assets/village-elections/manifest.json'));prev=next(x for x in M['datasets']if x['id']=='1998-township-regional');index={}
for c in prev['counties']:
 s=json.load(open(R/c['file']));g=C.defaultdict(list)
 for u in s['units']:g[u['townCode']].append(u)
 for tc,us in g.items():
  index[tc]={'county':s['county'],'townOfficial':us[0]['townOfficial'],'names':{u['nameOfficial']:s['historicalReferenceScope']['unitCodes'].get(u['id'])for u in us}}
group=C.defaultdict(list)
for t in d['good']:group[t['ballot'],t['townCode']].append(t)
maps={};held={}
for (b,tc),ts in group.items():
 prev0=index.get(tc);names=[u['nameOfficial']for t in ts for u in t['units']]
 if not prev0 or len(names)!=len(set(names))or set(names)!=set(prev0['names'])or any(t['county']!=prev0['county']or t['townOfficial']!=prev0['townOfficial']for t in ts):
  held[b+'|'+tc]='same-day original town roster or code mismatch';continue
 for t in ts:
  for u in t['units']:
   m=prev0['names'][u['nameOfficial']]
   if m:maps[b+'|'+t['contestId']+'|'+tc+'|'+u['nameOfficial']]=m
print('maps',C.Counter(k.split('|')[0]for k in maps),'held',len(held));assert all(len({v for k,v in maps.items()if k.startswith(b+'|')})==sum(k.startswith(b+'|')for k in maps)for b in ['regional','plains','mountain'])
json.dump({'maps':maps,'held':held},open('/tmp/isl1998partial/map-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
