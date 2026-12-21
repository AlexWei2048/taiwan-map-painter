import math,json
from osgeo import ogr
from pathlib import Path
from hashlib import sha256
ogr.UseExceptions()
proof=json.loads(Path('chiayi-county-preflight.json').read_text())
filename='chiayi-county-10012.json'
assert sha256(Path(filename).read_bytes()).hexdigest()==proof['shapeSHA256'][filename]
allow={i:(t,n) for t,n,i in proof['validExactIdentity']}
assert len(allow)==174
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-120.97,lat,-23.60))
 x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polys(g):
 typ=g.GetGeometryName()
 if typ=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polys(g.GetGeometryRef(i))] if typ in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
rd=lambda x:round(x,2)
out=[];loss=[];render_repair=[]
ds=ogr.Open(filename)
for f in ds.GetLayer():
 p=f.items();url_id=p['id']
 if url_id not in allow:continue
 town,nm=allow[url_id]
 assert nm==p['name']
 src=f.GetGeometryRef()
 assert src.IsValid()
 result=ogr.Geometry(ogr.wkbMultiPolygon)
 for p in polys(src):
  part=ogr.Geometry(ogr.wkbPolygon)
  for ri in range(p.GetGeometryCount()):
   s=p.GetGeometryRef(ri);r=ogr.Geometry(ogr.wkbLinearRing);pts=[]
   for j in range(s.GetPointCount()):
    lon,lat,*_=s.GetPoint(j)
    assert 120<lon<122 and 22<lat<26
    pt=tuple(map(rd,pr(lon,lat)))
    if not pts or pts[-1]!=pt:pts.append(pt)
   if len(set(pts))<3:
    loss.append((url_id,ri))
    if ri==0:part=None;break
    continue
   for pt in pts:r.AddPoint_2D(*pt)
   r.CloseRings();part.AddGeometry(r)
  if part is None:continue
  if not part.IsValid():
   render_repair.append(url_id);part=part.MakeValid()
  for q in polys(part):result.AddGeometry(q)
 assert result.GetArea()>0 and result.IsValid(),url_id
 box=result.GetEnvelope();spl=result.PointOnSurface().GetPoint()
 assert result.Contains(ogr.CreateGeometryFromWkt(f'POINT ({spl[0]} {spl[1]})')),url_id
 lines=[]
 for part in polys(result):
  for i in range(part.GetGeometryCount()):
   s=part.GetGeometryRef(i)
   lines.append('M'+'L'.join(','.join(map(str,map(rd,s.GetPoint(j)[:2]))) for j in range(s.GetPointCount()-1))+'Z')
 out.append({'id':url_id,'county':'嘉义县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
assert len(out)==174 and len({x['id'] for x in out})==174
render=Path('chiayi-county-2010-reference-174.json')
render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
print(len(out),'rounded repairs',sorted(set(render_repair)),'subpixel parts dropped',loss,'SHA256',sha256(render.read_bytes()).hexdigest())
