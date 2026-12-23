import json,math,hashlib,collections,pathlib
from osgeo import ogr,osr
ogr.UseExceptions()
D=pathlib.Path('/tmp/review1930/nlsc')
SHA='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
assert hashlib.sha256((D/'nlsc.zip').read_bytes()).hexdigest()==SHA
src=ogr.Open(str(D/'VILLAGE_NLSC_1151126.shp'));layer=src.GetLayer();srs=layer.GetSpatialRef();srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);dst=osr.SpatialReference();dst.ImportFromEPSG(3826);dst.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER);ct=osr.CoordinateTransformation(srs,dst)
sh={}
for f in layer:
 c=f['VILLCODE'];g=f.GetGeometryRef().Clone();sh[c]=(g.GetEnvelope(),g,f['TOWNCODE'],f['VILLNAME'])
def bbox(a,b):return a[0]<b[1] and a[1]>b[0] and a[2]<b[3] and a[3]>b[2]
def project(x,y):
 lam,phi,dp=map(math.radians,(x-120.97,y,-23.60));a,b,c=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi);k=c*math.cos(dp)+a*math.sin(dp)
 return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
def render(g):
 if g.GetGeometryName()=='POLYGON':
  p=ogr.Geometry(ogr.wkbPolygon);paths=[]
  for i in range(g.GetGeometryCount()):
   pts=[project(*xy[:2]) for xy in g.GetGeometryRef(i).GetPoints()];pts=[p for j,p in enumerate(pts) if j==0 or pts[j-1]!=p];assert len(set(pts))>=3
   r=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:r.AddPoint_2D(x,y)
   r.CloseRings();p.AddGeometry(r);paths.append('M'+'L'.join(f'{x:.6f},{y:.6f}' for x,y in pts)+'Z')
  return p,''.join(paths)
 m=ogr.Geometry(ogr.wkbMultiPolygon);paths=[]
 for i in range(g.GetGeometryCount()):
  p,d=render(g.GetGeometryRef(i));m.AddGeometry(p);paths.append(d)
 return m,''.join(paths)
def raw(c):
 g=sh[c][1].Clone();g.Transform(ct);return g
groups=json.load(open('taipei-combined-screen.json'))
zeros=json.load(open('786-eight-zero-proof.json'))
cs={id[0] for x in groups if x['eligible'] for id in x['codes']}|{x['refCode']for x in zeros}
rawmemo={};rmemo={};out=[]
def getraw(c):
 if c not in rawmemo:rawmemo[c]=raw(c)
 return rawmemo[c]
def getrender(c):
 if c not in rmemo:rmemo[c]=render(sh[c][1])
 return rmemo[c]
for c in sorted(cs):
 old=sh[c];g=getraw(c);p,d=getrender(c);a=[];b=[];bad=[]
 for k,(en,other,t,n) in sh.items():
  if k==c or not bbox(old[0],en):continue
  q=getraw(k);z,zd=getrender(k)
  if not(q.IsValid() and z.IsValid()):bad.append(k);continue
  i=g.Intersection(q);ar=i.GetArea() if i.GetDimension()==2 else 0
  j=p.Intersection(z);ap=j.GetArea() if j.GetDimension()==2 else 0
  if ar>0.0001:a.append([k,ar])
  if ap>1e-9:b.append([k,ap])
 out.append({'code':c,'name':old[3],'rawValid':bool(g.IsValid()),'renderValid':bool(p.IsValid()),'rawOverlaps':a,'renderOverlaps':b,'invalidNeighbors':bad})
good={r['code'] for r in out if r['rawValid'] and r['renderValid'] and not(r['rawOverlaps'] or r['renderOverlaps'] or r['invalidNeighbors'])}
for x in groups:x['sameVersionGeometrySafe']=x['eligible'] and all(k[0] in good for k in x['codes'])
for x in zeros:x['sameVersionGeometrySafe']=x['refCode'] in good
summary={'zeros':zeros,'referenceDate':'2026-11-26','sourceSha256':SHA,'sourceFeatures':len(sh),'uniqueCandidates':len(cs),'safe':sorted(good),'records':out,'groups':groups}
json.dump(summary,open('taipei-combined-geometry-proof.json','w'),ensure_ascii=False,indent=1)
print('SAME VERSION',len(sh),len(cs),len(good),'groups',sum(x['sameVersionGeometrySafe'] for x in groups),'/',len(groups))
for r in out:
 if r['code'] not in good:print(r)
