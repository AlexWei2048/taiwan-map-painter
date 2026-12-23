import json,re,collections,hashlib,sys,gzip
read=lambda f:json.load(open(f+'.json'))
c=sys.argv[1];b=sys.argv[2];role='山地原住民' if b=='mountain' else '平地原住民';rows=[x for x in json.load(gzip.open(c+'-archive.json.gz')) if x['ballot']==b];formal=read(c+'-formal-'+b)['units'];st=[x for x in read('precinct-'+b)['stations'] if x['countyCode']==c];sc=read(c+'-scope-'+b);mayor=read(c+'-mayor')['units'];geo=read(c+'-map')
bystation=collections.defaultdict(set);byvillage=collections.defaultdict(set);bad=set();issues=collections.Counter();eligible=[]
for t in sc['depts']:
 for v in t['lis']:
  for x in v['tboxs']:
   station=str(x['tboxNo']).zfill(4); name=re.sub(r'</?span(?: [^>]*)?>','',x['ScopeLiName']);n=v['liName']
   if name.startswith(n) and name.endswith('（不含'+role+'議員）') and re.fullmatch(r'[\d,、，－–\-至鄰]*',name[len(n):-len('（不含'+role+'議員）')]):continue
   if not(name==n or name.endswith(role+'議員異動至本所') and n in name[:-len(role+'議員異動至本所')].split('、')):bad.add(station);continue
   key=(t['deptCode'],v['liCode'],n);bystation[station].add(key);byvillage[key].add(station)
used={(u['contestId'],i) for u in formal for i in u.get('stationIds',[])}
named={(u['contestId'],u['townOfficial'],name) for u in formal for name in u.get('printedVillageLabels',[u['nameOfficial']])}
raw={(u['contestId'],u['station']):u for u in st}
for a in rows:
 if len(a['originalMembers'])!=1:issues['combined']+=1;continue
 n=a['originalMembers'][0];town=a['townOfficial'];cid=a['contestId'];ids={x['station'] for x in a['stationEvidence']}
 if (cid,town,n) in named or any((cid,i) in used for i in ids):issues['overlap']+=1;continue
 m=[x for x in mayor if x['townOfficial']==town and x['nameOfficial']==n]
 if len(m)!=1:issues['name']+=1;continue
 m=m[0];key=(m['cecTownId'],m['cecVillageId'],n)
 if not all(bystation[i]=={key} and i not in bad for i in ids) or byvillage[key]!=ids:issues['scope']+=1;continue
 ss=[raw.get((cid,i)) for i in sorted(ids)]
 if any(x is None or x['townOfficial']!=town or x['originalVillageLabel']!=n for x in ss):issues['raw label']+=1;continue
 stat={k:sum(s['statistics'][k] for s in ss) for k in a['statisticsAfter']};votes={k:sum(dict((v[0],v[2]) for v in s['votes'])[k] for s in ss) for k in a['candidateVotesControlOnly']}
 if stat!=a['statisticsAfter'] or votes!=a['candidateVotesControlOnly']:issues['arithmetic']+=1;continue
 f=[x for x in geo if x['name']==m['name'] and x['town']==m['town'] and x['id']==m['referenceMapId']]
 if len(f)!=1:issues['map']+=1;continue
 f=f[0];eligible.append(dict(ballot=b,contestId=cid,town=town,name=n,reportingKey='|'.join([cid,town,n,','.join(sorted(ids))]),stationIds=sorted(ids),stats=stat,votes=votes,zero=stat['registered_voters']==0,cecTownId=m['cecTownId'],cecVillageId=m['cecVillageId'],displayTown=m['town'],displayName=m['name'],mapId=f['id'],mapPath=f['d'],scopeVerified=True))
print('eligible',len(eligible),'zero',sum(x['zero'] for x in eligible),'votes',sum(len(x['votes']) for x in eligible),'stats',4*len(eligible),'issues',issues)
json.dump(eligible,open(c+'-proof-'+b+'.json','w'),ensure_ascii=False,indent=2)
print('scope SHA256',hashlib.sha256(open(c+'-scope-'+b+'.json','rb').read()).hexdigest())


