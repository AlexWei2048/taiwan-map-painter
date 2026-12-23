import json,re,hashlib,math,collections as C,shapefile,opencc
from pathlib import Path
from shapely.geometry import shape,Polygon,GeometryCollection
from shapely.strtree import STRtree
from shapely.ops import transform
from pyproj import Transformer
assert hashlib.sha256(Path('nlsc.zip').read_bytes()).hexdigest()=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
cc=opencc.OpenCC('t2s'); src=shapefile.Reader('nlsc/VILLAGE_NLSC_1151126.shp')
raw={};meta={}
for r in src.iterShapeRecords():
 a=r.record.as_dict();c=a['VILLCODE'];assert c not in raw
 raw[c]=shape(r.shape.__geo_interface__);meta[c]=a
assert len(raw)==7986
codes=list(raw);tr=STRtree(list(raw.values()));project=Transformer.from_crs(3824,3826,always_xy=True).transform
m=json.load(open('map.json'));P={};N={}
for x in m:
 g=GeometryCollection()
 for r in re.findall(r'M([^Z]+)Z',x['d']):
  pts=[tuple(map(float,a.split(','))) for a in r.split('L')];p=Polygon(pts);assert p.is_valid
  g=g.symmetric_difference(p)
 assert g.is_valid and g.area>0;P[x['id']]=g;N[x['id']]=x
def svgPoint(x,y):
 la,ph,dp=map(math.radians,(x-120.97,y,-23.60));a,b,c=math.cos(la)*math.cos(ph),math.sin(la)*math.cos(ph),math.sin(ph);k=c*math.cos(dp)+a*math.sin(dp)
 return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
def projected(g):
 if g.geom_type=='Polygon':
  res=Polygon([svgPoint(*p[:2])for p in g.exterior.coords],[[svgPoint(*p[:2])for p in r.coords]for r in g.interiors]);return res
 if g.geom_type=='MultiPolygon':
  out=GeometryCollection()
  for p in g.geoms:out=out.union(projected(p))
  return out
 raise ValueError(g.geom_type)
accepted=[r for b in ('plains','mountain') for r in json.load(open('verified-'+b+'.json'))['accepted']]
records=[];memo={}
for q in accepted:
 c=q['mapCode'];g=raw[c];p=P[c];a=meta[c]
 assert a['COUNTYCODE']=='10004' and a['TOWNCODE']==q['townCode'] and cc.convert(a['TOWNNAME'])==q['mapTown'] and cc.convert(a['VILLNAME'])==q['mapName']
 if c not in memo:
  assert g.is_valid and g.area>0
  gp=projected(g);delta=gp.symmetric_difference(p).area
  assert gp.is_valid and delta<1e-7,(c,delta)
  m1=transform(project,g);ov=[];invalid=[]
  for ind in tr.query(g):
   k=codes[ind]
   if k==c:continue
   h=raw[k]
   if not h.is_valid:invalid.append(k);continue
   s=m1.intersection(transform(project,h)).area
   if s>0.0001:ov.append((k,s))
  renderOv=[(k,p.intersection(h).area)for k,h in P.items() if k!=c and p.intersection(h).area>1e-9]
  memo[c]=dict(code=c,officialTown=a['TOWNNAME'],officialVillage=a['VILLNAME'],sourceValid=True,renderValid=True,projectionDifference=delta,rawOverlap=ov,invalidNeighbors=invalid,renderOverlap=renderOv)
 records.append(dict(contest=q['contest'],town=q['town'],village=q['name'],**memo[c]))
print('original features',len(raw),'render',len(P),'unique candidates',len(memo),'candidate links',len(records),'bad',[(x['code'],x['rawOverlap'],x['invalidNeighbors'],x['renderOverlap'])for x in memo.values() if x['rawOverlap']or x['invalidNeighbors']or x['renderOverlap']])
Path('geometry-proof.json').write_text(json.dumps(dict(sourceSha256='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',canonicalSha256=hashlib.sha256(Path('map.json').read_bytes()).hexdigest(),referenceDate='2026-11-26',electionDayLegalBoundary=False,records=records),ensure_ascii=False,separators=(',',':'))+'\n')
