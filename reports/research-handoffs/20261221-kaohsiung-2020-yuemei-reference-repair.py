"""Reproject the seven Mayoral by-election reference polygons from pinned 2019 TopoJSON.
Usage: python3 replay.py atlas108.json PRE_REPAIR_MAP.json 2019_COUNTY_MAP.json OUTPUT_MAP.json
Requires GDAL Python bindings. The input atlas and exact pre-repair commit are documented in the receipt.
"""
import sys
if len(sys.argv) != 5: raise SystemExit(__doc__)
import json,math,re,pathlib,collections,hashlib
from osgeo import ogr
P=pathlib.Path
a=json.loads(P(sys.argv[1]).read_text()); f=a['objects']['64000']['geometries']; props={g['properties']['id']:g for g in f}; target='64000340006'
sx,sy=a['transform']['scale']; tx,ty=a['transform']['translate']; arcs=[]
for arc in a['arcs']:
 x=y=0; ss=[]
 for dx,dy in arc:
  x+=dx;y+=dy; ss.append((x*sx+tx,y*sy+ty))
 arcs.append(ss)
def project(lon,lat):
 lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.6))
 x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
 k=z*math.cos(dp)+x*math.sin(dp)
 return 275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),300-10000*math.atanh(k)
def rings(idx):
 out=[]
 for i in idx:
  r=arcs[i] if i>=0 else arcs[~i][::-1]
  if out:assert out[-1]==r[0]
  out.extend(r if not out else r[1:])
 assert out[0]==out[-1]
 return out
def make(r):
 return ogr.CreateGeometryFromWkt('POLYGON(('+','.join(' '.join(str(v) for v in pt) for pt in r)+'))')
def shape(g):
 ar=g['arcs']
 return [ar] if g['type']=='Polygon' else ar
def build(id,old):
 g=props[id]; polys=[]; paths=[]; src=[]
 for poly in shape(g):
  rr=[[tuple(round(z,5) for z in project(*c)) for c in rings(arc)] for arc in poly]
  polys.append('('+','.join('('+','.join(' '.join(map(str,pt)) for pt in ring)+')' for ring in rr)+')')
  paths.extend('M'+'L'.join(','.join(map(str,pt)) for pt in ring)+'Z' for ring in rr)
  src.append(poly)
 geom=ogr.CreateGeometryFromWkt('MULTIPOLYGON('+','.join(polys)+')')
 assert geom.IsValid() and geom.GetArea()>0,id
 x0,x1,y0,y1=geom.GetEnvelope()
 box=[x0,y0,x1,y1]
 assert max(abs(a-b) for a,b in zip(old['box'],box))<=.012,(id,old['box'],box)
 c=geom.Centroid(); l=geom.PointOnSurface()
 return {**old,'d':''.join(paths),'box':box,'center':[round(c.GetX(),5),round(c.GetY(),5)],'labelAnchor':[round(l.GetX(),5),round(l.GetY(),5)]},geom,src
prev=json.loads(P(sys.argv[2]).read_text())
old={x['id']:x for x in prev}
orig=json.loads(P(sys.argv[3]).read_text())
old[target]={**next(x for x in orig if x['id']==target),'town':'杉林區'}
ids=set(old)
assert len(ids)==127
neighbor={target}
tarcs={i if i>=0 else ~i for i in props[target]['arcs'][0]}
for code in ids:
 for po in shape(props[code]):
  if any((i if i>=0 else ~i) in tarcs for arc in po for i in arc): neighbor.add(code)
assert len(neighbor)==7,neighbor
new=[]; geos={}; arc_users=collections.defaultdict(set); subset={}
for code in sorted(ids):
 if code not in neighbor:
  new.append(old[code]);continue
 assert props[code]['properties']['id']==code
 item,geom,src=build(code,old[code])
 new.append(item);geos[code]=geom;subset[code]=props[code]
 for i in (i for po in src for r in po for i in r):
  arc_users[i if i>=0 else ~i].add(code)
edges=set()
for arc,codes in arc_users.items():
 for x in codes:
  for y in codes:
   if x<y: edges.add((x,y))
for x,y in edges:
 area=geos[x].Intersection(geos[y]).GetArea()
 assert area<1e-9,(x,y,area)
print('geometry valid',len(geos),'neighbor pairs with no area overlap',len(edges))
assert len(new)==127 and len(edges)==12
P(sys.argv[4]).write_text(json.dumps(new,ensure_ascii=False,separators=(',',':'))+'\n')
