import json,sys,urllib.request,hashlib,concurrent.futures,math,re,io,zipfile
from osgeo import ogr,gdal,osr
from pathlib import Path
proof=json.loads(Path(__file__).with_name('proof.json').read_text());P=proof['geometrySource'];B='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/eca83a4c6eb301d02dab2954d69459d8da895238/'
F={'nlsc':P['nlsc'],'cec':P['cec'],'canonical':{'url':B+'assets/village-history/2026-11-26-council-canonical/10004.json'},'regional':{'url':B+'assets/village-elections/2026-council-regional/10004.json'},'plains':{'url':B+'assets/village-elections/2026-council-plains/10004.json'},'mountain':{'url':B+'assets/village-elections/2026-council-mountain/10004.json'}}
def f(x):
 b=urllib.request.urlopen(x['url'],timeout=120).read();h=hashlib.sha256(b).hexdigest();assert not x.get('sha256') or x['sha256']==h,(x,h);return b
with concurrent.futures.ThreadPoolExecutor(max_workers=6)as pool:D=dict(zip(F,pool.map(f,F.values())))
gdal.FileFromMemBuffer('/vsimem/nlsc.zip',D['nlsc'])
ds=ogr.Open('/vsizip//vsimem/nlsc.zip/VILLAGE_NLSC_1151126.shp');assert ds
layer=ds.GetLayer();raw={};names={};allraw={}
for feature in layer:
 a=feature.items();code=a['VILLCODE'];g=feature.GetGeometryRef().Clone();allraw[code]=g
 if code.startswith('10004'):raw[code]=g;names[code]=a
print('source raw records',len(raw),file=sys.stderr)
C=json.loads(D['cec']);G={x['id']:x for x in json.loads(D['canonical'])};assert len(G)==len(raw)==193
RG=json.loads(D['regional']);S={b:json.loads(D[b])for b in ('plains','mountain')}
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
# Exact same official source, projected by canonical snapshot formula.
projected={};P2={}
for k,g in raw.items():
 if not g.IsValid():continue
 r=render(g)
 if not r.IsValid():continue
 try:x=parse(G[k])
 except Exception:continue
 if x.IsValid()and ar(r.SymDifference(x))<1e-8:projected[k]=r;P2[k]=x
print('canonical exact',len(P2),file=sys.stderr)
out=[];source=layer.GetSpatialRef().Clone();target=osr.SpatialReference();target.ImportFromEPSG(3826);source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);target.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);proj=osr.CoordinateTransformation(source,target)
for r in P['rows']:
 td=next(x for x in C['depts']if x['deptCode']==r['townCode'][-3:]);assert td['deptName']==r['town'];codes=[];members=[];held=[]
 s=S[r['ballot']];u=next(x for x in s['units']if x['id']==r['unitId']);assert u['printedVillageLabels']==r['labels'];used={v[0]for v in s['scopedReference']['unitCodes'].values()};used|={v[0]for a in s['wholeGroupReference2026']['unitCodes'].values()for v in a}
 for n in r['labels']:
  m=[x for x in td['lis']if x['liName']==n];assert len(m)==1
  code=r['townCode']+m[0]['liCode'];codes.append(code);a=names[code];f=G[code]
  assert a['VILLNAME']==n and a['TOWNNAME']==r['town'] and f['townId']==r['townCode'],(code,a)
  regional=[x for x in RG['units']if x.get('cecTownId')==td['deptCode']and x.get('cecVillageId')==m[0]['liCode'] and x['nameOfficial']==n and x.get('referenceMapId')==code]
  assert len(regional)==1
  if code in used:held.append('already used '+code)
  if code not in P2:held.append('canonical invalid/mismatch '+code);continue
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
  members.append({'code':code,'official':n,'mapName':f['name'],'regionalId':regional[0]['id'],'area':ar(v),'rawExactProjectedSymDiff':ar(projected[code].SymDifference(v))})
 if len(members)==len(codes):
  z=P2[codes[0]]
  for k in codes[1:]:z=z.Union(P2[k])
  assert z.IsValid() and abs(ar(z)-sum(ar(P2[k])for k in codes))<1e-7
  union=ar(z)
 else:union=None
 out.append({'ballot':r['ballot'],'unitId':r['unitId'],'members':members,'codes':codes,'unionArea':union,'held':held})
result={'sources':{k:hashlib.sha256(v).hexdigest()for k,v in D.items()},'rawFeatures':len(raw),'canonicalVerified':len(P2),'rows':out}
assert result==proof['geometry'];assert all(not x['held']for x in out)
print('CEC original codes and registered NLSC snapshot, 193/193 exact source polygons, all 6 original map scopes strictly verified.')
