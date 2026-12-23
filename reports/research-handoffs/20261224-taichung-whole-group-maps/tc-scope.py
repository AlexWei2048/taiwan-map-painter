import json,gzip,collections,re,hashlib
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=json.load(gzip.open('station.json.gz'))
out={};held={}
for b,prefix in [('plains','03'),('mountain','02')]:
 official=json.load(open(prefix+'66000.json'))
 by=collections.defaultdict(set); detail=collections.defaultdict(list)
 for d in official['depts']:
  for li in d['lis']:
   for t in li['tboxs']:
    name=t['ScopeLiName'];raw=re.sub('<[^>]*>','',name)
    if '不含' in raw and '原住民議員' in raw: continue
    by[t['tboxNo']].add((d['deptCode'],li['liName']))
    detail[t['tboxNo']].append([d['deptCode'],li['liCode'],li['liName'],name,t['neighbor']])
 ar={x['station']:x for x in rows if x['electorate']==b}
 assert len(ar)==1980
 s=json.load(open('taichung-'+b+'.json'));accepted=[];bad=[]
 for u in s['units']:
  if u['unitType']!='combined':continue
  members=set(u['printedVillageLabels']);town=u['townOfficial'];code=u['cecTownId'];station=set(u['stationIds']);target={(code,x) for x in members};e=[]
  observed=set().union(*(by[k] for k in station))
  if observed!=target:e.append(['official-scope-delta',list(observed^target)])
  if any(k not in ar for k in station):e.append('station absent')
  if any(ar[k]['town']!=town for k in station):e.append('town mismatch')
  if any(not set(ar[k]['evidenceOnlyScopeVillages'])<=members for k in station):e.append('archive scope mismatch')
  for field in u['statistics']:
   if sum(ar[k]['statistics'][field] for k in station)!=u['statistics'][field]:e.append(['stats mismatch',field])
  other=[k for k,z in ar.items() if k not in station and z['statistics']['registered_voters']>0 and (by[k]&target or (z['town']==town and set(z['evidenceOnlyScopeVillages'])&members))]
  if other:e.append(['other positive station overlap',other])
  formalOther=[v['id'] for v in s['units'] if v['id']!=u['id'] and v['townOfficial']==town and members&set(v.get('printedVillageLabels') or [v['nameOfficial']])]
  if formalOther:e.append(['other formal overlap',formalOther])
  if e:bad.append({'id':u['id'],'reason':e});continue
  accepted.append({'id':u['id'],'town':town,'townCode':code,'members':u['printedVillageLabels'],'stations':u['stationIds'],'statistics':u['statistics'],'votes':u['votes'],'officialScope':{k:detail[k] for k in station}})
 out[b]=accepted;held[b]=bad
 print(b,'accepted',len(accepted),'held',len(bad),[(x['id'],x['reason']) for x in bad])
Path('taichung-scope-proof.json').write_text(json.dumps({'sourceSHA256':{p:sha(p) for p in ['0366000.json','0266000.json','0366000_deptLiNeighbor.json','0266000_deptLiNeighbor.json','station.json.gz']},'accepted':out,'held':held},ensure_ascii=False,separators=(',',':'))+'\n')
