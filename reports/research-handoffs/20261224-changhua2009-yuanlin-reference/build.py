#!/usr/bin/env python3
from pathlib import Path
import json, hashlib, math, zipfile, tarfile, io, collections
from osgeo import ogr,gdal
gdal.UseExceptions()
ROOT=Path(__file__).parent
def b(p):return (ROOT/p).read_bytes()
def sha(p):return hashlib.sha256(b(p)).hexdigest()
def blob(p):v=b(p);return hashlib.sha1(b'blob '+str(len(v)).encode()+b'\0'+v).hexdigest()
def j(p):return json.loads(b(p))
def save(p,x): (ROOT/p).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
assert sha('rosters.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
assert sha('rawgeo-10007.json')=='1822297ca5d5dc7d298b4768aadbb62b61b89b115bb666a85024b5892f6e6002'
assert blob('rawgeo-10007.json')=='2d59e298ec68e9b51b92fff5dbb41e39f19c2181'
sourcepins=[]
rs=[]
t=tarfile.open(fileobj=io.BytesIO(b('rosters.tar.gz')))
for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
 bz=t.extractfile(n+'.zip').read();z=zipfile.ZipFile(io.BytesIO(bz));rows={}
 for x in z.read(z.namelist()[0]).splitlines():
  fields=x.split(b',')
  if not fields[0].startswith(b'10007100'):continue
  ns=(fields[2]if len(fields)>3 else fields[1]).strip()
  rows[fields[0].decode()]={'rawHex':ns.hex(),'name':ns.decode('cp950','replace').strip()}
 assert len(rows)==41;rs.append(rows);sourcepins.append([n+'.zip',hashlib.sha256(bz).hexdigest(),len(bz),z.namelist()])
assert all(r==rs[0] for r in rs)
ro=rs[0]; held={k:v for k,v in ro.items()if '\ufffd' in v['name']}
assert list(held)==['10007100030']
old=j('10007-2009-mayor-reference.json');prev={x['id']:x for x in old};assert len(prev)==541
proof={'schemaVersion':1,'status':'candidate_only_not_production','base':'2139549ccf6629cba3b4ebfdf8ee53f707531e8e','electionDate':'2009-12-05','referenceDate':'2011-01-01','exactElectionDayBoundary':False,'officialRosterArchive':'sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz','officialRosterArchiveSHA256':sha('rosters.tar.gz'),'sourcePins':sourcepins,'rosterRows':ro,'stableFullRoster':41,'held':held,'townAlias':{'sourceElectionTownCode':'1000710A','officialRosterCode':'10007100','sourceElectionTownOfficial':'員林鎮','referenceTown':'员林镇','ordinance':'彰化縣政府104年7月27日府民行字第1040247615號，104年8月8日員林鎮改制為員林市','url':'https://www.chcg.gov.tw/TSO/yuanlin/07other/main.aspx?main_id=30945'},'geometry':{'sourceURL':'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10007.json','sourceBlob':blob('rawgeo-10007.json'),'sourceSHA256':sha('rawgeo-10007.json'),'sourceDate':'2011-01','sourcePinArchive':'reports/research-handoffs/20261222-2009-county-mayor/geo-source-index.json','oldPath':'assets/village-history/2011-01-01/10007-2009-mayor-reference.json','oldBlob':blob('10007-2009-mayor-reference.json'),'oldSHA256':sha('10007-2009-mayor-reference.json')},'files':{}}
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for k,url,path in [l.split()for l in (ROOT/'targets').read_text().splitlines()if not l.startswith('council-mountain')]:
 raw=j(k+'-town.json')
 row=[r for v in raw.values()for r in v if r['dept_code']=='10A']
 assert len(row)==1 and row[0]['area_name']=='員林鎮'
 totals=[row[0][q]for q in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 d=j(k+'.json');us=[u for u in d['units']if u['townCode']=='1000710A']
 assert len(us)==41 and len({u['nameOfficial']for u in us})==41 and all(u['townOfficial']=='員林鎮' for u in us)
 assert [sum(u['statistics'][k] for u in us)for k in keys]==totals
 nameToCode={v['name']:code for code,v in ro.items()if code not in held}
 m={};adds={}
 for u in us:
  code=nameToCode.get(u['nameOfficial'])
  if not code: assert u['nameOfficial']=='大峯里';continue
  assert u['id']not in d['historicalReferenceScope']['unitCodes'] and code not in prev
  assert u['sourceCode'] is None and u['unitType']=='village' and u['verification']=='source_and_parent_reconciled'
  st=u['statistics'];assert all(isinstance(st[q],int)and st[q]>=0 for q in keys)
  assert sum(v for _,v in u['votes'])==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  m[u['id']]=[code,u['townCode'],u['townOfficial'],u['nameOfficial'],u['originalReportingCode']]
  adds[u['id']]={'statistics':st,'votes':u['votes']}
 assert len(m)==40 and set(nameToCode.values())=={v[0]for v in m.values()}
 proof['files'][k]={'path':path,'baseBlob':blob(k+'.json'),'sourceURL':url,'sourceSHA256':sha(k+'-town.json'),'sourcePath':'reports/research-handoffs/20261224-changhua2009-yuanlin-reference/raw/'+k+'-town.json','townTotals':totals,'mapRows':m,'additions':adds,'priorReferenceCount':len(d['historicalReferenceScope']['unitCodes']),'positive':sum(x['statistics']['valid_votes']>0 for x in adds.values()),'voteCells':sum(len(x['votes'])for x in adds.values())}
# same projection and rounding as pinned official historical-map renderer
center=(120.97,23.60,275,300)
def proj(lon,lat,precision):
 cl,cp,tx,ty=center
 l,a,q=map(math.radians,(lon-cl,lat,-cp));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(tx+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(ty-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
def render(g,precision):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y,precision) for x,y,*_ in rr.GetPoints()]
   if len(set(pts))<3:return None,''
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
ds=ogr.Open('TopoJSON:'+str(ROOT/'rawgeo-10007.json'));raw={}
for f in ds.GetLayer():
 code=f.GetField('id');assert code not in raw
 raw[code]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
assert len([x for x in raw.values() if x[1]=='10007100'])==41
out={}; projected={};matchedOld=0;precision8=0
maps=next(iter(proof['files'].values()))['mapRows']
oldref={v[0]:v for v in maps.values()}
d=j('mayor-regional.json');units={u['nameOfficial']:u for u in d['units']if u['townCode']=='1000710A'}
for code,(name,town,g) in raw.items():
 if code not in prev and code not in oldref:continue
 assert g.IsValid()
 g6,path6=render(g,6);g8,path8=render(g,8);assert g8 and g8.IsValid()
 if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,n=g6,path6,6
 else:gg,path,n=g8,path8,8
 assert gg.IsValid()and gg.GetArea()>0
 x0,x1,y0,y1=gg.GetEnvelope();box=[x0,y0,x1,y1];pt=lambda p:[round(x,4)for x in p.GetPoint()[:2]]
 projected[code]=gg
 if code in prev:
  # old map may select precision independently; confirm exact source shape
  assert prev[code]['d'] in (path6,path8),code
  matchedOld+=1;continue
 assert town=='10007100' and ro[code]['name']==name
 u=units[name];out[code]={'id':code,'nameOfficial':name,'geoNameOfficial':name,'townId':'1000710A','sourceTownId':'10007100','sourceTownName':'员林镇','originalReportingKey':u['originalReportingKey'],'d':path,'box':box,'center':pt(gg.Centroid()),'labelAnchor':pt(gg.PointOnSurface()),'county':u['county'],'town':u['town'],'name':u['name'],'townOfficial':u['townOfficial']}
 precision8+=n==8
assert len(out)==40 and matchedOld==541
pairs=0
for code in out:
 g=projected[code]; x0,x1,y0,y1=g.GetEnvelope()
 for other,h in projected.items():
  if other==code or(other in out and other<code):continue
  a,b0,c,d=h.GetEnvelope()
  if x1<a or b0<x0 or y1<c or d<y0:continue
  pairs+=1;inter=g.Intersection(h)
  assert inter.GetDimension()!=2 or inter.GetArea()<1e-8,(code,other,inter.GetArea())
save('candidate-geometry.json',[out[k]for k in sorted(out)])
proof['geometry'].update({'candidateSHA256':sha('candidate-geometry.json'),'candidatePath':'assets/village-history/2011-01-01/10007-2009-yuanlin-reference.json','checkedOldPaths':matchedOld,'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':[],'rendered':len(out),'precision8':precision8})
proof['summary']={'links':sum(len(x['mapRows'])for x in proof['files'].values()),'positive':sum(x['positive']for x in proof['files'].values()),'existingVoteCells':sum(x['voteCells']for x in proof['files'].values()),'existingStatisticsFields':160*4}
save('proof.json',proof)
print(proof['summary'],proof['geometry'])
