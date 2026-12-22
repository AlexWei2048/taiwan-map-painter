from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib,collections as C
gdal.UseExceptions()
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


src=json.load(open('preflight.json'))['10003'];pm=json.load(open('taoyuan-reference-match.json'));geoPath=Path('68000-geo-10012.json');ds=ogr.Open('TopoJSON:'+str(geoPath));raw={}
for f in ds.GetLayer():raw[f.GetField('id')]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
features={};gNew={};bounds={};held={k:v[0] for k,v in pm['held'].items()};known={}
for k,(gid,oldgid,oldarea,newarea,newname) in pm['matched'].items():
 u=src['rows'][k];a,b,g=raw[gid];known[oldgid]=k
 if not g.IsValid():held[k]='raw_geometry_invalid';continue
 center=(120.97,23.60,275,300);g6,path6=render(g,6);g8,path8=render(g,8)
 if not g8 or not g8.IsValid():held[k]='projected8_invalid';continue
 if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,n=g6,path6,6
 else:gg,path,n=g8,path8,8
 if gg.GetArea()<=0:held[k]='zero_geometry_area';continue
 x0,x1,y0,y1=gg.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
 features[oldgid]=dict(id=oldgid,geoOriginalId=gid,nameOfficial=u['nameOfficial'],geoNameOfficial=a,townId=u['risTownCode'],originalReportingKey=k,d=path,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()))
 gNew[oldgid]=gg;bounds[oldgid]=gg.GetEnvelope()
ids=sorted(gNew,key=lambda k:bounds[k][0]);pairs=0;badpairs=[];bad=set()
for i,k in enumerate(ids):
 a,b,e,f=bounds[k]
 for j in ids[i+1:]:
  x,y,z,w=bounds[j]
  if x>b:break
  if y<a or w<e or z>f:continue
  pairs+=1;inter=gNew[k].Intersection(gNew[j]);over=inter.GetArea() if inter.GetDimension()==2 else 0
  if over>1e-8:badpairs.append([k,j,over]);bad.update([k,j])
for k in bad:held[known[k]]='projected_material_overlap';features.pop(k,None)
out=Path('10003-render-reference.json');out.write_text(json.dumps([features[x] for x in sorted(features)],ensure_ascii=False,separators=(',',':'))+'\n')
proof={'sourceSHA256':sha(geoPath),'renderSHA256':sha(out),'rawFeatures':len(raw),'matchedExactNameCode':len(pm['matched']),'rendered':len(features),'held':held,'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':badpairs,'referenceDate':'2011-01','exactElectionDayBoundary':False}
x=json.load(open('geometry-proof.json'));x['10003']=proof;Path('geometry-proof.json').write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
print(len(features),len(held),len(badpairs))
