import json,collections as C
q=json.load(open('verified-three-source-towns.json'));reg=json.load(open('registry.json'))
v=next(x for x in reg['versions']if x['version']=='atlas-segis-201101-2004-legislative-regional-corroborated')
norm=lambda s:s.replace('臺','台')
result={}
for c,x in q.items():
 d=json.load(open(f'{c}-Dec2004.json'));a=d.get('historicalReferenceScope',{});m=a.get('unitCodes',{});idx=C.defaultdict(list)
 for u in d['units']:
  if u['id']in m and u['unitType']=='village':idx[norm(u['townOfficial']),u['nameOfficial']].append(u)
 refs={}
 for uid,r in x['rows'].items():
  can=idx.get((norm(r['townOfficial']),r['name']),[])
  if len(can)!=1:continue
  u=can[0]
  if u.get('originalReportingCode')!=r['archiveCode'][2]:continue
  assert r['name']==u['nameOfficial']
  refs[uid]={'mapId':m[u['id']],'legislativeUnitId':u['id'],'townCode':u['townCode'],'name':u['nameOfficial'],'townOfficial':u['townOfficial'],'oldReportingCode':u['originalReportingCode']}
 result[c]={'file':v['countyFiles'].get(c),'renderSHA256':v['renderSHA256ByCounty'].get(c),'count':len(refs),'refs':refs}
print('maps',sum(x['count']for x in result.values()))
json.dump({'sourceRegistryVersion':v['version'],'sourceRegistrySHA256':v['sha256'],'date':'2011-01-01','exactElectionDayBoundary':False,'scope':'March 2004 initial official village direct + original archive + NCCU + TV and December same-name same-town same original reporting code; no claim exact boundary','county':result},open('candidate-maps.json','w'),ensure_ascii=False,separators=(',',':'))
