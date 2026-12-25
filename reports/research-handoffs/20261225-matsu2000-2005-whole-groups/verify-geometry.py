from osgeo import ogr,gdal
import urllib.request,hashlib,json,math,re,itertools
gdal.UseExceptions()
def get(url,sha):
 b=urllib.request.urlopen(url,timeout=45).read();assert hashlib.sha256(b).hexdigest()==sha
 return b
def proj(lon,lat):
 l,a,q=map(math.radians,(lon-120.22,lat,-26.16));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(80+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),8),round(80-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),8)
def projected(g):
 out=ogr.Geometry(ogr.wkbMultiPolygon)
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for ring in poly:
   rr=ogr.Geometry(ogr.wkbLinearRing)
   for x,y,*_ in ring.GetPoints():rr.AddPoint_2D(*proj(x,y))
   a.AddGeometry(rr)
  out.AddGeometry(a)
 return out
def parse(d):
 rings=[]
 for r in d.split('M')[1:]:
  rr=ogr.Geometry(ogr.wkbLinearRing);pts=[(float(x),float(y))for x,y in re.findall(r'(-?[\d.]+),(-?[\d.]+)',r)]
  if pts[0]!=pts[-1]:pts.append(pts[0])
  for x,y in pts:rr.AddPoint_2D(x,y)
  p=ogr.Geometry(ogr.wkbPolygon);p.AddGeometry(rr);rings.append(p)
 out=rings[0].Clone()
 for r in rings[1:]:out=out.SymDifference(r)
 return out
rawurl='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/09007.json'
b=get(rawurl,'4b42f538b7af508260a16e27a79e46e065cb71aa1c182e190666e507060e119b')
gdal.FileFromMemBuffer('/vsimem/matsu-old-geo.json',b);ds=ogr.Open('TopoJSON:/vsimem/matsu-old-geo.json')
raw={f.GetField('id'):(f.GetField('name'),f.GetField('id')[:8],f.GetGeometryRef().Clone())for f in ds.GetLayer()}
assert len(raw)==22 and all(x[2].IsValid()for x in raw.values())
from pathlib import Path
root=Path(__file__).resolve().parents[3]; b=(root/'assets/village-history/2011-01-01/09007-whole-six-village-union-reference.json').read_bytes();assert hashlib.sha256(b).hexdigest()=='6548f9c98845b04055076ce1a2d067da3b8e8942bf82038796ac49076110d9f7';fs=json.loads(b)
actual={}
for f in fs:
 if f.get('wholeGroupOnly'):
  r=None
  for id in f['memberIds']:r=raw[id][2].Clone()if r is None else r.Union(raw[id][2])
  assert r.IsValid();g=projected(r)
 else:
  id=f['id'];name,town,r=raw[id];assert f['nameOfficial']==name and f['townId']==town;g=projected(r)
 p=parse(f['d']);assert p.IsValid()and g.IsValid()and p.SymDifference(g).GetArea()<1e-8,(f['id'],p.SymDifference(g).GetArea());actual[f['id']]=p
assert len(actual)==17
for a,b in itertools.combinations(actual.values(),2):assert a.Intersection(b).GetArea()<1e-8
G="{\"2000-president-regional/09007\":[[\"09:007:00:010:0001\",\"09007010\",[\"介壽村\"]],[\"09:007:00:010:0002\",\"09007010\",[\"福沃村\",\"復興村\"]],[\"09:007:00:010:0003\",\"09007010\",[\"仁愛村\",\"馬祖村\",\"津沙村\",\"珠螺村\",\"清水村\",\"四維村\"]],[\"09:007:00:020:0004\",\"09007020\",[\"后沃村\",\"橋仔村\",\"塘岐村\"]],[\"09:007:00:020:0005\",\"09007020\",[\"白沙村\",\"坂里村\",\"芹壁村\"]],[\"09:007:00:030:0006\",\"09007030\",[\"青帆村\",\"田沃村\",\"西坵村\"]],[\"09:007:00:030:0007\",\"09007030\",[\"大坪村\",\"福正村\"]],[\"09:007:00:040:0008\",\"09007040\",[\"中柳村\",\"樂華村\"]]],\"2005-national-assembly-party/09007\":[[\"03:023:00:001:0001\",\"09007010\",[\"介壽村\"]],[\"03:023:00:001:0002\",\"09007010\",[\"復興村\",\"福沃村\"]],[\"03:023:00:001:0003\",\"09007010\",[\"清水村\",\"仁愛村\",\"津沙村\",\"馬祖村\",\"珠螺村\",\"四維村\"]],[\"03:023:00:002:0004\",\"09007020\",[\"塘岐村\",\"后沃村\",\"橋仔村\"]],[\"03:023:00:002:0005\",\"09007020\",[\"芹壁村\",\"坂里村\",\"白沙村\"]],[\"03:023:00:003:0006\",\"09007030\",[\"青帆村\",\"田沃村\",\"西坵村\"]],[\"03:023:00:003:0007\",\"09007030\",[\"福正村\",\"大坪村\"]],[\"03:023:00:004:0008\",\"09007040\",[\"中柳村\",\"樂華村\"]]]}"
for k,rows in json.loads(G).items():
 used=set()
 for id,town,names in rows:
  selected=[x for x,(name,t,g)in raw.items()if t==town and name in names];assert len(selected)==len(names)and not used.intersection(selected);used.update(selected)
  if len(selected)==6:assert sorted(selected)==sorted(next(f for f in fs if f.get('wholeGroupOnly'))['memberIds'])
  elif len(selected)>1:
   gs=[actual[x]for x in selected];u=gs[0].Clone()
   for g in gs[1:]:u=u.Union(g)
   assert u.IsValid() and abs(sum(g.GetArea()for g in gs)-u.GetArea())<1e-8
 assert len(used)==22
 print(k,'8 original scopes 22 distinct source features; seven whole groups; 17 target exact projected shapes and 136 no-material-overlap pairs')
