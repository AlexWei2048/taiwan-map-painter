import json,collections,re,hashlib
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
out={};holds={}
split=lambda s:set(re.split('[、，,]',''.join(s.split())))
for ballot,prefix in [('plains','03'),('mountain','02')]:
 official=json.load(open(prefix+'10008.json'));by=collections.defaultdict(set);detail=collections.defaultdict(list)
 for d in official['depts']:
  for li in d['lis']:
   for t in li['tboxs']:
    name=t['ScopeLiName'];raw=re.sub('<[^>]*>','',name)
    if '不含' in raw and '原住民議員' in raw:continue
    by[t['tboxNo']].add((d['deptCode'],li['liName']));detail[t['tboxNo']].append([d['deptCode'],li['liCode'],li['liName'],name,t['neighbor']])
 ar={x['station']:x for x in json.load(open('stations-'+ballot+'.json'))['stations'] if x['countyCode']=='10008'};assert len(ar)==496
 s=json.load(open(ballot+'.json'));accepted=[];held=[]
 for u in s['units']:
  if u['unitType']!='combined':continue
  members=split(u['nameOfficial']);town=u['townOfficial'];station=set(u['stationIds']);errs=[];zero_controls=[]
  codes={d for k in station for d,n in by[k]};obs=set().union(*(by[k] for k in station));target={(d,m)for d in codes for m in members}
  if len(codes)!=1 or obs!=target:errs.append(['official scope delta',list(obs^target)])
  if any(k not in ar for k in station): errs.append('missing station')
  aggregate=collections.Counter();vv=collections.Counter()
  for k in station:
   z=ar[k];names=split(z['originalVillageLabel'])
   if z['townOfficial']!=town or not names<=members:errs.append(['printed mismatch',k,list(names)])
   aggregate.update(z['statistics']);vv.update({r[0]:r[2] for r in z['votes']})
  if dict(aggregate)!=u['statistics'] or dict(vv)!=dict(u['votes']):errs.append('aggregate mismatch')
  other=[k for k,z in ar.items() if k not in station and z['statistics']['registered_voters']>0 and (by[k]&target or (z['townOfficial']==town and split(z['originalVillageLabel'])&members))]
  if other:errs.append(['other positive station overlap',other])
  for v in s['units']:
   if v['id']==u['id'] or v['townOfficial']!=town or not (members&split(v['nameOfficial'])):continue
   if v['unitType']=='unresolved' and not any(v['statistics'].values()) and not any(x[1] for x in v['votes']) and all(not by[k]&target for k in v['stationIds']):
    zero_controls.append(v['id'])
   else:errs.append(['other formal overlap',v['id'],v['unitType'],v['statistics']])
  entry={'id':u['id'],'town':town,'members':sorted(members),'stations':u['stationIds'],'statistics':u['statistics'],'votes':u['votes'],'officialScope':{k:detail[k] for k in station},'zeroControls':zero_controls}
  if errs:held.append({**entry,'reasons':errs})
  else:accepted.append(entry)
 out[ballot]=accepted;holds[ballot]=held
 print(ballot,'accepted',len(accepted),'members',sum(len(r['members']) for r in accepted),'zero controls',sum(len(r['zeroControls'])for r in accepted),'held',len(held))
 print('accepted by codes',[(x['town'],x['members'],len(x['zeroControls'])) for x in accepted])
 print('hold reasons',collections.Counter(str(x[0]) for r in held for x in r['reasons']))
Path('nantou-scope-proof.json').write_text(json.dumps({'sourceSHA256':{p:sha(p) for p in ['0310008.json','0210008.json','0310008_deptLiNeighbor.json','0210008_deptLiNeighbor.json','stations-plains.json','stations-mountain.json','plains.json','mountain.json','original.xls.gz']},'accepted':out,'held':holds},ensure_ascii=False,separators=(',',':'))+'\n')
