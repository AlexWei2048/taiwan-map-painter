import json
from pathlib import Path
proof=json.load(open('candidate-proof.json'));mayor=json.load(open('mayor.json'))['units']
for b,code in [('plains','03'),('mountain','02')]:
 s=json.load(open(b+'-formal.json'));orig=s['units'][:];raw=json.load(open(b+'-precinct.json'))['stations'];seen={u['id'] for u in orig};used={(u['contestId'],i) for u in orig for i in u.get('stationIds',[])}
 add=[]
 for q in [x for x in proof if x['ballot']==b]:
  assert q['zero'] and q['scopeVerified'] and q['geometryValid'];m=next(x for x in mayor if x['townOfficial']==q['town'] and x['nameOfficial']==q['name'])
  cid=q['contestId'];uid='2026-11-28:'+cid+':'+q['town']+':'+q['name'];assert uid not in seen
  ss=[next(x for x in raw if x['contestId']==cid and x['station']==st) for st in q['stationIds']];assert all((cid,x['station']) not in used for x in ss)
  u={k:m[k] for k in ['county','countyOfficial','countyCode','town','townOfficial','townCode','townCodeStatus','name','nameOfficial','sourceCode','sourceCodeStatus','cecTownId','cecVillageId','referenceMapId','unitType','boundaryStatus','comparability']}
  u.update(id=uid,contestId=cid,districtCode=cid.rsplit(':',1)[-1],statistics=q['stats'],votes=[[k,v] for k,v in q['votes'].items()],stationIds=q['stationIds'],sourceRows=[r['sourceLocator']['row'] for r in ss],sourceId='824-direct-zero-20261223',sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',printedVillageLabels=[q['name']],stationEvidence=[{'id':r['station'],'sourcePR':824,'sourceLocator':r['sourceLocator'],'scopeFile':'reports/research-handoffs/20261223-nantou-824-direct-zero/scope-'+code+'.json','reportingKey':q['reportingKey']} for r in ss])
  assert u['sourceCode'] is None and u['referenceMapId']==q['mapId']
  add.append(u);seen.add(uid);used.update((cid,x['station']) for x in ss)
 s['units']+=add;s['acceptance']['directZeroExtensionUnits']=len(add);s['acceptance']['directZeroEvidence']='reports/research-handoffs/20261223-nantou-824-direct-zero/proof.json';s['verification']['decision']+=' 本批新增当届票种官方辖里与原印完整所号严格闭合的真零单村；重叠正票合报不拆。'
 assert s['units'][:len(orig)]==orig
 Path(b+'-candidate.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n');print(b,len(orig),len(add),len(s['units']))
