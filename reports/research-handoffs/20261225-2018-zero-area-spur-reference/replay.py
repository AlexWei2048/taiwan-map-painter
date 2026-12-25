"""Recreate the two supplemental reference features; read only.
Usage: /usr/bin/python3 replay.py RAW_DIR REPO_ROOT
RAW_DIR must contain 10008.json and 67000.json from the pinned source in proof.json.
Requires GDAL/OGR.
"""
import sys,json,re,math,hashlib,pathlib
from osgeo import ogr
ogr.UseExceptions()
rawdir=pathlib.Path(sys.argv[1]); repo=pathlib.Path(sys.argv[2]); proof=json.loads(pathlib.Path(__file__).with_name('proof.json').read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def proj(lon,lat):
 lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.6));x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi);k=z*math.cos(dp)+x*math.sin(dp)
 return 275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),300-10000*math.atanh(k)
def svggeom(d):
 ring=[]
 for r in d.strip().split('Z'):
  if not r.strip():continue
  pts=re.findall(r'(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)',r)
  if pts[0]!=pts[-1]:pts.append(pts[0])
  ring.append('('+','.join(' '.join(pt) for pt in pts)+')')
 return ogr.CreateGeometryFromWkt('POLYGON('+','.join(ring)+')')
for c,p in proof['geometry'].items():
 rawpath=rawdir/(c+'.json');oldpath=repo/p['baseFile'];supp=repo/p['supplementFile'];assert sha(rawpath)==p['sourceSHA256'] and sha(oldpath)==p['baseSHA256'] and sha(supp)==p['supplementSHA256']
 a=json.loads(rawpath.read_text());props={g['properties']['id']:g for g in a['objects'][c]['geometries']};sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate'];arcs=[]
 for ar in a['arcs']:
  x=y=0;pts=[]
  for dx,dy in ar:x+=dx;y+=dy;pts.append((x*sx+tx,y*sy+ty))
  arcs.append(pts)
 def rings(ix):
  out=[]
  for j in ix:
   r=arcs[j] if j>=0 else arcs[~j][::-1]
   if out:assert out[-1]==r[0]
   out.extend(r if not out else r[1:])
  assert out[0]==out[-1];return out
 def polys(g):return [g['arcs']] if g['type']=='Polygon' else g['arcs']
 def edges(g):return set(j if j>=0 else ~j for po in polys(g) for r in po for j in r)
 def geom(g,dp=None,strip=False):
  wkt=[];paths=[];spurs=[]
  for po in polys(g):
   rr=[]
   for r in po:
    ring=rings(r)
    if strip:
     positions=[i for i in range(len(ring)-2) if ring[i]==ring[i+2] and ring[i]!=ring[i+1]]
     assert len(positions)==1; i=positions[0];spurs.append(ring[i:i+3]);ring=ring[:i+1]+ring[i+3:]
    if dp is not None:
     ring=[tuple(round(z,dp) for z in proj(*xy)) for xy in ring]
     ring=[v for i,v in enumerate(ring) if i==0 or v!=ring[i-1]]
     if ring[0]!=ring[-1]:ring.append(ring[0])
    rr.append(ring)
   wkt.append('('+','.join('('+','.join(' '.join(map(str,pt)) for pt in ring)+')' for ring in rr)+')')
   paths.extend('M'+'L'.join(','.join(map(str,pt)) for pt in ring)+'Z' for ring in rr)
  return ogr.CreateGeometryFromWkt('MULTIPOLYGON('+','.join(wkt)+')'),''.join(paths),spurs
 shape=p['shape']; raw,_,_=geom(props[shape['id']]);clean,_,sp=geom(props[shape['id']],strip=True);render,path,_=geom(props[shape['id']],2,True);high,_,_=geom(props[shape['id']],5,True)
 m=raw.MakeValid();assert sorted(m.GetGeometryRef(i).GetGeometryName() for i in range(m.GetGeometryCount()))==['LINESTRING','POLYGON']
 poly=next(m.GetGeometryRef(i) for i in range(m.GetGeometryCount()) if m.GetGeometryRef(i).GetGeometryName()=='POLYGON')
 assert clean.IsValid() and render.IsValid() and high.IsValid() and clean.SymDifference(poly).GetArea()==0
 assert json.loads(json.dumps(sp))==p['verification']['spur'];assert path==shape['d']
 x0,x1,y0,y1=render.GetEnvelope();assert shape['box']==[x0,y0,x1,y1]
 assert json.loads(supp.read_text())==[shape];old={g['id']:g for g in json.loads(oldpath.read_text())};assert shape['id'] not in old
 target=props[shape['id']];nei=[g for g in props if g!=shape['id'] and edges(target)&edges(props[g])];checks=[]
 for k in nei:
  for dp,g in [(None,clean),(5,high),(2,render)]:
   ng,_,_=geom(props[k],dp);assert ng.IsValid();overlap=g.Intersection(ng).GetArea();assert overlap==0;checks.append([k,dp,overlap])
  actual=svggeom(old[k]['d']);base,_,_=geom(props[k],2);assert actual.IsValid();delta=actual.SymDifference(base).GetArea();overlap=render.Intersection(actual).GetArea();assert delta==overlap==0;checks.append([k,'actual_render',overlap,delta])
 assert checks==p['verification']['neighborOverlap'];print(c,shape['id'],'zero-area spur, same source and no overlap, PASS')
