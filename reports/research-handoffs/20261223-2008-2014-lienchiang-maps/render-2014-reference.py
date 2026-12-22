from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib,collections as C
gdal.UseExceptions()
nameMap={f["nameOfficial"]:f["name"] for f in json.load(open("../../../assets/village-history/2015-10-01/09007.json"))}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def proj(lon,lat,precision):
 cl,cp,tx,ty=center
 l,a,q=map(math.radians,(lon-cl,lat,-cp));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(tx+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(ty-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
def render(g,precision):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y,precision) for x,y,*_ in rr.GetPoints()]
   if len(set(pts))<3:return None,''
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
center=(120.22,26.16,80,80)
p=Path('2014-atlas.json')
assert sha(p)=='235f4e6e181de3d602b3ecdb25181efd6473bb4407221f3dc522e25d82bf453e'
ds=ogr.Open('TopoJSON:'+str(p)); allg={}; features={}; invalid=[]
towns={'09007010':'南竿乡','09007020':'北竿乡','09007030':'莒光乡','09007040':'东引乡'}
for f in ds.GetLayer():
 code=f.GetField('id');name=f.GetField('name');tc=f.GetField('town');g=f.GetGeometryRef().Clone()
 assert code not in allg and g.IsValid() and code.startswith(tc)
 g6,d6=render(g,6);g8,d8=render(g,8)
 if not g8 or not g8.IsValid():invalid.append(code);continue
 gg,d,n=(g6,d6,6) if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5 else (g8,d8,8)
 assert gg.GetArea()>0
 allg[code]=gg
 box=gg.GetEnvelope();x0,x1,y0,y1=box;pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
 features[code]=dict(id=code,county='连江县',name=nameMap[name],nameOfficial=name,town=towns[tc],townId=tc,scope=towns[tc]+nameMap[name],d=d,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()))
pairs=[];bad=set()
for i,k in enumerate(sorted(allg)):
 for j in sorted(allg)[i+1:]:
  overlap=allg[k].Intersection(allg[j]).GetArea()
  if overlap>1e-8:pairs.append([k,j,overlap]);bad.update([k,j])
valid=[f for k,f in sorted(features.items()) if k not in bad]
Path('2014-matsu-render.json').write_text(json.dumps(valid,ensure_ascii=False,separators=(',',':'))+'\n')
Path('geometry-validation.json').write_text(json.dumps(dict(raw=22,valid=len(valid),invalid=invalid,overlap=pairs,sourceSHA256=sha(p),renderSHA256=sha('2014-matsu-render.json'),exactElectionDayBoundary=False),ensure_ascii=False,indent=2)+'\n')
print(Path('geometry-validation.json').read_text())
