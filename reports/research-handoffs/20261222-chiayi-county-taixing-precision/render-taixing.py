"""Keep valid dated original geometry; use four decimals where two created a self intersection."""
from osgeo import ogr
from pathlib import Path
import json,hashlib,math,sys
source,previous,out=map(Path,sys.argv[1:4]);sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(source)=='3b8e1130d4e1975de88c2f12a1f33c4bbe113cd3dc1d0dc032160a6048471391'
assert sha(previous)=='37981e9e2539fa247d6f5ff60ae51e6db5fd93dcd2228f84038d5bba9ea1bf51'
d=ogr.Open('TopoJSON:'+str(source));l=d.GetLayer();gs={}
for f in l:
 if f.GetField('town')=='10010150':gs[f.GetField('id')]=(f.GetField('name'),f.GetGeometryRef().Clone())
name,g=gs['10010150014'];assert len(gs)==18 and name=='太興村' and g.IsValid() and all(h.IsValid() and g.Intersection(h).GetArea()<1e-14 for i,(n,h) in gs.items() if i!='10010150014')
def proj(lon,lat,precision):
 l,p,q=map(math.radians,(lon-120.97,lat,-23.60));a,b,c=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return round(275+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),precision),round(300-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),precision)
def render(precision):
 p=ogr.Geometry(ogr.wkbPolygon);paths=[]
 for rr in g:
  pts=[proj(x,y,precision) for x,y in rr.GetPoints()];r=ogr.Geometry(ogr.wkbLinearRing)
  for a,b in pts:r.AddPoint_2D(a,b)
  p.AddGeometry(r)
  vals=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];paths.append('M'+'L'.join(f'{a},{b}' for a,b in vals)+'Z')
 return p,''.join(paths)
bad,_=render(2);good,path=render(4);precise,_=render(6)
assert not bad.IsValid() and good.IsValid() and precise.IsValid() and abs(good.GetArea()-precise.GetArea())/precise.GetArea()<1e-5
x0,x1,y0,y1=good.GetEnvelope();pt=lambda p:[round(x,4) for x in p.GetPoint()[:2]]
rows=json.loads(previous.read_text());assert len(rows)==356 and not any(x['id']=='10010150014' for x in rows)
rows.append(dict(id='10010150014',county='嘉义县',name='太兴村',nameOfficial=name,town='梅山乡',townId='10010150',scope='梅山乡太兴村',d=path,box=[x0,y0,x1,y1],center=pt(good.Centroid()),labelAnchor=pt(good.PointOnSurface())))
out.write_text(json.dumps(sorted(rows,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof=dict(sourceURL='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107/villages/10010.json',sourceSHA256=sha(source),priorSHA256=sha(previous),renderSHA256=sha(out),date='2018-11-30',electionDayExact=False,countyCode='10010',townCode='10010150',geometryCode='10010150014',nameOfficial=name,rawGeometryValid=True,rawNeighborAreaOverlapZero=True,neighborsChecked=17,originalArea=g.GetArea(),rounded2Valid=False,rounded4Valid=True,rounded4Area=good.GetArea(),rounded6Area=precise.GetArea(),existingRowsUnchanged=356,method='Same valid source geometry; four-decimal projection avoids a self-intersection created by two-decimal rounding. No source vertices changed, no geometry borrowed from another date.')
Path('taixing-precision-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(proof)
