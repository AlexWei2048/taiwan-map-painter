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
p=load('exact-original-groups.json');out={};held={}
for c in ['10004','10002']:
 G={x['id']:x for x in load(c+'-geometry.json')};P2={};bad=[]
 for k,x in G.items():
  if k not in raw or not raw[k].is_valid:bad.append(k);continue
  y,d=render(raw[k])
  if d!=x['d'] or not y.is_valid:bad.append(k);continue
  P2[k]=y
 print(c,'canonical exact',len(P2),'held',bad,flush=True)
 scodes=list(P2);rt=STRtree(list(P2.values()))
 for b in ['plains','mountain']:
  k=c+':'+b;s=load(f'{c}-{b}-village.json');used={v[0] for v in s['scopedReference']['unitCodes'].values()}
  # previously admitted canonical extras in Yilan are all formal single units; no group member aliases allowed.
  ss=[];hs=[]
  for r in p['accepted'][k]:
   m=r['raw']['name'].split('、');ids=[];reasons=[]
   for name in m:
    xs=[q for q in r['scope'] if q['name']==name]
    if len(xs)!=1:reasons.append('scope duplicate/missing '+name);continue
    x=xs[0];code=c+x['dept']+x['li'];ids.append(code)
    if code in used or code not in P2:reasons.append('used or not canonical '+code);continue
    if meta[code]['VILLNAME']!=name:reasons.append('official name mismatch '+name)
    if G[code]['townId']!=c+x['dept'] or G[code]['name']!=norm(name):reasons.append('display mismatch '+name)
    for j in tr.query(raw[code]):
     n=codes[j]
     if n==code:continue
     if not raw[n].is_valid:reasons.append('invalid neighbor '+n);continue
     inter=raw[code].intersection(raw[n])
     if transform(project,inter).area>0.01:reasons.append('raw overlap '+n)
    for j in rt.query(P2[code]):
     n=scodes[j]
     if n!=code and P2[code].intersection(P2[n]).area>1e-8:reasons.append('render overlap '+n)
   if len(ids)!=len(m) or len(set(ids))!=len(m):reasons.append('member count')
   if not reasons:
    geom=unary_union([P2[x] for x in ids])
    if not geom.is_valid or abs(geom.area-sum(P2[x].area for x in ids))>1e-7:reasons.append('union mismatch')
   if reasons:hs.append({'record':r['original']['reportingKey'],'members':m,'reasons':reasons});continue
   used.update(ids);ss.append({**r,'mapCodes':ids,'mapNames':[G[x]['name'] for x in ids],'unionArea':geom.area})
  out[k]=ss;held[k]=hs;print(k,len(ss),hs,flush=True)
json.dump({'sourceSHA256':'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d','date':'2026-11-26','electionDayLegalBoundary':False,'accepted':out,'held':held},open('group-geometry-proof.json','w'),ensure_ascii=False,indent=2)
