import json,math,glob,collections,hashlib,os
from osgeo import ogr
ogr.UseExceptions()
src=ogr.Open('/tmp/review1930/nlsc/VILLAGE_NLSC_1151126.shp');layer=src.GetLayer()
sha=hashlib.sha256(open('/tmp/review1930/nlsc/nlsc.zip','rb').read()).hexdigest();assert sha=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
sh={f['VILLCODE']:f.GetGeometryRef().Clone() for f in layer}
old={f['id']:f for p in glob.glob('/tmp/review1930/candidate-input/map-villages-current-*.json') for f in json.load(open(p)) if f['id'].startswith(('10007',))}
towns=json.load(open('/tmp/verify1319/cache/assets/map-base.json'))['towns']
extent=(min(t['box'][0] for t in towns)-5,max(t['box'][2] for t in towns)+5,min(t['box'][1] for t in towns)-5,max(t['box'][3] for t in towns)+5)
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
  p,d=render(g.GetGeometryRef(i))
  if bbox(extent,p.GetEnvelope()):m.AddGeometry(p);paths.append(d)
 if not paths:raise ValueError('outlying shapes')
 return m,''.join(paths)
out=collections.defaultdict(list);bad=[];moves=[]
for c in sorted(old):
 assert c in sh
 g,d=render(sh[c]);e=g.GetEnvelope();box=[e[0],e[2],e[1],e[3]]
 if not g.IsValid() or g.IsEmpty():bad.append(c)
 if max(abs(a-b)for a,b in zip(box,old[c]['box']))>.25:moves.append(c)
 f=dict(old[c],d=d,box=box,center=list(g.Centroid().GetPoint_2D()),canonicalSource='nlsc-2026-11-26-unsimplified')
 anchor=ogr.Geometry(ogr.wkbPoint);anchor.AddPoint_2D(*f['labelAnchor'])
 if not g.Contains(anchor):
  p=g if g.GetGeometryName()=='POLYGON' else max((g.GetGeometryRef(i)for i in range(g.GetGeometryCount())),key=lambda x:x.GetArea());f['labelAnchor']=list(p.PointOnSurface().GetPoint_2D())
 out[c[:5]].append(f)
os.makedirs('changhua2026-canonical',exist_ok=True)
for code,rows in out.items():
 path='changhua2026-canonical/'+code+'.json';json.dump(rows,open(path,'w'),ensure_ascii=False,separators=(',',':'));print(code,len(rows),os.path.getsize(path),hashlib.sha256(open(path,'rb').read()).hexdigest())
print('invalid',bad,'bounds moved',moves)
