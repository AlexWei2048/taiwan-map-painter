import json,collections as C,hashlib
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
R=Path('/tmp/islnext/main');p=json.load(open('complete-plus-partial-preflight.json'));index={};county={}
for dsid in ['1994-governor-regional','1994-mayor-regional']:
 ds=next(x for x in json.load(open(R/'assets/village-elections/manifest.json'))['datasets'] if x['id']==dsid)
 for c in ds['counties']:
  s=json.load(open(R/c['file']));county[norm(s['county'])]=s['countyCode'];g=C.defaultdict(list)
  for u in s['units']:g[u['townCode']].append(u)
  for tc,us in g.items():
   k=(norm(s['county']),norm(us[0]['town']));assert k not in index
   index[k]={'townCode':tc,'townOfficial':us[0]['townOfficial'],'names':{u['nameOfficial']:s['historicalReferenceScope']['unitCodes'].get(u['id'])for u in us}}
maps={};towns={};held={}
for t in p['good']:
 k=(t['county'],t['town']);a=index.get(k);key='|'.join([t['county'],t['district'],t['town']]);names={x['name']for x in t['units']}
 if not a:towns[key]={'countyCode':county[t['county']],'townCode':'source:1992:'+hashlib.sha256(key.encode()).hexdigest()[:14]};held[key]='no independently identified 1994 town code';continue
 towns[key]={'countyCode':county[t['county']],'townCode':a['townCode']}
 if set(a['names'])!=names or len(names)!=len(t['units']) or t['townOfficial']!=a['townOfficial']:towns[key]['townCode']='source:1992:'+hashlib.sha256(key.encode()).hexdigest()[:14];held[key]='complete roster or official town name differs';continue
 for u in t['units']:
  m=a['names'][u['name']]
  if m:maps[key+'|'+u['name']]=m
assert len(maps)==len(set(maps.values()))
print('maps',len(maps),'towns',len(towns),'held',len(held))
json.dump({'maps':maps,'towns':towns,'held':held,'basis':'same historical county/town exact original roster to already verified 1994 code and 2011 reference; no legal boundary or cross-year statistics transferred'},open('map-preflight.json','w'),ensure_ascii=False)
