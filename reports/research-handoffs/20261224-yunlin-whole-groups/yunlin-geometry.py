import json,math,hashlib,collections,pathlib,zipfile
import shapefile
from shapely.geometry import shape,Polygon,MultiPolygon
from shapely.strtree import STRtree
from shapely.ops import transform,unary_union
from pyproj import Transformer
from opencc import OpenCC
P=pathlib.Path('.');norm=lambda x:OpenCC('t2s').convert(x).replace('臺','台')
assert hashlib.sha256(P.joinpath('nlsc.zip').read_bytes()).hexdigest()=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
zipfile.ZipFile('nlsc.zip').extractall('nlsc')
shp=next(P.joinpath('nlsc').rglob('VILLAGE_NLSC_1151126.shp'))
src=shapefile.Reader(str(shp),encoding='utf-8');raw={};meta={}
for r in src.iterShapeRecords():
 a=r.record.as_dict();c=a['VILLCODE'];assert c not in raw;raw[c]=shape(r.shape.__geo_interface__);meta[c]=a
codes=list(raw);tr=STRtree(list(raw.values()));project=Transformer.from_crs(3824,3826,always_xy=True).transform
def svg(x,y):
 la,ph,dp=map(math.radians,(x-120.97,y,-23.60));a,b,c=math.cos(la)*math.cos(ph),math.sin(la)*math.cos(ph),math.sin(ph);k=c*math.cos(dp)+a*math.sin(dp)
 return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
def render(g):
 if g.geom_type=='Polygon':
  rings=[[svg(*p[:2]) for p in r.coords] for r in [g.exterior,*g.interiors]]
  poly=Polygon(rings[0],rings[1:]);d=''.join('M'+'L'.join(f'{x:.6f},{y:.6f}' for x,y in ring)+'Z' for ring in rings);return poly,d
 if g.geom_type=='MultiPolygon':
  vals=[render(p) for p in g.geoms];return MultiPolygon([z[0] for z in vals]),''.join(z[1] for z in vals)
 raise ValueError(g.geom_type)
load=lambda f:json.load(open(f))
G={x['id']:x for x in load('map-villages-current-1.json') if x['id'].startswith('10009')}
assert len(G)==392
out={};rendered={}
for c,x in G.items():
 assert c in raw and raw[c].is_valid
 geom,d=render(raw[c]);assert geom.is_valid
 orig=meta[c];assert x['townId']==orig['TOWNCODE']
 y={**x,'d':d,'box':list(geom.bounds),'center':[geom.centroid.x,geom.centroid.y],'canonicalSource':'nlsc-2026-11-26-unsimplified'}
 rendered[c]=geom;out[c]=y
group={}
for b,cc,names in [('plains',['10009040026','10009040027'],['七座里','公舘里']),('mountain',['10009170016','10009170018'],['鹿北村','瓦[磘]村'])]:
 assert [meta[x]['VILLNAME'] for x in cc]==names
 for c in cc:
  for i in tr.query(raw[c]):
   k=codes[i]
   if k==c:continue
   assert raw[k].is_valid
   assert transform(project,raw[c].intersection(raw[k])).area<=0.01,(c,k)
  for k,x in rendered.items():
   if k!=c:assert rendered[c].intersection(x).area<=1e-8,(c,k)
 union=unary_union([rendered[c] for c in cc]);assert union.is_valid
 group[b]={'codes':cc,'names':names,'unionArea':union.area,'unionValid':True}
print(len(out),group)
json.dump(list(out.values()),open('10009-geometry.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'date':'2026-11-26','sourceSHA256':'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d','electionDayLegalBoundary':False,'groups':group},open('yunlin-geometry-proof.json','w'),ensure_ascii=False,indent=2)
