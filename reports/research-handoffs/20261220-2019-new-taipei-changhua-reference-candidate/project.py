import json,math,hashlib,collections
from pathlib import Path
from osgeo import ogr
ogr.UseExceptions()
def read(p):return json.loads(Path(p).read_text())
def pp(lon,lat):
 lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
 return 275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),300-10000*math.atanh(z*math.cos(dp)+x*math.sin(dp))
def polylist(g):
 if g.GetGeometryName()=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polylist(g.GetGeometryRef(i))] if g.GetGeometryName() in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
def point(x,y):return [round(x,2),round(y,2)]
proof=read('proof.json')
meta={}
for c in ('65000','10007'):
 src=read(c+'-lonlat.geojson')
 x=proof['contests'][c]
 byCode={code:dict(county=('新北市' if c=='65000' else '彰化县'),name=name,nameOfficial=name,town=town,townCode=code[:8]) for town,name,code,sourceName in x['matched']}
 src['features']=[f for f in src['features'] if f['properties']['id'] in byCode]
 assert set(f['properties']['id'] for f in src['features'])==set(byCode)
 out=[]; repaired=[];roundedRepair=[];off=[];ignored=[]
 for f in src['features']:
  a=f['properties'];code=a['id'];v=byCode[code]
  raw=ogr.CreateGeometryFromJson(json.dumps(f['geometry']))
  if not raw.IsValid():repaired.append(code);raw=raw.MakeValid()
  mapped=ogr.Geometry(ogr.wkbMultiPolygon)
  for p in polylist(raw):
   q=ogr.Geometry(ogr.wkbPolygon)
   for i in range(p.GetGeometryCount()):
    old=p.GetGeometryRef(i);r=ogr.Geometry(ogr.wkbLinearRing);last=None;distinct=set()
    for j in range(old.GetPointCount()):
     lon,lat,*_=old.GetPoint(j);assert 118<lon<125 and 22<lat<26
     xy=tuple(point(*pp(lon,lat)))
     if xy!=last:r.AddPoint_2D(*xy);distinct.add(xy);last=xy
    if len(distinct)<3:
     if i==0:q=None;break
     ignored.append([code,'subpixel interior ring']);continue
    r.CloseRings();q.AddGeometry(r)
   if q is None:ignored.append([code,'subpixel detached part']);continue
   x0,x1,y0,y1=q.GetEnvelope()
   if not q.IsValid(): roundedRepair.append(code); q=q.MakeValid()
   for ppq in polylist(q):mapped.AddGeometry(ppq)
  assert mapped.GetGeometryCount()>0 and mapped.IsValid() and mapped.GetArea()>0,code
  path=[]
  for part in polylist(mapped):
   for i in range(part.GetGeometryCount()):
    r=part.GetGeometryRef(i);path.append('M'+'L'.join(','.join(str(round(z,2)) for z in r.GetPoint(j)[:2]) for j in range(r.GetPointCount()-1))+'Z')
  x0,x1,y0,y1=mapped.GetEnvelope();cen=mapped.Centroid().GetPoint();pos=mapped.PointOnSurface().GetPoint();assert mapped.Contains(ogr.CreateGeometryFromWkt(f'POINT ({pos[0]} {pos[1]})')),code
  out.append(dict(id=code,county=v['county'],name=v['name'],nameOfficial=v['nameOfficial'],town=v['town'],townId=v['townCode'],scope=v['town']+v['name'],d=''.join(path),box=[x0,y0,x1,y1],center=point(*cen[:2]),labelAnchor=point(*pos[:2])))
 out.sort(key=lambda x:x['id'])
 Path(f'{c}-render.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 meta[c]=dict(count=len(out),codeAndNameMatches=len(out),inputSHA256=hashlib.sha256(Path(f'{c}.json').read_bytes()).hexdigest(),repairIds=repaired,roundedRepairIds=sorted(set(roundedRepair)),distantParts=off,subpixelDropped=ignored,renderSHA256=hashlib.sha256(Path(f'{c}-render.json').read_bytes()).hexdigest())
print(meta)
Path('checked-geometry.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
