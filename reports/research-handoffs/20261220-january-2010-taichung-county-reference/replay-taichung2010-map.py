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
idsPath='taichung-codes.txt'
cross={}
for line in Path(idsPath).read_text().splitlines():
 m=re.fullmatch(r'\s*(66000\d{3})\s+(\d{3})\s+臺中市(?:太平區|大里區)\s+(\S+)\s+(10006\d{3})\s+(\d{3})\s+臺中縣(太平市|大里市)\s+(\S+)\s*',line)
 if m:
  n,ni,nn,o,oi,t,on=m.groups()
  assert n+ni not in cross
  cross[n+ni]=(o+oi,nn,t,on)
legal=set('大里里 新里里 國光里 樹王里 大元里 夏田里 祥興里 東興里 大明里 永隆里 日新里 西榮里 長榮里 內新里 中新里 立仁里 立德里 新仁里 東昇里 仁化里 仁德里 健民里 塗城里 金城里 瑞城里'.split())
assert len(legal)==25
base='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012'
proof={}
formal={i['id']:i for i in read(REPO/'assets/history-by-elections.json')['contests']}
for county,code,sourceCode,slug,ref,doc,count,notice in [
 ('台中县','10006','66000','2010-01-09-taichung-county-d3','https://web.cec.gov.tw/api/file/ae5ca3f9-0e0e-45f8-8dc4-60eb1758035a.pdf#page=10','scope-2010.pdf',64,'0983100303')]:
 target={'大里市','太平市'}; f=slug+'-village-results.json'
 prior=REPO/'assets/historical-by-election-returns'/f
 asset=read(prior); u={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in asset['units']}
 assert len(u)==len(asset['units'])==count and {t for t,v in u}==target and asset['mapRenderable'] is False
 assert {v for t,v in u if t=='大里市'}==legal and sum(t=='太平市' for t,v in u)==39
 row=formal[asset['contestId']]
 fields=('electorate','ballots','valid','invalid')
 for a in [row,*row['town_results']]:
  scope=[d for (t,v),d in u.items() if not a.get('name') or a['name']==t]
  assert [sum(v['ballotVotes'][j] for v in scope) for j in range(len(a['candidates']))]==[i['votes'] for i in a['candidates']]
  assert {k:sum(v['turnout'][k] for v in scope) for k in fields}==a['turnout']
 for k,v in u.items():
  assert sum(v['ballotVotes'])==v['turnout']['valid']
  assert v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate']
 rawPath=f'{sourceCode}.json'; ds=ogr.Open(rawPath)
 out=[]; got=set(); ids=set(); rawrepair=[]; roundedrepair=[]; lost=[]; repairedNames=[]
 for ftr in ds.GetLayer(0):
  props=ftr.items();refcode=props['id'];sourceName=props['name']
  x=cross.get(refcode)
  if not x:continue
  pid,new,town,old=x
  if town=='大里市' and old not in legal:continue
  k=town,norm(old)
  assert sourceName==new and old==new and k in u and pid==u[k]['villageOfficialCode'] and pid.startswith('10006')
  key=k
  repairedNames.append({'reference':refcode,'historical':pid,'name':sourceName,'town':town})
  assert key not in got and pid not in ids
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
Path('map-january-2010-taichung-county-proof.json').write_text(json.dumps({'scope':'All village rows must match the original data and full Taiping and only the 25 legally named Dali villages from the sealed original notice; historical reference geometries are not certified electoral boundaries.','geography':base,'geometryVersion':'10012（2011年12月参考版）','electionDayLegalBoundary':False,'townsSHA256':sha('towns.json'),'risOfficialTransitionTableSha256':sha('taichung-codes.pdf'),'contests':proof},ensure_ascii=False,indent=2)+'\n')
