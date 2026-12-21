from osgeo import ogr,osr
from pathlib import Path
import json,re,hashlib,os
p=Path(os.environ['ISLAND_REPO']).resolve()
ids={'10014040007':('10014040','美農村'),'10014070001':('10014070','北源村')}
archive=Path('nlsc.zip')
sha=lambda x:hashlib.sha256(Path(x).read_bytes()).hexdigest()
assert sha(archive)=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
o=ogr.Open('VILLAGE_NLSC_1151126.shp');l=o.GetLayer()
data={f['VILLCODE']:(f['TOWNCODE'],f['VILLNAME'],f.GetGeometryRef().Clone()) for f in l}
geo={x['id']:x for x in json.loads((p/'assets/village-history/2026-11-26-council-canonical/10014.json').read_bytes())}
def box(a,b):return a[0]<b[1] and a[1]>b[0] and a[2]<b[3] and a[3]>b[2]
def path(i):
 s=geo[i]['d'];parts=[]
 for poly in re.findall(r'M[^Z]+Z',s):
  a=[(float(x),float(y)) for x,y in re.findall(r'(-?[0-9.]+),(-?[0-9.]+)',poly)]
  ring=ogr.Geometry(ogr.wkbLinearRing)
  for x,y in a: ring.AddPoint_2D(x,y)
  ring.CloseRings();parts.append(ring)
 polys=[]
 for r in parts:
  po=ogr.Geometry(ogr.wkbPolygon);po.AddGeometry(r);polys.append(po)
 # Shipped files create a separate closed subpath for holes too: use the SVG even-odd semantics.
 g=polys[0]
 for po in polys[1:]:g=g.SymDifference(po)
 return g
before={}
for i,(town,name) in ids.items():
 q=data[i]; assert q[:2]==(town,name)
 sh=q[2];shp=path(i);assert sh.IsValid() and shp.IsValid() and not sh.IsEmpty() and not shp.IsEmpty()
 sourceOver=[];paintOver=[]
 for j,(t,n,g) in data.items():
  if i==j or not box(g.GetEnvelope(),sh.GetEnvelope()):continue
  a=sh.Intersection(g); area=a.GetArea() if a.GetDimension()==2 else 0
  if area>1e-13:sourceOver.append((j,area))
 for j in geo:
  if i==j:continue
  if not box(shp.GetEnvelope(),(geo[j]['box'][0],geo[j]['box'][2],geo[j]['box'][1],geo[j]['box'][3])):continue
  g=path(j)
  a=shp.Intersection(g);area=a.GetArea() if a.GetDimension()==2 else 0
  if area>1e-9:paintOver.append((j,area))
 print(i,name,sh.IsValid(),shp.IsValid(),sourceOver,paintOver)
 before[i]={'name':name,'townCode':town,'sourceValid':True,'renderValid':True,'rawPositiveAreaNeighbors':sourceOver,'sameCountyPixelPositiveAreaNeighbors':paintOver}
out={'sourceSha256':sha(archive),'shapeFileSha256':sha(p/'assets/village-history/2026-11-26-council-canonical/10014.json'),'version':'2026-11-26','exactElectionDayBoundary':False,'geometries':before}
Path('geometry-screen.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
