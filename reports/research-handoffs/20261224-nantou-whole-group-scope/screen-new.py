import json,collections,re
split=lambda s:set(re.split('[、，,]',''.join(s.split())))
for ballot,prefix in [('plains','03'),('mountain','02')]:
 official=json.load(open(prefix+'10008.json'));by=collections.defaultdict(set);excluded=collections.defaultdict(set)
 for d in official['depts']:
  for li in d['lis']:
   for t in li['tboxs']:
    name=t['ScopeLiName'];raw=re.sub('<[^>]*>','',name)
    m=excluded if '不含' in raw and '原住民議員' in raw else by
    m[t['tboxNo']].add((d['deptCode'],li['liName']))
 s=json.load(open(ballot+'.json'));a=json.load(open('reporting-'+ballot+'.json'))['units'];ar={x['station']:x for x in json.load(open('stations-'+ballot+'.json'))['stations']}
 out=[];held=collections.Counter();why=[]
 for u in a:
  if u.get('unitId'):continue
  members=set(u['originalMembers']);town=u['townOfficial'];station={x['station'] for x in u['stationEvidence']};stat=u['statisticsAfter'];vv=u['candidateVotesControlOnly'];errs=[]
  overlap=[v for v in s['units'] if station&set(v.get('stationIds',[])) or v['townOfficial']==town and members&split(v['nameOfficial'])]
  if overlap:errs.append('existing formal scope overlap')
  codes={d for k in station for d,n in by[k]|excluded[k]};obs=set().union(*(by[k] for k in station));target={(d,m)for d in codes for m in members}
  if len(codes)!=1:errs.append('multiple town codes')
  if stat['registered_voters']>0:
   if obs!=target:errs.append('official scope mismatch')
  else:
   if obs&target or not target<=set().union(*(excluded[k] for k in station)):errs.append('zero jurisdiction not excluded')
  v=collections.Counter();stats=collections.Counter()
  for k in station:
   z=ar[k];v.update({r[0]:r[2] for r in z['votes']});stats.update(z['statistics'])
   if z['townOfficial']!=town or not split(z['originalVillageLabel'])<=members:errs.append('printed label mismatch')
  if dict(v)!=vv or dict(stats)!=stat:errs.append('aggregate mismatch')
  if any(z['statistics']['registered_voters']>0 and (by[k]&target or z['townOfficial']==town and split(z['originalVillageLabel'])&members) for k,z in ar.items() if k not in station):errs.append('other positive overlap')
  if errs:
   held.update(set(errs));why.append([u['townOfficial'],u['originalMembers'],list(station),errs,[(x['nameOfficial'],x['unitType'],x['stationIds'])for x in overlap]])
  else:out.append(u)
 print(ballot,'eligible',len(out), 'hold',held,'total',len(a))
 print([(x['townOfficial'],x['originalMembers'],x['statisticsAfter'])for x in out])
 json.dump({'accepted':out,'held':why},open('reporting-candidate-'+ballot+'.json','w'),ensure_ascii=False)
