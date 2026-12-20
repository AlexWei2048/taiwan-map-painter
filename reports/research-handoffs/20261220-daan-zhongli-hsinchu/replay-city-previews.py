import json,math,re,hashlib,csv,sys
from pathlib import Path
from osgeo import ogr
ogr.UseExceptions()
REPO=Path(sys.argv[1]).resolve()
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
towns={g['properties']['id']:g['properties']['name'] for o in read('towns.json')['objects'].values() for g in o['geometries']}
idsPath='taoyuan-codes.txt'
cityScope=REPO/'sources/history-expansion/research/2010-taoyuan-taichung-legislative-byelection-returns/zhongli-legal-scope.json'
zh=read(cityScope)
final=set(zh['included_before_split'])|set(zh['new_villages_by_parent'].values())
assert len(zh['included_before_split'])==69 and len(zh['new_villages_by_parent'])==4 and len(final)==73 and zh['supplement']['changes_electoral_extent'] is False
cross={}
for line in Path(idsPath).read_text().splitlines():
 m=re.match(r'^\s*(68000020)\s+(\d{3})\s+桃園市中壢區\s+(\S+)\s+(10003020)\s+(\d{3})\s+桃園縣中壢市\s+(\S+)\s*$',line)
 if m:
  n,ni,nn,o,oi,on=m.groups()
  assert n+ni not in cross
  cross[n+ni]=(o+oi,nn,on)
assert len(cross)==85
base='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012'
proof={}
formal={i['id']:i for i in read(REPO/'assets/history-by-elections.json')['contests']}
for county,code,sourceCode,sourceTown,slug,scopeT,ref,doc,count,notice in [
 ('台北市','63000','63000','63000030','2009-03-28-taipei-d6','大安區','https://web.cec.gov.tw/api/file/34676d00-ee15-451a-ac37-3793ad1345ac.pdf#page=1','daan-legal.pdf',53,'第7屆臺北市第6選區選舉公報'),
 ('桃園县','10003','68000','68000020','2010-taoyuan-d3','中壢市','https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf#page=158','zhongli-original.pdf',73,'0983100401 and 0990000003')]:
 town=scopeT; target={scopeT}; f=slug+'-village-results.json'
 prior=REPO / 'assets/historical-by-election-returns' / f
 asset=read(prior); u={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in asset['units']}
 assert len(u)==len(asset['units'])==count and {t for t,v in u}==target and asset['mapRenderable'] is False
 row=formal[asset['contestId']]
 assert [sum(v['ballotVotes'][j] for v in u.values()) for j in range(len(row['candidates']))]==[i['votes'] for i in row['candidates']]
 assert {k:sum(v['turnout'][k] for v in u.values()) for k in ('electorate','ballots','valid','invalid')}==row['turnout']
 if code=='10003':assert {v for t,v in u}==final
 for k,v in u.items():
  assert sum(v['ballotVotes'])==v['turnout']['valid']
  assert v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate']
 rawPath=f'{sourceCode}.json'; ds=ogr.Open(rawPath)
 out=[]; got=set(); ids=set(); rawrepair=[]; roundedrepair=[]; lost=[]; repairedNames=[]
 for ftr in ds.GetLayer(0):
  props=ftr.items()
  if props['town']!=sourceTown:continue
  sourceName=props['name']; key=scopeT,norm(sourceName);pid=props['id']
  if code=='10003':
   if sourceName not in final:continue
   hist,new,old=cross[pid]
   assert new==old==sourceName and u[key]['historicalVillageCode']==hist
   repairedNames.append({'reference':pid,'historical':hist,'name':sourceName})
   pid=hist
  assert key in u and key not in got and pid not in ids and pid.startswith(code) and u[key]['historicalVillageCode']==pid,(key,pid)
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
 dst=f'out/{code}.json'
 Path('out').mkdir(exist_ok=True)
 Path(dst).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 proof[code]={'contestId':asset['contestId'],'legalScope':ref,'scopePDFSha256':sha(doc),'notice':notice,'townships':sorted(target),'officialReturns':f,'returnsSHA256':sha(prior),'geometrySHA256':sha(rawPath),'renderSHA256':sha(dst),'rows':len(out),'valid':sum(v['turnout']['valid'] for v in u.values()),'sourceNameCorrections':repairedNames,'sourceGeometryRepairs':rawrepair,'roundedGeometryRepairs':sorted(set(roundedrepair)),'subpixelParts':lost}
print(json.dumps(proof,ensure_ascii=False))
Path('maps-taoyuan-d3-and-daan-proof.json').write_text(json.dumps({'scope':'All village rows must match the original data and full legal contest scope from each original CEC notice; historical reference geometries are not certified electoral boundaries.','geography':base,'geometryVersion':'10012（2011年12月参考版）','electionDayLegalBoundary':False,'townsSHA256':sha('towns.json'),'risOfficialTransitionTableSha256':sha('taoyuan-codes.pdf'),'zhongliScopeSHA256':sha(cityScope),'contests':proof},ensure_ascii=False,indent=2)+'\n')
