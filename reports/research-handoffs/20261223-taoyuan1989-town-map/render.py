import json,hashlib,math
from osgeo import ogr,gdal
from collections import defaultdict
from pathlib import Path
gdal.UseExceptions()
src=Path('geo.json')
assert hashlib.sha256(src.read_bytes()).hexdigest()=='c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7'
ds=ogr.Open('TopoJSON:'+str(src)); raw=defaultdict(list);repairs={}
for f in ds.GetLayer():
 k=f.GetField('id'); g=f.GetGeometryRef().Clone()
 if not g.IsValid():
  assert k in ['68000040020','68000040038'];oldArea=g.GetArea();z=g.MakeValid()
  if z.GetGeometryName()=='GEOMETRYCOLLECTION':
   a=ogr.Geometry(ogr.wkbMultiPolygon)
   for part in z:
    if part.GetGeometryName()=='POLYGON':a.AddGeometry(part)
    elif part.GetGeometryName()=='MULTIPOLYGON':
     for poly in part:a.AddGeometry(poly)
    else:assert part.GetDimension()<2
   z=a
  assert z.IsValid() and abs(z.GetArea()-oldArea)/oldArea<1e-6
  repairs[k]={'areaBefore':oldArea,'areaAfter':z.GetArea(),'relativeDelta':abs(z.GetArea()-oldArea)/oldArea};g=z
 assert g.IsValid() and g.GetArea()>0
 raw[k[:8]].append((k,g))
expected={f'68000{i:02d}0':(n,c) for i,(n,c) in enumerate(zip(['桃園市','中壢市','大溪鎮','楊梅鎮','蘆竹鄉','大園鄉','龜山鄉','八德鄉','龍潭鄉','平鎮鄉','新屋鄉','觀音鄉','復興鄉'],[76,85,27,41,26,18,30,48,30,46,23,23,10]),1)}
assert set(raw)==set(expected)
def proj(lon,lat):
 l,a,q=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(275+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),8),round(300-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),8)
def render(g):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y) for x,y,*_ in rr.GetPoints()]
   assert len(set(pts))>=3
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
out=[];gg={}
for k,(name,count) in expected.items():
 members=raw[k]; assert len(members)==count and len({i for i,g in members})==count
 u=members[0][1].Clone()
 for _,g in members[1:]:u=u.Union(g)
 assert u.IsValid() and u.GetArea()>0
 h,d=render(u);assert h.IsValid() and h.GetArea()>0
 diff=sum(g.GetArea() for _,g in members)-u.GetArea()
 assert abs(diff)/u.GetArea()<0.001
 x0,x1,y0,y1=h.GetEnvelope();point=lambda g:list(g.GetPoint()[:2])
 out.append(dict(id='10003'+k[5:],county='桃园县',townOfficial=name,memberIds=sorted(i for i,g in members),d=d,box=[x0,y0,x1,y1],center=point(h.Centroid()),labelAnchor=point(h.PointOnSurface()),historicalReferenceDate='2011-01-01',exactElectionDayBoundary=False));gg[k]=h
for i,k in enumerate(gg):
 for j in list(gg)[i+1:]:assert gg[k].Intersection(gg[j]).GetArea()<1e-7,(k,j)
Path('towns.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print(repairs);print([(x['townOfficial'],len(x['memberIds'])) for x in out]);print(hashlib.sha256(Path('towns.json').read_bytes()).hexdigest())
