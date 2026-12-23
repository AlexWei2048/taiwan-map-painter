import json,re
from pathlib import Path
q=json.load(open('proof.json'));s=json.load(open('formal.json'));orig=s['units'][:];raw=json.load(open('precinct.json'))['stations'];mayor=json.load(open('mayor.json'))['units'];seen={u['id'] for u in orig};used={(u['contestId'],i) for u in orig for i in u.get('stationIds',[])}
def valid_ring(a):
 if len(a)<4:return False
 if a[0]!=a[-1]:a=a+[a[0]]
 if len(set(a[:-1]))!=len(a)-1:return False
 def orient(p,q,r):return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
 def on(p,q,r):return min(p[0],q[0])-1e-9<=r[0]<=max(p[0],q[0])+1e-9 and min(p[1],q[1])-1e-9<=r[1]<=max(p[1],q[1])+1e-9
 def cross(a,b,c,d):
  x,y,z,w=orient(a,b,c),orient(a,b,d),orient(c,d,a),orient(c,d,b)
  return x*y<0 and z*w<0 or abs(x)<1e-9 and on(a,b,c) or abs(y)<1e-9 and on(a,b,d) or abs(z)<1e-9 and on(c,d,a) or abs(w)<1e-9 and on(c,d,b)
 e=list(zip(a,a[1:]));area=abs(sum(p[0]*q[1]-q[0]*p[1] for p,q in e))/2
 return area>1e-8 and not any(cross(p,q,r,s) for i,(p,q) in enumerate(e) for j,(r,s) in enumerate(e) if j>i+1 and not(i==0 and j==len(e)-1))
add=[]
for x in q:
 rings=[valid_ring([tuple(map(float,p.split(','))) for p in ring.split('L') if p]) for ring in re.findall(r'M([^M]+)Z',x['mapPath'])]
 x['geometryValid']=bool(rings and all(rings));print(x['town'],x['name'],x['stats'],x['geometryValid']);
 if not x['geometryValid']:continue
 m=next(z for z in mayor if z['townOfficial']==x['town'] and z['nameOfficial']==x['name'])
 cid=x['contestId'];uid='2026-11-28:'+cid+':'+x['town']+':'+x['name'];assert uid not in seen
 ss=[next(z for z in raw if z['contestId']==cid and z['station']==st) for st in x['stationIds']];assert all((cid,z['station']) not in used for z in ss)
 u={k:m[k] for k in ['county','countyOfficial','countyCode','town','townOfficial','townCode','townCodeStatus','name','nameOfficial','sourceCode','sourceCodeStatus','cecTownId','cecVillageId','referenceMapId','unitType','boundaryStatus','comparability']}
 u.update(id=uid,contestId=cid,districtCode=cid.rsplit(':',1)[-1],statistics=x['stats'],votes=[[k,v] for k,v in x['votes'].items()],stationIds=x['stationIds'],sourceRows=[r['sourceLocator']['row'] for r in ss],sourceId='823-direct-20261223',sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',printedVillageLabels=[x['name']],stationEvidence=[{'id':r['station'],'sourcePR':823,'sourceLocator':r['sourceLocator'],'scopeFile':'reports/research-handoffs/20261223-chiayi-823-direct/scope.json','reportingKey':x['reportingKey']} for r in ss])
 assert u['sourceCode'] is None and u['referenceMapId']==x['mapId'];add.append(u);seen.add(uid);used.update((cid,z['station']) for z in ss)
s['units']+=add;s['acceptance']['directExtensionUnits']=len(add);s['acceptance']['directEvidence']='reports/research-handoffs/20261223-chiayi-823-direct/proof.json';s['verification']['decision']+=' 本批新增当届票种官方辖里与原印完整所号严格闭合的单村；跨村合报不拆。'
assert s['units'][:len(orig)]==orig
Path('candidate.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
json.dump(q,open('proof.json','w'),ensure_ascii=False,indent=2);print('formal',len(orig),'added',len(add),'total',len(s['units']))
