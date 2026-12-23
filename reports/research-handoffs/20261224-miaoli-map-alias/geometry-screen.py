import json,re,math,hashlib,collections,shapefile
from pathlib import Path
from shapely.geometry import shape,Polygon,GeometryCollection
from shapely.strtree import STRtree
from shapely.ops import transform,unary_union
from pyproj import Transformer
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('../nlsc.zip')=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
src=shapefile.Reader('../nlsc/VILLAGE_NLSC_1151126.shp', encoding='utf-8')
raw={};meta={}
for r in src.iterShapeRecords():
 a=r.record.as_dict();c=a['VILLCODE'];assert c not in raw
 raw[c]=shape(r.shape.__geo_interface__);meta[c]=a
assert len(raw)==7986
codes=list(raw);tr=STRtree(list(raw.values()));project=Transformer.from_crs(3824,3826,always_xy=True).transform
m=json.load(open('../miaoli-geometry.json'));P={};N={}
for x in m:
 g=GeometryCollection()
 for r in re.findall(r'M([^Z]+)Z',x['d']):
  pts=[tuple(map(float,a.split(','))) for a in r.split('L')];p=Polygon(pts)
  if not p.is_valid:g=None;break
  g=g.symmetric_difference(p)
 P[x['id']]=g;N[x['id']]=x
def svgPoint(x,y):
 la,ph,dp=map(math.radians,(x-120.97,y,-23.60));a,b,c=math.cos(la)*math.cos(ph),math.sin(la)*math.cos(ph),math.sin(ph);k=c*math.cos(dp)+a*math.sin(dp)
 return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
def projected(g):
 if g.geom_type=='Polygon':return Polygon([svgPoint(*p[:2])for p in g.exterior.coords],[[svgPoint(*p[:2])for p in r.coords]for r in g.interiors])
 if g.geom_type=='MultiPolygon':return unary_union([projected(p) for p in g.geoms])
 raise ValueError(g.geom_type)
lookup=collections.defaultdict(list)
for c,a in meta.items():
 if a['COUNTYCODE']=='10005':lookup[(a['TOWNNAME'],a['VILLNAME'])].append(c)
q=json.load(open('scope-candidate.json'))
memo={};accepted={};held={}
for b,rows in q['candidate'].items():
 accepted[b]=[];held[b]=[]
 for x in rows:
  found=[lookup[(x['town'],name)] for name in x['members']]
  if any(len(z)!=1 or z[0] not in P for z in found):held[b].append({'row':x,'reason':'missing unique matching geometry'});continue
  group=[z[0] for z in found]
  defects=[]
  for c in group:
   if c not in memo:
    g=raw[c];p=P[c];a=meta[c];delta=None;ov=[];invalid=[];renderOv=[]
    if g.is_valid and p is not None and p.is_valid and g.area>0 and p.area>0:
     gp=projected(g)
     if gp.is_valid:delta=gp.symmetric_difference(p).area
     m1=transform(project,g)
     for ind in tr.query(g):
      k=codes[ind]
      if k==c:continue
      h=raw[k]
      if not h.is_valid:invalid.append(k);continue
      area=m1.intersection(transform(project,h)).area
      if area>0.0001:ov.append((k,area))
     for k,h in P.items():
      if k==c or h is None or not h.is_valid:continue
      area=p.intersection(h).area
      if area>1e-9:renderOv.append((k,area))
    memo[c]={'code':c,'officialTown':a['TOWNNAME'],'officialVillage':a['VILLNAME'],'sourceValid':g.is_valid and g.area>0,'renderValid':bool(p is not None and p.is_valid and p.area>0),'projectionDifference':delta,'rawOverlap':ov,'invalidNeighbors':invalid,'renderOverlap':renderOv}
   z=memo[c]
   if not z['sourceValid'] or not z['renderValid'] or z['projectionDifference'] is None or z['projectionDifference']>=1e-7 or z['rawOverlap'] or z['invalidNeighbors'] or z['renderOverlap']:defects.append(z)
  if defects:held[b].append({'row':x,'reason':'geometry defects','defects':defects});continue
  union=unary_union([P[c] for c in group]);assert union.is_valid and union.area>0
  accepted[b].append({**x,'mapCodes':group,'mapNames':[N[c]['name'] for c in group],'townCode':N[group[0]]['townId'],'unionArea':union.area})
 print(b,'accepted',len(accepted[b]),'single',sum(len(x['members'])==1 for x in accepted[b]),'combined',sum(len(x['members'])>1 for x in accepted[b]),'vote cells',sum(len(x['votes']) for x in accepted[b]),'stats',4*len(accepted[b]),'member links',sum(len(x['members']) for x in accepted[b]),'held',len(held[b]))
 print('held reasons',[(x['row']['town'],x['row']['members'],x['reason']) for x in held[b]])
Path('geometry-proof.json').write_text(json.dumps({'sourceSHA256':sha('../nlsc.zip'),'canonicalSHA256':sha('../miaoli-geometry.json'),'originalWorkbookSHA256':sha('../miaoli-original.xls'),'referenceDate':'2026-11-26','electionDayLegalBoundary':False,'features':len(raw),'geometry':memo,'accepted':accepted,'held':held},ensure_ascii=False,separators=(',',':'))+'\n')
