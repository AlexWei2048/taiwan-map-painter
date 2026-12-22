from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib
gdal.UseExceptions()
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
p=Path('geo-2011-09007.json');sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha(p)=='4b42f538b7af508260a16e27a79e46e065cb71aa1c182e190666e507060e119b'
ds=ogr.Open('TopoJSON:'+str(p));raw={};names={}
for f in ds.GetLayer():
 k=f.GetField('id');raw[k]=f.GetGeometryRef().Clone();names[k]=f.GetField('name')
assert len(raw)==22 and all(g.IsValid() for g in raw.values())
ids=['0900701000'+str(i) for i in range(4,10)]
assert [names[k] for k in ids]==['清水村','仁愛村','津沙村','馬祖村','珠螺村','四維村']
u=raw[ids[0]].Clone()
for k in ids[1:]:u=u.Union(raw[k])
assert u.IsValid() and u.GetArea()>0
rawOutside={k:u.Intersection(g).GetArea() for k,g in raw.items() if k not in ids};assert max(rawOutside.values())<1e-13
g8,d8=render(u,8);assert g8 and g8.IsValid() and g8.GetArea()>0
g6,d6=render(u,6);g,dpath,prec=(g8,d8,8)
outside={k:g.Intersection(render(v,8)[0]).GetArea() for k,v in raw.items() if k not in ids};assert max(outside.values())<1e-8
# Check projection tolerance near shared boundary; all outside shapes zero materially.
inside=sum(raw[k].GetArea() for k in ids);overlap=inside-u.GetArea()
x0,x1,y0,y1=g.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
shape=dict(id='09007010-201101-six-village-union',county='连江县',town='南竿乡',townId='09007010',name='清水村、仁爱村、津沙村、马祖村、珠螺村、四维村',memberIds=ids,memberNames=[names[k] for k in ids],d=dpath,box=[x0,y0,x1,y1],center=pt(g.Centroid()),labelAnchor=pt(g.PointOnSurface()),historicalReferenceDate='2011-01-01',exactElectionDayBoundary=False)
Path('whole-group-union.json').write_text(json.dumps(shape,ensure_ascii=False,separators=(',',':'))+'\n')
proof=dict(sourceSHA256=sha(p),renderSHA256=sha('whole-group-union.json'),members=ids,rawUnionValid=u.IsValid(),projectionValid=g.IsValid(),rawArea=u.GetArea(),rawSumArea=inside,internalOverlapArea=overlap,internalOverlapFraction=overlap/inside,rawOutsideOverlapMax=max(rawOutside.values()),projectedOutsideOverlapMax=max(outside.values()),precision=prec,decision='group-only union eliminates internal overlapping edges; no standalone member geometry, no individual assignments; exact election-day boundary unsupported')
Path('union-verification.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof,ensure_ascii=False,indent=2))
