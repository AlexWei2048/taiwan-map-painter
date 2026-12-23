import json,math,hashlib,collections
from pathlib import Path
import shapefile
from shapely.geometry import shape,Polygon,MultiPolygon,GeometryCollection,Point
from shapely.strtree import STRtree
from shapely.ops import transform,unary_union
from pyproj import Transformer
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('nlsc.zip')=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
src=shapefile.Reader('nlsc/VILLAGE_NLSC_1151126.shp',encoding='utf-8')
raw={};meta={}
for r in src.iterShapeRecords():
 a=r.record.as_dict();c=a['VILLCODE'];assert c not in raw;raw[c]=shape(r.shape.__geo_interface__);meta[c]=a
assert len(raw)==7986
old={x['id']:x for i in [3,4] for x in json.load(open(f'part{i}.json')) if x['id'].startswith('65000')}
assert len(old)==1039 and set(old)<=set(raw)
codes=list(raw);tr=STRtree(list(raw.values()));project=Transformer.from_crs(3824,3826,always_xy=True).transform
def svg(x,y):
 la,ph,dp=map(math.radians,(x-120.97,y,-23.60));a,b,c=math.cos(la)*math.cos(ph),math.sin(la)*math.cos(ph),math.sin(ph);k=c*math.cos(dp)+a*math.sin(dp)
 return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
def render(g):
 if g.geom_type=='Polygon':
  rings=[[svg(*p[:2]) for p in r.coords] for r in [g.exterior,*g.interiors]]
  poly=Polygon(rings[0],rings[1:])
  d=''.join('M'+'L'.join(f'{x:.6f},{y:.6f}' for x,y in ring)+'Z' for ring in rings)
  return poly,d
 if g.geom_type=='MultiPolygon':
  vals=[render(p) for p in g.geoms];return MultiPolygon([z[0] for z in vals]),''.join(z[1] for z in vals)
 raise ValueError(g.geom_type)
P={};N={};bad=[]
for c,x in old.items():
 z=raw[c]
 try:p,d=render(z)
 except Exception:bad.append(c);continue
 if not z.is_valid or not p.is_valid or p.is_empty:bad.append(c);continue
 a=x.copy();a.update(d=d,box=list(p.bounds),center=list(p.centroid.coords[0]),canonicalSource='nlsc-2026-11-26-unsimplified')
 if not p.covers(Point(a['labelAnchor'])):a['labelAnchor']=list(p.representative_point().coords[0])
 P[c]=p;N[c]=a
lookup=collections.defaultdict(list)
for c,a in meta.items():
 if c.startswith('65000'):lookup[(a['TOWNNAME'],a['VILLNAME'])].append(c)
q=json.load(open('ntp-scope-proof.json'));memo={};acc={};hold={}; pcodes=list(P); ptr=STRtree(list(P.values()))
for b,rows in q['accepted'].items():
 acc[b]=[];hold[b]=[]
 for x in rows:
  ids=[]
  for n in x['members']:
   name=n
   if x['town']=='瑞芳區' and n in {'濓洞里','濓新里'}:
    alias={'濓洞里':('濂洞里','028'),'濓新里':('濂新里','027')}[n]; name,li=alias
    assert any(q[0]=='120' and q[1]==li and q[2]==n for rows in x['officialScope'].values() for q in rows)
    assert lookup[(x['town'],name)]==['65000120'+li]
   ids.append(lookup[(x['town'],name)])
  if any(len(z)!=1 or z[0] not in P for z in ids):hold[b].append({'row':x,'reason':'missing or invalid raw geometry','ids':ids});continue
  group=[z[0] for z in ids];defects=[]
  for c in group:
   if c not in memo:
    g=raw[c];p=P[c];a=meta[c];m1=transform(project,g);ov=[];invalid=[];ro=[]
    for ind in tr.query(g):
     k=codes[ind]
     if k==c:continue
     h=raw[k]
     if not h.is_valid:invalid.append(k);continue
     area=m1.intersection(transform(project,h)).area
     if area>0.0001:ov.append([k,area])
    for j in ptr.query(p):
     k=pcodes[j];h=P[k]
     if k!=c and p.intersection(h).area>1e-9:ro.append(k)
    memo[c]={'county':a['COUNTYNAME'],'town':a['TOWNNAME'],'name':a['VILLNAME'],'rawOverlap':ov,'invalidNeighbors':invalid,'renderOverlap':ro}
   z=memo[c]
   if z['rawOverlap'] or z['invalidNeighbors'] or z['renderOverlap']:defects.append([c,z])
  if defects:hold[b].append({'row':x,'reason':'geometry collision','defects':defects});continue
  u=unary_union([P[c] for c in group])
  if not u.is_valid or u.area<=0:hold[b].append({'row':x,'reason':'invalid union'});continue
  acc[b].append({**x,'mapCodes':group,'mapNames':[N[c]['name'] for c in group],'unionArea':u.area})
 print(b,len(acc[b]),'groups',sum(len(r['members']) for r in acc[b]),'members','held',[(x['row']['id'],x['reason'])for x in hold[b]])
print('canonical valid',len(N),'held invalid raw',bad)
Path('ntp-geometry-proof.json').write_text(json.dumps({'sourceSHA256':sha('nlsc.zip'),'date':'2026-11-26','electionDayLegalBoundary':False,'countyFeatureCount':len(old),'geometryValid':len(N),'heldInvalid':bad,'geometry':memo,'accepted':acc,'held':hold},ensure_ascii=False,separators=(',',':'))+'\n')
Path('ntp-canonical-partial.json').write_text(json.dumps([N[c] if c in N else old[c] for c in sorted(old)],ensure_ascii=False,separators=(',',':'))+'\n')

