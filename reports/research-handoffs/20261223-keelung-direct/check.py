import json,gzip,hashlib,collections as C,glob
x=json.load(open('keelung-direct-screen.json')); raw=json.load(gzip.open('station-source.json.gz'));r={(z['electorate'],z['station']):z for z in raw if z['electorate']!='regional'}
checks=0;errors=[]
for z in x['candidate']:
 for s in z['stations']:
  y=r[z['ballot'],s['station']]
  vals=[(y['town'],z['town']),(y['contestId'],'council:10017:'+str(z['district']).zfill(2)),(y['station'],s['station'])]
  vals += [(y['statistics'][k],v) for k,v in s['statistics'].items()]
  ys={v['candidateId']:v['votes'] for v in y['candidates']}
  vals += [(ys[k],v) for k,v in s['votes'].items()]
  checks+=len(vals);errors += [[z['ballot'],s['station'],v] for v in vals if v[0]!=v[1]]
  z['cecTownId']=y['townCecId']
print(checks,len(errors),sum(len(z['stations'])for z in x['candidate']),errors[:3]);assert not errors
x['formalRawControl']={'checks':checks,'errors':errors,'rows':sum(len(z['stations'])for z in x['candidate']),'sha256':hashlib.sha256(open('station-source.json.gz','rb').read()).hexdigest()}
json.dump(x,open('keelung-direct-screen.json','w'),ensure_ascii=False,indent=1)
