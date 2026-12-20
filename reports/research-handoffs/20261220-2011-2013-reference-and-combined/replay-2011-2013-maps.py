import json,math,re,hashlib,collections
from pathlib import Path
from osgeo import ogr
ogr.UseExceptions()
def read(p):return json.loads(Path(p).read_text())
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def norm(s):return s.replace('臺','台')
def projection(lon,lat):
 l,p,d=map(math.radians,(lon-120.97,lat,-23.60))
 x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polygons(g):
 if g.GetGeometryName()=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polygons(g.GetGeometryRef(i))] if g.GetGeometryName() in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
def gt(n):return round(n,2)
towns={g['properties']['id']:g['properties']['name'] for o in read('src/towns.json')['objects'].values() for g in o['geometries']}
scope13=Path('src/scope2013.txt').read_text()
scope11=Path('src/scope2011.txt').read_text()
assert '沙鹿區、龍井區、大肚區、烏日區、霧峰區' in scope13 and re.search(r'大里區－東湖里、西湖里等\s+2\s+里',scope13)
assert '安平區、南區、東區。' in scope11 and '仁武區、鳥松區、大寮區、林園區。' in scope11
official13='https://web.cec.gov.tw/api/file/02c5a28f-f5ed-4d62-8659-ac970d1877c1.pdf#page=1'
official11='https://web.cec.gov.tw/api/file/40ef86f0-2ee0-4c53-ac7d-75642705b533.pdf#page=1'
base='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012'
proof={}
for county,code,slug,scopeT,ref,doc,count in [
 ('台中市','66000','2013-taichung-d2','沙鹿區 龍井區 大肚區 烏日區 霧峰區 大里區',official13,'src/scope2013.pdf',92),
 ('台南市','67000','2011-tainan-d4','安平區 南區 東區',official11,'src/scope2011.pdf',99),
 ('高雄市','64000','2011-kaohsiung-d4','仁武區 鳥松區 大寮區 林園區',official11,'src/scope2011.pdf',72)]:
 target=set(scopeT.split()); f=slug+'-village-results.json'
 asset=read('work/assets/historical-by-election-returns/'+f); u={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in asset['units']}
 assert len(u)==len(asset['units'])==count and {t for t,v in u}==target and asset['mapRenderable'] is False
 if code=='66000':assert {v for t,v in u if t=='大里區'}=={'東湖里','西湖里'}
 for k,v in u.items():
  assert sum(v['ballotVotes'])==v['turnout']['valid']
  assert v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate']
 rawPath=f'src/{code}.json'; ds=ogr.Open(rawPath)
 out=[]; got=set(); ids=set(); rawrepair=[]; roundedrepair=[]; lost=[]; repairedNames=[]
 for ftr in ds.GetLayer(0):
  props=ftr.items();sourceName=props['name'];town=norm(towns[props['town']])
  if town not in target:continue
  key=town,norm(sourceName)
  pid=props['id']
  if code=='66000' and town=='大里區' and sourceName not in {'東湖里','西湖里'}:continue
  assert key in u and key not in got and pid not in ids and pid.startswith(code) and pid[:8]==props['town'],(key,pid)
  got.add(key);ids.add(pid)
  src=ftr.GetGeometryRef()
  if not src.IsValid():
   rawrepair.append(pid);src=src.MakeValid()
  assert src.GetArea()>0
  m=ogr.Geometry(ogr.wkbMultiPolygon)
  for part in polygons(src):
   q=ogr.Geometry(ogr.wkbPolygon)
   for i in range(part.GetGeometryCount()):
    ring=part.GetGeometryRef(i);r=ogr.Geometry(ogr.wkbLinearRing);last=None;distinct=set()
    for j in range(ring.GetPointCount()):
     lon,lat,*_=ring.GetPoint(j)
     assert 118<lon<125 and 22<lat<26
     p=tuple(map(gt,projection(lon,lat)))
     if p!=last:r.AddPoint_2D(*p);distinct.add(p);last=p
    if len(distinct)<3:
     if i==0:q=None;lost.append([pid,'width below 0.01 display unit']);break
     lost.append([pid,'subpixel hole']);continue
    r.CloseRings();q.AddGeometry(r)
   if q is None:continue
   if not q.IsValid():
    roundedrepair.append(pid);q=q.MakeValid()
   for piece in polygons(q):m.AddGeometry(piece)
  assert m.GetGeometryCount()>0 and m.IsValid() and m.GetArea()>0,pid
  path=[]
  for part in polygons(m):
   for i in range(part.GetGeometryCount()):
    r=part.GetGeometryRef(i);path.append('M'+'L'.join(','.join(str(gt(w)) for w in r.GetPoint(j)[:2]) for j in range(r.GetPointCount()-1))+'Z')
  x0,x1,y0,y1=m.GetEnvelope();c=list(map(gt,m.Centroid().GetPoint()[:2]));s=m.PointOnSurface().GetPoint()[:2]
  assert m.Contains(ogr.CreateGeometryFromWkt(f'POINT ({s[0]} {s[1]})'))
  name=u[key]['villageNameAsPrinted']
  out.append(dict(id=pid,county=county,name=name,nameOfficial=name,town=town,townId=pid[:8],scope=town+name,d=''.join(path),box=[x0,y0,x1,y1],center=c,labelAnchor=list(map(gt,s))))
 assert got==set(u) and len(out)==count
 out.sort(key=lambda x:x['id'])
 dst=f'work/assets/by-election-village-reference/2011-10012/{code}.json'
 Path(dst).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 proof[code]={'contestId':asset['contestId'],'legalScope':ref,'scopePDFSha256':sha(doc),'townships':sorted(target),'officialReturns':f,'returnsSHA256':sha('work/assets/historical-by-election-returns/'+f),'geometrySHA256':sha(rawPath),'renderSHA256':sha(dst),'rows':len(out),'valid':sum(v['turnout']['valid'] for v in u.values()),'sourceNameCorrections':repairedNames,'sourceGeometryRepairs':rawrepair,'roundedGeometryRepairs':sorted(set(roundedrepair)),'subpixelParts':lost}
print(json.dumps(proof,ensure_ascii=False))
Path('maps-2011-2013-proof.json').write_text(json.dumps({'scope':'All village rows must match the original data and exact current contest scope named by the official notice, restricting Dali to Donghu and Xihu; historical reference geometries are not certified electoral boundaries.','geography':base,'geometryVersion':'10012（2011年12月参考版）','electionDayLegalBoundary':False,'townsSHA256':sha('src/towns.json'),'contests':proof},ensure_ascii=False,indent=2)+'\n')
