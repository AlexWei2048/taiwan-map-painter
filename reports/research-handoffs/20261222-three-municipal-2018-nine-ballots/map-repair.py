from osgeo import ogr
from pathlib import Path
import json,hashlib,math,sys
root=Path(sys.argv[1]);p=Path('.');sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
cases={'68000':('62b9ef8ba2d01cef4eedd64390256c4c20215050ad4a2e7cfb8a4fdf8a8b94dc','37f040764fc1b65270be28e12707ed17c65e29c7b8528031355807de4f52320d','68000040030','秀才里','秀才里',455),'64000':('ba2898b79bc5f6f013e985758d107667df5fec2e008dc5893a553890e5696e0b','4046475ec4d69e38083957fbaed18ab67252138cd415a9b91cccb954e7d730e3','64000230009','青旗里','青旗里',734),'66000':('f6488fc5a6709da8497051520bfdb90d0f666569ef345574616ad2bb0bf7eaf8','efb3639837273aa5d50f6938e377ae06250b737d6eba5d84613b20de5af072ba','66000220004','龜売里','龜壳里',624)}
assert sha(p/'taichung-code-change.pdf')=='fdf78aa9949ffcef7f17ea71df26dbe99b2709f680523b7c0302548c2be9944c'
def proj(lon,lat,precision):
 l,a,q=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(275+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(300-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
def render(g,precision):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y,precision) for x,y,*_ in rr.GetPoints()];assert len(set(pts))>=3
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
proof={}
for c,(sourceHash,priorHash,code,rawName,officialName,count) in cases.items():
 src=p/(c+'-atlas.json');prior=root/f'assets/village-history/2018-11-30/{c}.json';out=root/f'assets/village-history/2018-11-30/{c}-reference-precision.json';assert sha(src)==sourceHash and sha(prior)==priorHash
 mayor=json.load(open(root/f'assets/village-elections/2018-mayor-regional/{c}.json'));units={x['sourceCode'][:8]+x['sourceCode'][-3:]:x for x in mayor['units']};u=units[code]
 ds=ogr.Open('TopoJSON:'+str(src));allg={x.GetField('id'):(x.GetField('name'),x.GetField('town'),x.GetGeometryRef().Clone()) for x in ds.GetLayer()};name,town,g=allg[code];assert name==rawName and u['nameOfficial']==officialName and u['townCode']==town and g.IsValid() and not g.IsEmpty()
 if c=='66000':assert code=='66000220004' and town=='66000220' # official RIS pre/post code table physical p13 exact
 a,b,e,f=g.GetEnvelope();near=[]
 for k,(n,t,h) in allg.items():
  if k==code:continue
  x,y,z,w=h.GetEnvelope()
  if y<a or x>b or w<e or z>f:continue
  assert h.IsValid();overlap=g.Intersection(h).GetArea();assert overlap<1e-14;near.append([k,overlap])
 g2,_=render(g,2);g6,path=render(g,6);g8,_=render(g,8);assert g6.IsValid() and g8.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5
 if c!='66000':assert not g2.IsValid()
 rows=json.load(open(prior));assert len(rows)==count and code not in [x['id'] for x in rows];x0,x1,y0,y1=g6.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
 rows.append(dict(id=code,county=u['county'],name=u['name'],nameOfficial=officialName,town=u['town'],townId=town,scope=u['town']+u['name'],d=path,box=[x0,y0,x1,y1],center=pt(g6.Centroid()),labelAnchor=pt(g6.PointOnSurface())))
 out.write_text(json.dumps(sorted(rows,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
 proof[c]=dict(sourceURL=f'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107/villages/{c}.json',sourceSHA256=sourceHash,priorSHA256=priorHash,renderSHA256=sha(out),date='2018-11-30',exactElectionDayBoundary=False,existingRowsUnchanged=count,code=code,rawName=rawName,canonicalName=officialName,rawValid=True,sourceArea=g.GetArea(),neighbors=near,rounded2Valid=g2.IsValid(),rounded6Valid=g6.IsValid(),rounded6Area=g6.GetArea(),rounded8Area=g8.GetArea(),nameCodeProof={'url':'https://www.ris.gov.tw/documents/data/8/4/e257354b-782e-4981-810d-7256c26e3d80.pdf','sha256':'fdf78aa9949ffcef7f17ea71df26dbe99b2709f680523b7c0302548c2be9944c','physicalPage':13,'scope':'same official town 66000220 / village 004 / 龜壳里, original atlas alternate glyph retained'} if c=='66000' else None)
Path('precision-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print({k:v['renderSHA256'] for k,v in proof.items()})
