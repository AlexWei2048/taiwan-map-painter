import json,re,collections,hashlib
from pathlib import Path
q=[];issues=collections.Counter()
read=lambda f:json.load(open(f+'.json'))
mayor=read('mayor')['units'];geo=[x for x in read('map') if x['county']=='南投县']
for b,code,role in [('plains','03','平地原住民'),('mountain','02','山地原住民')]:
 rows=read(b+'-archive')['units'];formal=read(b+'-formal')['units'];st=read(b+'-precinct')['stations'];sc=read('scope-'+code)
 # Official scope: omit explicit exclusions, accept exact named included rows or explicit same-ballot relocations.
 bystation=collections.defaultdict(set);byvillage=collections.defaultdict(set);bad=set()
 for t in sc['depts']:
  for v in t['lis']:
   for x in v['tboxs']:
    station=str(x['tboxNo']).zfill(4); name=re.sub(r'</?span(?: [^>]*)?>','',x['ScopeLiName']);n=v['liName']
    if name.startswith(n) and name.endswith('（不含'+role+'議員）') and re.fullmatch(r'[\d,、，－–\-至鄰]*',name[len(n):-len('（不含'+role+'議員）')]):continue
    if not(name==n or name.endswith(role+'議員異動至本所') and n in name[:-len(role+'議員異動至本所')].split('、')):bad.add(station);continue
    key=(t['deptCode'],v['liCode'],n);bystation[station].add(key);byvillage[key].add(station)
 used={(u['contestId'],i) for u in formal for i in u.get('stationIds',[])}
 named={(u['contestId'],u['townOfficial'],name) for u in formal for name in u.get('printedVillageLabels',[u['nameOfficial']])}
 raw={(u['contestId'],u['station']):u for u in st};eligible=[]
 for a in rows:
  if len(a['originalMembers'])!=1:issues[(b,'combined')]+=1;continue
  n=a['originalMembers'][0];town=a['townOfficial'];cid=a['contestId'];ids={x['station'] for x in a['stationEvidence']}
  if (cid,town,n) in named or any((cid,i) in used for i in ids):issues[(b,'overlap')]+=1;continue
  m=[x for x in mayor if x['townOfficial']==town and x['nameOfficial']==n]
  if len(m)!=1:issues[(b,'name')]+=1;continue
  m=m[0];key=(m['cecTownId'],m['cecVillageId'],n)
  if not all(bystation[i]=={key} and i not in bad for i in ids) or byvillage[key]!=ids:issues[(b,'scope')]+=1;continue
  ss=[raw.get((cid,i)) for i in sorted(ids)]
  if any(x is None or x['townOfficial']!=town or x['originalLabels']!=[n] for x in ss):issues[(b,'raw label')]+=1;continue
  stat={k:sum(s['statistics'][k] for s in ss) for k in a['statisticsAfter']};votes={k:sum(dict((v[0],v[2]) for v in s['votes'])[k] for s in ss) for k in a['candidateVotesControlOnly']}
  if stat!=a['statisticsAfter'] or votes!=a['candidateVotesControlOnly']:issues[(b,'arithmetic')]+=1;continue
  f=[x for x in geo if x['name']==m['name'] and x['town']==m['town'] and x['id']==m['referenceMapId']]
  if len(f)!=1:issues[(b,'map')]+=1;continue
  f=f[0];eligible.append(dict(ballot=b,contestId=cid,town=town,name=n,reportingKey=a['reportingKey'],stationIds=sorted(ids),stats=stat,votes=votes,zero=stat['registered_voters']==0,cecTownId=m['cecTownId'],cecVillageId=m['cecVillageId'],displayTown=m['town'],displayName=m['name'],mapId=f['id'],mapPath=f['d'],scopeVerified=True))
 q+=eligible;print(b,'eligible',len(eligible),'zero',sum(x['zero'] for x in eligible),'votes',sum(len(x['votes']) for x in eligible),'stats',4*len(eligible),'groups',[(k[1],v) for k,v in issues.items() if k[0]==b])
json.dump(q,open('candidate-proof.json','w'),ensure_ascii=False,indent=2)
print('sha',[(p.name,hashlib.sha256(p.read_bytes()).hexdigest()) for p in Path('.').glob('scope-*.json')])
