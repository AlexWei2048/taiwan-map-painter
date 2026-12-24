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
import sys
R=pathlib.Path(sys.argv[1]).resolve()
G={x['id']:x for x in load(R/'assets/map-villages-current-3.json') if x['id'].startswith('10013')}
assert len(G)==442
out={};rendered={};bad={}
for c,x in G.items():
 if c not in raw or not raw[c].is_valid:bad[c]='invalid or missing raw';out[c]=x;continue
 geom,d=render(raw[c])
 if not geom.is_valid:bad[c]='invalid render';out[c]=x;continue
 orig=meta[c];assert x['townId']==orig['TOWNCODE']
 y={**x,'d':d,'box':list(geom.bounds),'center':[geom.centroid.x,geom.centroid.y],'canonicalSource':'nlsc-2026-11-26-unsimplified'}
 rendered[c]=geom;out[c]=y
print('geometry',len(out),len(rendered),'bad',bad,flush=True)
rcodes=list(rendered);rt=STRtree(list(rendered.values()))
report=load('screen.json')
for b,v in report.items():
 accepted=[];held=[]
 old=load(R/f'assets/village-elections/2026-council-{b}/10013.json')
 used={x[0] for x in old['scopedReference']['unitCodes'].values()}
 for q in v['accepted']:
  ids=q['scopeCodes'];names=q['row']['reported_scope'].split('、');reasons=[]
  if len(ids)!=len(names) or len(set(ids))!=len(ids):reasons.append('member count')
  for c,name in zip(ids,names):
   if c in used or c not in rendered:reasons.append('used or not valid '+c);continue
   if meta[c]['VILLNAME']!=name or G[c]['townId']!=c[:8] or G[c]['name']!=norm(name):reasons.append('original/display name mismatch '+c)
   for j in tr.query(raw[c]):
    n=codes[j]
    if n==c:continue
    if not raw[n].is_valid:reasons.append('invalid neighbor '+n);continue
    if transform(project,raw[c].intersection(raw[n])).area>0.01:reasons.append('raw overlap '+n)
   for j in rt.query(rendered[c]):
    n=rcodes[j]
    if n!=c and rendered[c].intersection(rendered[n]).area>1e-8:reasons.append('render overlap '+n)
  if not reasons:
   geo=unary_union([rendered[c] for c in ids])
   if not geo.is_valid or abs(geo.area-sum(rendered[c].area for c in ids))>1e-7:reasons.append('union mismatch')
  if reasons:held.append({'station':q['row']['station'],'members':names,'reasons':reasons});continue
  q['referencePins']=[[c,G[c]['name'],name] for c,name in zip(ids,names)]
  q['unionArea']=geo.area;used.update(ids);accepted.append(q)
 v['accepted']=accepted;v['geometryHeld']=held
 print(b,len(accepted),'held',held,flush=True)
json.dump(list(out.values()),open('10013-geometry.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'date':'2026-11-26','sourceSHA256':'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d','electionDayLegalBoundary':False,'invalidUnchanged':bad,'ballots':report},open('proof.json','w'),ensure_ascii=False,indent=2)
