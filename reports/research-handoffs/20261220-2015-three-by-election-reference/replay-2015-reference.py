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
towns={g['properties']['id']:g['properties']['name'] for o in read('towns10309.json')['objects'].values() for g in o['geometries']}
scope=Path('official-scope.txt').read_text()
nt=Path('scope2-16.txt').read_text()
assert re.search(r'西區、中區、東區、南區。',scope)
assert re.search(r'大村鄉、員林鎮、永靖鄉、社頭鄉、田尾鄉、田中鎮、\s*1?\s*二水鄉。',scope)
assert '南投市、名間鄉、集集鎮、竹山鎮、鹿谷鄉、水里鄉、信義鄉。' in nt
assert '硘磘里集會所' in Path('nantou.txt').read_text()
official='https://web.cec.gov.tw/api/file/350a9101-69b1-4574-b6e5-afd76c542a6e.pdf#page=1'
officialN='https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=16'
base='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309'
proof={}
for county,code,slug,scopeT,ref,doc,count in [
 ('彰化县','10007','changhua-d4','大村鄉 員林鎮 永靖鄉 社頭鄉 田尾鄉 田中鎮 二水鄉',official,'official-scope.pdf',164),
 ('台中市','66000','taichung-d6','西區 中區 東區 南區',official,'official-scope.pdf',72),
 ('南投县','10008','nantou-d2','南投市 名間鄉 集集鎮 竹山鎮 鹿谷鄉 水里鄉 信義鄉',officialN,'scope2.pdf',142)]:
 target=set(scopeT.split()); f='2015-'+slug+'-village-results.json'
 asset=read(f); u={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in asset['units']}
 assert len(u)==len(asset['units'])==count and {t for t,v in u}==target and asset['mapRenderable'] is False
 for k,v in u.items():
  assert sum(v['ballotVotes'])==v['turnout']['valid']
  assert v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate']
 rawPath=f'{code}-atlas.json'; ds=ogr.Open(rawPath)
 out=[]; got=set(); ids=set(); rawrepair=[]; roundedrepair=[]; lost=[]; repairedNames=[]
 for ftr in ds.GetLayer(0):
  props=ftr.items();sourceName=props['name'];town=norm(towns[props['town']])
  if town not in target:continue
  key=town,norm(sourceName)
  pid=props['id']
  if code=='10008' and pid=='10008040005':
   assert key==('竹山鎮','??里')
   key=('竹山鎮','硘磘里')
   repairedNames.append({'id':pid,'raw':sourceName,'nameOfficial':key[1],'evidence':['https://web.cec.gov.tw/api/file/bbdc8e39-7b34-465f-b857-b50167423cc2.pdf#page=2','https://build.fhir.org/ig/fhir-nidrs/nidrs/CodeSystem-cdc-village-code.html']})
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
 dst=f'candidate/assets/by-election-village-reference/2015-10309/{code}.json'
 Path(dst).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 proof[code]={'contestId':asset['contestId'],'legalScope':ref,'scopePDFSha256':sha(doc),'townships':sorted(target),'officialReturns':f,'returnsSHA256':sha(f),'geometrySHA256':sha(rawPath),'renderSHA256':sha(dst),'rows':len(out),'valid':sum(v['turnout']['valid'] for v in u.values()),'sourceNameCorrections':repairedNames,'sourceGeometryRepairs':rawrepair,'roundedGeometryRepairs':sorted(set(roundedrepair)),'subpixelParts':lost}
print(json.dumps(proof,ensure_ascii=False))
Path('proof-2015-reference.json').write_text(json.dumps({'scope':'All village rows must match the original data and full district named in the election-day official notice; historical reference geometries are not certified electoral boundaries.','geography':base,'geometryVersion':'10309（2014年9月版本）','electionDayLegalBoundary':False,'townsSHA256':sha('towns10309.json'),'contests':proof},ensure_ascii=False,indent=2)+'\n')
