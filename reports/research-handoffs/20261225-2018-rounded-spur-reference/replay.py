"""Read-only replay of the six rounded zero-area spur reference shapes.
Usage: /usr/bin/python3 replay.py RAW_DIR REPO_ROOT
RAW_DIR has 10009.json and 65000.json from the exact source URLs in proof.json.
Requires GDAL/OGR.
"""
import sys,json,re,math,hashlib,pathlib
from osgeo import ogr
ogr.UseExceptions()
rawdir=pathlib.Path(sys.argv[1]);repo=pathlib.Path(sys.argv[2]);proof=json.loads(pathlib.Path(__file__).with_name('proof.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def proj(lon,lat):
 lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.6));x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi);k=z*math.cos(dp)+x*math.sin(dp)
 return 275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),300-10000*math.atanh(k)
def svggeom(d):
 rings=[]
 for r in d.strip().split('Z'):
  if not r.strip():continue
  pts=re.findall(r'(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)',r)
  if pts[0]!=pts[-1]:pts.append(pts[0])
  rings.append('('+','.join(' '.join(pt) for pt in pts)+')')
 return ogr.CreateGeometryFromWkt('POLYGON('+','.join(rings)+')')
for c,p in proof['geometry'].items():
 rawpath=rawdir/(c+'.json');oldpath=repo/p['baseFile'];sup=repo/p['supplementFile'];assert sha(rawpath)==p['sourceSHA256'] and sha(oldpath)==p['baseSHA256'] and sha(sup)==p['supplementSHA256']
 a=json.loads(rawpath.read_text());props={g['properties']['id']:g for g in a['objects'][c]['geometries']};sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate'];arcs=[]
 for ar in a['arcs']:
  x=y=0;pts=[]
  for dx,dy in ar:x+=dx;y+=dy;pts.append((x,y))
  arcs.append(pts)
 def ring(ix):
  o=[]
  for j in ix:
   r=arcs[j] if j>=0 else arcs[~j][::-1]
   if o:assert o[-1]==r[0]
   o.extend(r if not o else r[1:])
  assert o[0]==o[-1];return o
 def polys(g):return [g['arcs']] if g['type']=='Polygon' else g['arcs']
 def edges(g):return set(j if j>=0 else ~j for po in polys(g) for r in po for j in r)
 def points(r,dp=None):
  p=[(x*sx+tx,y*sy+ty) for x,y in r]
  if dp is not None:p=[tuple(round(z,dp) for z in proj(*pt)) for pt in p]
  return [pt for i,pt in enumerate(p) if i==0 or pt!=p[i-1]]
 def geom(g,dp=None):
  pp=[]
  for po in polys(g):
   rr=[points(ring(r),dp) for r in po]
   pp.append('('+','.join('('+','.join(' '.join(map(str,pt)) for pt in r)+')' for r in rr)+')')
  return ogr.CreateGeometryFromWkt('MULTIPOLYGON('+','.join(pp)+')')
 old={g['id']:g for g in json.loads(oldpath.read_text())};assert json.loads(sup.read_text())==p['shapes']
 for s in p['shapes']:
  id=s['id'];t=props[id];v=p['verification'][id];assert id not in old
  raw,high,two=geom(t),geom(t,5),geom(t,2);assert raw.IsValid() and high.IsValid() and not two.IsValid()
  m=two.MakeValid();assert m.GetGeometryName()=='GEOMETRYCOLLECTION' and sorted(m.GetGeometryRef(i).GetGeometryName() for i in range(m.GetGeometryCount()))==['LINESTRING','POLYGON']
  shape=next(m.GetGeometryRef(i) for i in range(m.GetGeometryCount()) if m.GetGeometryRef(i).GetGeometryName()=='POLYGON');line=next(m.GetGeometryRef(i) for i in range(m.GetGeometryCount()) if m.GetGeometryRef(i).GetGeometryName()=='LINESTRING')
  assert shape.IsValid() and abs(two.GetArea()-shape.GetArea())<1e-10
  assert line.ExportToWkt()==v['discardedLineWKT'];render=svggeom(s['d']);assert render.IsValid() and render.SymDifference(shape).GetArea()==0
  e=render.GetEnvelope();assert s['box']==[e[0],e[2],e[1],e[3]]
  nei=[k for k in props if k!=id and edges(t)&edges(props[k])];assert set(nei)=={x[0] for x in v['neighbors']}
  for k in nei:
   n=props[k];nr,nh,n2=geom(n),geom(n,5),geom(n,2);actual=svggeom(old[k]['d']);assert all(x.IsValid() for x in (nr,nh,n2,actual))
   assert actual.SymDifference(n2).GetArea()==0 and render.Intersection(actual).GetArea()==0 and raw.Intersection(nr).GetArea()==0 and high.Intersection(nh).GetArea()==0
   shared=ogr.Geometry(ogr.wkbMultiLineString)
   for j in edges(t)&edges(n):
    pts=points(arcs[j],2)
    if len(pts)<2:continue
    l=ogr.Geometry(ogr.wkbLineString)
    for x,y in pts:l.AddPoint_2D(x,y)
    shared.AddGeometry(l)
   expected=shared.Intersection(actual.Boundary());common=render.Boundary().Intersection(actual.Boundary())
   assert expected.Difference(common).Difference(line).Length()==0 and common.Difference(expected).Length()==0
  allgeo={**old,**{g['id']:g for g in p['shapes']}};x0,y0,x1,y1=s['box'];near=[g for g in allgeo.values() if g['id']!=id and g['box'][0]<=x1 and g['box'][2]>=x0 and g['box'][1]<=y1 and g['box'][3]>=y0];checks=[]
  for n in near:
   np=svggeom(n['d']);assert np.IsValid();overlap=render.Intersection(np).GetArea();assert overlap==0;checks.append([n['id'],overlap])
  assert checks==v['allIntersectingRenderBoxes']
  print(c,id,'raw/high precision valid; 2-decimal zero-area line only; actual neighbors and all intersecting render boxes verified')
