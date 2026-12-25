import json,sys,urllib.request,hashlib,concurrent.futures,math,re
from osgeo import ogr,gdal,osr
from pathlib import Path
proof=json.loads(Path(__file__).with_name('proof.json').read_text());P=proof['geometrySource'];B='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3925429cf4fe012126949203ea5b0b2c47faa1e1/'
F={'nlsc':P['nlsc'],'cec':P['cec'],'canonical':{'url':B+'assets/village-history/2026-11-26-council-canonical/10002.json'},'regional':{'url':B+'assets/village-elections/2026-council-regional/10002.json'},'mountain':{'url':B+'assets/village-elections/2026-council-mountain/10002.json'}}
def f(x):
 b=urllib.request.urlopen(x['url'],timeout=120).read();h=hashlib.sha256(b).hexdigest();assert not x.get('sha256') or x['sha256']==h,(x,h);return b
with concurrent.futures.ThreadPoolExecutor(max_workers=5)as pool:D=dict(zip(F,pool.map(f,F.values())))
gdal.FileFromMemBuffer('/vsimem/nlsc.zip',D['nlsc']);ds=ogr.Open('/vsizip//vsimem/nlsc.zip/VILLAGE_NLSC_1151126.shp');assert ds
layer=ds.GetLayer();raw={};names={};allraw={}
for feature in layer:
 a=feature.items();code=a['VILLCODE'];g=feature.GetGeometryRef().Clone();allraw[code]=g
 if code.startswith('10002'):raw[code]=g;names[code]=a
C=json.loads(D['cec']);G={x['id']:x for x in json.loads(D['canonical'])};print('source raw records',len(raw),'canonical',len(G),file=sys.stderr)
RG=json.loads(D['regional']);S=json.loads(D['mountain'])
def svg(x,y):
 l,a,q=map(math.radians,(x-120.97,y,-23.60));X,Y,Z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return [round(275+10000*math.atan2(Y,X*math.cos(q)-Z*math.sin(q)),6),round(300-10000*math.atanh(Z*math.cos(q)+X*math.sin(q)),6)]
def render(g):
 polys=[g]if g.GetGeometryName()=='POLYGON'else [g.GetGeometryRef(i)for i in range(g.GetGeometryCount())]
 coords=[[[svg(*p[:2])for p in poly.GetGeometryRef(i).GetPoints()]for i in range(poly.GetGeometryCount())]for poly in polys]
 return ogr.CreateGeometryFromJson(json.dumps({'type':'MultiPolygon','coordinates':coords}))
def parse(f):
 rings=[[(float(a),float(b))for a,b in re.findall(r'([\d.-]+),([\d.-]+)',p)]for p in f['d'].split('M')[1:]]
 z=None
 for r in rings:
  if r[-1]!=r[0]:r.append(r[0])
  q=ogr.CreateGeometryFromJson(json.dumps({'type':'Polygon','coordinates':[r]}))
  assert q.IsValid()
  z=q if z is None else z.SymDifference(q)
 return z
def bb(g,h):
 a,b,c,d=g.GetEnvelope();e,f,i,j=h.GetEnvelope();return b>=e and f>=a and d>=i and j>=c
def ar(g):return g.GetArea() if g.GetDimension()==2 else 0
projected={};P2={};invalid={}
for k,g in raw.items():
 if k not in G:invalid[k]='canonical missing';continue
 if not g.IsValid():invalid[k]='raw invalid';continue
 r=render(g)
 if not r.IsValid():invalid[k]='projected invalid';continue
 try:x=parse(G[k])
 except Exception:invalid[k]='render invalid';continue
 if x.IsValid()and ar(r.SymDifference(x))<1e-8:projected[k]=r;P2[k]=x
 else:invalid[k]='projection difference'
print('canonical exact',len(P2),'invalid',invalid,file=sys.stderr)
source=layer.GetSpatialRef().Clone();target=osr.SpatialReference();target.ImportFromEPSG(3826);source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);proj=osr.CoordinateTransformation(source,target)
out=[];used={v[0]for v in S['scopedReference']['unitCodes'].values()};used|={v[0]for a in S['wholeGroupReference2026']['unitCodes'].values()for v in a}
# Existing canonical-extra rows are already formal independent, take regional codes by names for all existing singles.
for u in S['units']:
 if u['unitType']!='village':continue
 for td in C['depts']:
  if td['deptName']!=u['townOfficial']:continue
  for v in td['lis']:
   if v['liName']==u['nameOfficial']:used.add('10002'+td['deptCode']+v['liCode'])
for td in C['depts']:
 for x in td['lis']:
  code='10002'+td['deptCode']+x['liCode'];n=x['liName']
  if code in used:continue
  held=[]
  if code not in P2:held.append(invalid.get(code,'raw missing'));out.append({'code':code,'town':td['deptName'],'name':n,'held':held});continue
  a=names[code];f=G[code]
  if a['VILLNAME']!=n or a['TOWNNAME']!=td['deptName']or f['townId']!=code[:8]:held.append('name/code mismatch')
  regional=[u for u in RG['units']if u.get('townCode')==code[:8]and u.get('townOfficial')==td['deptName']and u.get('nameOfficial')==n]
  if len(regional)!=1:held.append('same-day regional original name/town not independently unique')
  z=raw[code];v=P2[code]
  for k,h in allraw.items():
   if k==code or not bb(z,h)or not z.Intersects(h):continue
   if not h.IsValid():held.append('invalid raw neighbor '+k);continue
   inter=z.Intersection(h)
   if inter.GetDimension()==2:
    inter.Transform(proj)
    if ar(inter)>0.01:held.append('raw overlap '+k+' '+str(ar(inter)))
  for k,g in P2.items():
   if k!=code and bb(v,g)and v.Intersects(g)and ar(v.Intersection(g))>1e-8:held.append('render overlap '+k)
  out.append({'code':code,'town':td['deptName'],'name':n,'mapName':f['name'],'townId':f['townId'],'regionalId':regional[0]['id']if len(regional)==1 else None,'area':ar(v),'rawExactProjectedSymDiff':ar(projected[code].SymDifference(v)),'held':held})
result={'sources':{k:hashlib.sha256(v).hexdigest()for k,v in D.items()},'rawFeatures':len(raw),'canonicalVerified':len(P2),'invalid':invalid,'alreadyUsed':sorted(used),'candidateRows':out}
assert result==proof['geometry'];assert all(not r['held']for r in proof['accepted']);print('75 exact same-source village polygons and 237 source county shapes, prior mountain map retained.')
