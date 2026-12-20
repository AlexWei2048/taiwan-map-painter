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
ris={x[0]:x[-1] for x in csv.reader(Path('ris-2026.txt').read_text(encoding='utf-8-sig').splitlines()) if len(x)>=3}
p=Path('dec2009-elbase.csv').read_bytes()
for enc in ['utf-8-sig','cp950','big5']:
 try:
  old=list(csv.reader(p.decode(enc).splitlines()));break
 except UnicodeDecodeError:pass
old={tuple(c.lstrip("'") for c in x[:5]):x[-1] for x in old if len(x)==6}
aliases={
 ('西螺鎮','公舘里'):('10009040027','公館里',('03','009','00','014','0264'),'公舘里'),
 ('梅山鄉','瑞峯村'):('10010150015','瑞峰村',('03','010','00','008','0161'),'瑞峰村'),
 ('梅山鄉','双溪村'):('10010150010','雙溪村',('03','010','00','008','0152'),'雙溪村'),
 ('民雄鄉','双福村'):('10010050023','雙福村',('03','010','00','004','0076'),'雙福村'),
 ('竹崎鄉','文峯村'):('10010140018','文峰村',('03','010','00','015','0323'),'文峯村')
}
# The December official archive uses separate CEC keys; verify its name against the exact civil ID, never compare the codes as one scheme.
yun='崙背鄉 二崙鄉 西螺鎮 莿桐鄉 林內鄉 斗六市 大埤鄉 斗南鎮 古坑鄉'
chi='溪口鄉 大林鎮 梅山鄉 新港鄉 民雄鄉 竹崎鄉 中埔鄉 番路鄉 阿里山鄉 大埔鄉'
scope=Path('chiayi-scope.txt').read_text()
assert all(t in scope for t in chi.split()) and '0983100381' in scope
base='https://github.com/Kaz9487/tw-election-atlas/tree/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012'
formal={i['id']:i for i in read(REPO / 'assets/history-by-elections.json')['contests']}
proof={}
for county,code,slug,scopeT,ref,doc,count,notice in [
 ('云林县','10009','2009-yunlin-d2',yun,'https://web.cec.gov.tw/api/file/798cdeb8-7f69-4d66-a590-cdbd8dbe0e19.pdf#page=1','yunlin-legal.pdf',178,'0983100204'),
 ('嘉義县','10010','2010-chiayi-d2',chi,'https://web.cec.gov.tw/api/file/32c54c92-2207-4097-91b0-9f4eebdb8bdd.pdf#page=1','chiayi-scope.pdf',178,'0983100381')]:
 target=set(scopeT.split()); f=slug+'-village-results.json'
 prior=REPO / 'assets/historical-by-election-returns' / f
 asset=read(prior); u={(norm(x['townNameAsPrinted']),norm(x['villageNameAsPrinted'])):x for x in asset['units']}
 assert len(u)==len(asset['units'])==count and {t for t,v in u}==target and asset['mapRenderable'] is False
 row=formal[asset['contestId']]
 assert [sum(v['ballotVotes'][j] for v in u.values()) for j in range(len(row['candidates']))]==[i['votes'] for i in row['candidates']]
 assert {k:sum(v['turnout'][k] for v in u.values()) for k in ('electorate','ballots','valid','invalid')}==row['turnout']
 if code=='10010':
  pdf=Path('chiayi-parent.txt').read_text()
  for t in target:
   r=[v for key,v in u.items() if key[0]==t]
   m=re.search(r'^ *'+re.escape(t)+r' +([0-9, ]+)\s+[0-9.]+%',pdf,re.M)
   # take only numeric columns: candidate 1/2, valid, invalid, actual cast, controls, electorate
   values=[int(x.replace(',','')) for x in m.group(1).split()]
   assert [sum(v['ballotVotes'][j] for v in r) for j in (0,1)]+[sum(v['turnout'][k] for v in r) for k in ('valid','invalid','ballots','electorate')]==values[:5]+values[8:9],(t,values)
 for k,v in u.items():
  assert sum(v['ballotVotes'])==v['turnout']['valid']
  assert v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate']
 rawPath=f'{code}.json'; ds=ogr.Open(rawPath)
 out=[]; got=set(); ids=set(); rawrepair=[]; roundedrepair=[]; lost=[]; repairedNames=[]
 for ftr in ds.GetLayer(0):
  props=ftr.items();sourceName=props['name'];town=norm(towns[props['town']])
  if town not in target:continue
  key=town,norm(sourceName)
  pid=props['id']
  if key in aliases:
   vid,printed,archive_id,archive_name=aliases[key]
   assert old[archive_id[:4]+('0000',)]==town
   assert vid==pid and ris[pid]==sourceName and old[archive_id]==archive_name
   repairedNames.append(dict(town=town,reference=sourceName,original=printed,officialCivilCode=pid,cecArchiveId=archive_id,cecArchiveName=archive_name))
   key=(town,printed)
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
 dst=f'out/{code}.json'
 Path('out').mkdir(exist_ok=True)
 Path(dst).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 proof[code]={'contestId':asset['contestId'],'legalScope':ref,'scopePDFSha256':sha(doc),'notice':notice,'townships':sorted(target),'officialReturns':f,'returnsSHA256':sha(prior),'geometrySHA256':sha(rawPath),'renderSHA256':sha(dst),'rows':len(out),'valid':sum(v['turnout']['valid'] for v in u.values()),'sourceNameCorrections':repairedNames,'sourceGeometryRepairs':rawrepair,'roundedGeometryRepairs':sorted(set(roundedrepair)),'subpixelParts':lost}
print(json.dumps(proof,ensure_ascii=False))
Path('maps-2009-2010-proof.json').write_text(json.dumps({'scope':'All village rows must match the original data and full legal contest scope from each original CEC notice; historical reference geometries are not certified electoral boundaries.','geography':base,'geometryVersion':'10012（2011年12月参考版）','electionDayLegalBoundary':False,'townsSHA256':sha('towns.json'),'cecDec2009ElbaseSha256':sha('dec2009-elbase.csv'),'ris2026CivilCodeBookSha256':sha('ris-2026.txt'),'contests':proof},ensure_ascii=False,indent=2)+'\n')
