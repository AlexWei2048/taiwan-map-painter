import json,re,hashlib
from pathlib import Path
from shapely.geometry import Polygon,MultiPolygon
from shapely.ops import unary_union
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('map2023.json')=='9ecb66f4b20165acc63058d99049bf7340d4a6e7978a3308a3e61f5c7a0e1147'
assert sha('map2022.json')=='919b178eb25a5883bf8c7c0287b09e73668c748b09da4661f0a37437b7862325'
a=read('map2023.json');b=read('map2022.json');groups=read('groups.json')['groups']
codes={'大肚區':'66000240','南屯區':'66000070','北屯區':'66000080','南區':'66000030','和平區':'66000290'}
def geom(f):
 ps=[Polygon([tuple(map(float,z)) for z in re.findall(r'(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)',r)]) for r in re.findall(r'M([^Z]+)Z',f['d'])]
 assert ps and all(q.is_valid and q.area>0 for q in ps)
 g=ps[0]
 for p in ps[1:]:g=g.symmetric_difference(p)
 assert g.is_valid and g.area>0
 return g
def svg(g):
 def ring(r):return 'M'+'L'.join(f'{x:.8f},{y:.8f}' for x,y in list(r.coords)[:-1])+'Z'
 ps=list(g.geoms) if g.geom_type=='MultiPolygon' else [g]
 return ''.join(ring(p.exterior)+''.join(ring(r) for r in p.interiors) for p in ps)
seen=set();out=[];geoms=[]
for r in groups:
 town=r['town'];code=codes[town]
 x={f['nameOfficial']:f for f in a if f['townId']==code}
 y={f['nameOfficial']:f for f in b if f['townId']==code}
 assert len(x)==len(y) and {n:f['id'] for n,f in x.items()}=={n:f['id'] for n,f in y.items()}
 notice=r['printedGroup']
 if notice.startswith('全區'):
  excluded=re.search(r'不含([^）]+)',notice)[1];names=set(x)-{excluded}
 else:names=set(re.sub(r'共\d+里$','',notice).split('、'))
 if '共' in notice:assert len(names)==int(re.search(r'共(\d+)里',notice)[1])
 raw=set(r['rawCombinedLabels'].split(','))
 aliases={'蔗?里':'蔗廍里','?子里':'廍子里'}
 assert {aliases.get(n,n) for n in raw}==names
 members=[x[n] for n in sorted(names)];ids=[f['id'] for f in members]
 assert len(set(ids))==len(ids) and not seen.intersection(ids);seen.update(ids)
 ps=[geom(f) for f in members];g=unary_union(ps);assert g.geom_type in ('Polygon','MultiPolygon') and g.is_valid and g.area>0
 assert abs(sum(p.area for p in ps)-g.area)<1e-7
 for other in geoms:assert g.intersection(other).area<1e-8
 geoms.append(g)
 d=svg(g);check=geom({'d':d});assert abs(check.area-g.area)<1e-5
 center=g.representative_point().coords[0]
 out.append({'sourceRow':r['sourceRow'],'town':town,'scopeNotice':notice,'members':[[f['id'],f['nameOfficial']] for f in members],'shape':{'id':'taichung-d15-group-'+str(r['sourceRow']),'county':'台中市','town':town,'townId':code,'name':str(len(members))+'里合报','d':d,'box':list(g.bounds),'center':list(center),'labelAnchor':list(center),'groupOnly':True}})
assert len(out)==9 and len(seen)==112
assert not seen.intersection(['66000240012','66000030012'])
res={'schemaVersion':1,'contestId':'by:council:2024-04-13:台中市:15','date':'2024-04-13','referenceVersion':'2023-09-28','exactElectionDayBoundary':False,'sourceMap':'assets/village-history/2023-09-28/66000.json','sourceSHA256':sha('map2023.json'),'comparisonMap':'assets/village-history/2022-11-18/66000.json','comparisonSHA256':sha('map2022.json'),'scopeNoticeSHA256':read('groups.json')['scopeNoticeSHA256'],'groupCount':9,'memberCount':112,'groups':out}
Path('combined-geometry.json').write_text(json.dumps(res,ensure_ascii=False,separators=(',',':'))+'\n')
print('valid 9 nonoverlapping groups, 112 distinct members, same names/codes both dated sources; 2 independently published villages excluded.')
