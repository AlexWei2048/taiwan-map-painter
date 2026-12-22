import json,collections as C
from pathlib import Path
R=Path('/tmp/islnext/main');d=json.load(open('preflight.json'));M=json.load(open(R/'assets/village-elections/manifest.json'));index=C.defaultdict(list);byRIS=C.defaultdict(list)
for ds in ['2005-mayor-regional','2005-township-regional']:
 for c in next(x for x in M['datasets']if x['id']==ds)['counties']:
  s=json.load(open(R/c['file']));g=C.defaultdict(list)
  for u in s['units']:
   k=(u.get('archiveReportingKey') or u['id']).split(':')
   if len(k)==5 and k[2]=='00':g[(k[0],k[1],k[3])].append(u)
  for tc,us in g.items():
   names=[u['nameOfficial']for u in us];m=s.get('historicalReferenceScope',{}).get('unitCodes',{})
   if len(set(names))!=len(names) or len({u['townCode']for u in us})!=1:continue
   p=dict(source=ds,county=s['county'],countyCode=s['countyCode'],townCode=us[0]['townCode'],townOfficial=us[0]['townOfficial'],names={u['nameOfficial']:m.get(u['id'])for u in us});index[tc].append(p);byRIS[p['townCode']].append(p)
maps={};held={};scopes={};used=C.Counter()
for t in d['good']:
 raw=tuple(t['code'][i]for i in [0,1,3]);names=[u['nameOfficial']for u in t['units']];direct=[p for p in byRIS.get(t['townCode'],[]) if p['county']==t['county'] and p['townOfficial']==t['townOfficial']];cand=direct or [p for p in index.get(raw,[])if p['county']==t['county']and p['townOfficial']==t['townOfficial']]
 canonical={(p['countyCode'],p['townCode'])for p in cand};k=t['ballot']+'|'+t['contestId']+'|'+t['townCode']
 if len(canonical)==1:scopes[k]=list(next(iter(canonical)))
 elif cand and all(p['townCode'].startswith('source:')for p in cand):
  p=[x for x in cand if x['source']=='2005-mayor-regional'];assert len(p)==1;scopes[k]=[p[0]['countyCode'],p[0]['townCode']]
 exact=[p for p in cand if set(names)==set(p['names']) and len(set(names))==len(names)]
 if not exact:held[k]='same-day complete original village roster not closed';continue
 for u in t['units']:
  n=u['nameOfficial'];m={p['names'][n]for p in exact if p['names'][n]}
  if len(m)!=1:continue
  v=next(iter(m));assert any(v.startswith(p['townCode'])for p in exact);maps[k+'|'+n]=v;used[t['ballot']]+=1
for b in ['plains','mountain']:
 a=[x for k,x in maps.items()if k.startswith(b+'|')];assert len(a)==len(set(a))
print('scopes',len(scopes),'maps',used,'held',len(held),'unmapped town scopes',len(d['good'])-len(scopes))
print([t for t in d['good']if t['ballot']+'|'+t['contestId']+'|'+t['townCode']not in scopes][:0])
json.dump(dict(maps=maps,held=held,scopes=scopes),open('map-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
