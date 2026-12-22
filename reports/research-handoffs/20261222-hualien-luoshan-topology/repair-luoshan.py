"""Repair self-intersection in the fixed 2018-11-30 source, not election-day legal certification."""
from osgeo import ogr
from pathlib import Path
import json,hashlib,math,sys
source=Path(sys.argv[1]);previous=Path(sys.argv[2]);out=Path(sys.argv[3])
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(source)=='b3ce21234ef594bcc01532a7253c3b3ac369f301b480e1c03afbd742cdead632'
assert sha(previous)=='7c76c0540c3c9cdaa4640c384b5c1801736faf85f022ff5092f7c94717592ff3'
d=ogr.Open('TopoJSON:'+str(source));l=d.GetLayer();gs={}
for f in l:
 if f.GetField('town')=='10015100':
  gs[f.GetField('id')]=(f.GetField('name'),f.GetGeometryRef().Clone())
assert len(gs)==13
name,g=gs['10015100006'];assert name=='羅山村' and not g.IsValid()
z=g.MakeValid();assert z.IsValid() and z.GetGeometryName()=='MULTIPOLYGON' and z.GetGeometryCount()==2
pieces=sorted([x.Clone() for x in z],key=lambda p:p.GetArea())
tiny,main=pieces;assert tiny.GetArea()/main.GetArea()<1e-6
neighbors={i:h for i,(n,h) in gs.items() if i!='10015100006'}
assert all(h.IsValid() for h in neighbors.values())
assert abs(neighbors['10015100010'].Intersection(tiny).GetArea()-tiny.GetArea())<1e-14
assert all(h.Intersection(main).GetArea()<1e-14 for h in neighbors.values())
assert abs(main.GetArea()-g.GetArea())/main.GetArea()<1e-6
def project(lon,lat):
 l,p,q=map(math.radians,(lon-120.97,lat,-23.60));a,b,c=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return round(275+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),2),round(300-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),2)
rings=[];poly=ogr.Geometry(ogr.wkbPolygon)
for r in main:
 pts=[project(x,y) for x,y,*_ in r.GetPoints()]
 ring=ogr.Geometry(ogr.wkbLinearRing)
 for x,y in pts:ring.AddPoint_2D(x,y)
 poly.AddGeometry(ring)
 pairs=[p for i,p in enumerate(pts) if not i or p!=pts[i-1]]
 rings.append('M'+'L'.join(f'{x},{y}' for x,y in pairs)+'Z')
assert poly.IsValid() and not poly.IsEmpty()
x0,x1,y0,y1=poly.GetEnvelope();point=lambda h:[round(v,2) for v in h.GetPoint()[:2]]
row=dict(id='10015100006',county='花莲县',name='罗山村',nameOfficial='羅山村',town='富里乡',townId='10015100',scope='富里乡罗山村',d=''.join(rings),box=[x0,y0,x1,y1],center=point(poly.Centroid()),labelAnchor=point(poly.PointOnSurface()))
rows=json.loads(previous.read_text());assert len(rows)==175 and not any(x['id']==row['id'] for x in rows)
rows=sorted(rows+[row],key=lambda x:x['id']);out.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n')
proof=dict(sourceURL='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107/villages/10015.json',sourceSHA256=sha(source),priorSHA256=sha(previous),renderSHA256=sha(out),date='2018-11-30',electionDayExact=False,countyCode='10015',townCode='10015100',geometryCode='10015100006',nameOfficial=name,invalidAt=[121.31743390136224,23.164495836138347],originalArea=g.GetArea(),repairedArea=main.GetArea(),overlapSliverArea=tiny.GetArea(),overlapNeighbor='10015100010',allOtherNeighborAreaOverlapZero=True,existingRowsUnchanged=175,method='MakeValid original fixed polygon; remove only tiny component completely overlapping its named neighbor. Main component valid, no area overlap with 12 same-town neighbors; same-date reference only, not legal election-day boundary.')
Path('luoshan-topology-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(proof)
