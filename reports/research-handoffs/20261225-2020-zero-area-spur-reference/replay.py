"""Reproduce strict topology evidence from the exact 2019-11-21 atlas TopoJSON and unchanged render assets.
Usage: /usr/bin/python3 replay.py SOURCE_DIR REPO_ROOT (SOURCE_DIR contains 10009.json, 64000.json, 67000.json)
Requires osgeo/OGR. No map asset is modified.
"""
import sys,json,math,hashlib,pathlib,re
from osgeo import ogr
ogr.UseExceptions()
SR=pathlib.Path(sys.argv[1]); REPO=pathlib.Path(sys.argv[2])
proof=json.loads(pathlib.Path(__file__).with_name('proof.json').read_text())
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
 i=p['id'];sp=SR/(c+'.json');rp=REPO/p['renderFile'];assert sha(sp)==p['sourceSHA256'] and sha(rp)==p['renderSHA256']
 a=json.loads(sp.read_text()); props={str(g['properties']['id']):g for g in a['objects'][c]['geometries']};sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate'];arcs=[]
 for arc in a['arcs']:
  x=y=0;ss=[]
  for dx,dy in arc:x+=dx;y+=dy;ss.append((x*sx+tx,y*sy+ty))
  arcs.append(ss)
 def rings(idx):
  out=[]
  for j in idx:
   r=arcs[j] if j>=0 else arcs[~j][::-1]
   if out:assert out[-1]==r[0]
   out.extend(r if not out else r[1:])
  assert out[0]==out[-1]
  return out
 def shape(g):return [g['arcs']] if g['type']=='Polygon' else g['arcs']
 def edges(g):return set(j if j>=0 else ~j for po in shape(g) for r in po for j in r)
 def strip(ring):
  found=[j for j in range(len(ring)-2) if ring[j]==ring[j+2] and ring[j]!=ring[j+1]]
  assert len(found)==1,(i,found)
  j=found[0]; a,b=ring[j:j+2];return ring[:j+1]+ring[j+3:],(a,b,a)
 def geom(g,dp=None,repair=False):
  polys=[];spurs=[]
  for po in shape(g):
   rr=[]
   for r in po:
    ring=rings(r)
    if repair:ring,spur=strip(ring);spurs.append(spur)
    if dp is not None:ring=[tuple(round(z,dp) for z in proj(*pt)) for pt in ring]
    rr.append(ring)
   polys.append('('+','.join('('+','.join(' '.join(map(str,pt)) for pt in ring)+')' for ring in rr)+')')
  return ogr.CreateGeometryFromWkt('MULTIPOLYGON('+','.join(polys)+')'),spurs
 t=props[i]; raw,_=geom(t);fixed,spurs=geom(t,repair=True);high,_=geom(t,5,True);render,_=geom(t,2,True)
 m=raw.MakeValid();assert m.GetGeometryName()=='GEOMETRYCOLLECTION' and m.GetGeometryCount()==2
 assert sorted(m.GetGeometryRef(j).GetGeometryName() for j in range(2))==['LINESTRING','POLYGON']
 mp=next(m.GetGeometryRef(j) for j in range(2) if m.GetGeometryRef(j).GetGeometryName()=='POLYGON')
 diff=fixed.SymDifference(mp).GetArea();assert fixed.IsValid() and high.IsValid() and render.IsValid() and diff==0
 nei=[x for x in props if x!=i and edges(t)&edges(props[x])]
 overlaps=[]
 for x in nei:
  for dp,g in [(None,fixed),(5,high),(2,render)]:
   ng,_=geom(props[x],dp);assert ng.IsValid()
   overlap=g.Intersection(ng).GetArea();assert overlap<1e-12
   overlaps.append([x,dp,overlap])
 old=json.loads(rp.read_text());prev=next(x for x in old if x['id']==i);assert prev==p['shape'];previous=svggeom(prev['d']);assert previous.IsValid()
 renderdiff=previous.SymDifference(render).GetArea();assert renderdiff==0
 x0,x1,y0,y1=render.GetEnvelope();assert prev['box']==[x0,y0,x1,y1]
 report={'spurCoordinates':spurs,'rawSymmetricDifference':diff,'renderSymmetricDifference':renderdiff,'neighborOverlap':overlaps,'originalArea':raw.GetArea(),'cleanedArea':fixed.GetArea()}
 if 'verification' in p:assert json.loads(json.dumps(report))==p['verification']
 print(json.dumps({'county':c,'id':i,'verification':report},ensure_ascii=False))
