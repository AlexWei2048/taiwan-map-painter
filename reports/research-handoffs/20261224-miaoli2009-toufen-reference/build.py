#!/usr/bin/env python3
"""Deterministic 2009 Toufen reference candidate replay. No votes or primary boundaries altered."""
from pathlib import Path
import hashlib,json,tarfile,zipfile,io,math,subprocess,sys
from osgeo import ogr,gdal
gdal.UseExceptions()
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
def b(p):return (ROOT/p).read_bytes()
def h(v):return hashlib.sha256(v).hexdigest()
def sha(p):return h(b(p))
def blob(v):return hashlib.sha1(b'blob '+str(len(v)).encode()+b'\0'+v).hexdigest()
def j(p):return json.loads(b(p))
def dump(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
prefix='reports/research-handoffs/20261224-miaoli2009-toufen-reference/'
prior='reports/research-handoffs/20261224-miaoli2009-zhunan-reference/'
rosterPath='sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz'
rawGeo=prefix+'raw/rawgeo-10005.json'
pdf=prefix+'raw/cec2010-miaoli.pdf'
oldPath='assets/village-history/2011-01-01/10005-2009-mayor-reference.json'
zhunanPath='assets/village-history/2011-01-01/10005-2009-zhunan-reference.json'
asset='assets/village-history/2011-01-01/10005-2009-toufen-reference.json'
assert sha(rosterPath)=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
assert sha(rawGeo)=='cc9252dd9a7afa970e1e340a17746f332425b75e54886b7a77e45272d4e874e9'
assert blob(b(rawGeo))=='1b1bbf4f54fcd47ea5279a7c48eb4b8312f02611'
assert sha(pdf)=='32fb70d73a14f4bb2ccdf1f28fe7b60cf2a6c98297e6766e922e3ff59461c5e8'
extract=subprocess.check_output(['pdftotext','-f','4','-l','4','-layout',str(ROOT/pdf),'-'])
assert extract==b(prefix+'raw/cec2010-miaoli-p4.txt')
assert '頭份鎮合興里劃分後增設之文化里' in extract.decode()
assert sha(prior+'proof.json')=='4b6728dd76677e413aaf7bed11bcb7aa0b5a5347858dc9fbd8e30d52c7cff365'
priorProof=j(prior+'proof.json')
rosters=[];sourcePins=[]
t=tarfile.open(fileobj=io.BytesIO(b(rosterPath)))
for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
 bz=t.extractfile(n+'.zip').read();z=zipfile.ZipFile(io.BytesIO(bz));rows={}
 for line in z.read(z.namelist()[0]).splitlines():
  fields=line.split(b',')
  if not fields[0].startswith(b'10005050'):continue
  ns=(fields[2]if len(fields)>3 else fields[1]).strip()
  rows[fields[0].decode()]={'rawHex':ns.hex(),'name':ns.decode('cp950','strict').strip()}
 rosters.append(rows);sourcePins.append([n+'.zip',h(bz),len(bz),z.namelist()])
assert [len(r) for r in rosters]==[31,31,32,32,32,32,32,32]
ro=rosters[0];assert all({k:v for k,v in r.items()if k!='10005050032'}==ro for r in rosters)
assert all(r['10005050032']['name']=='文化里'for r in rosters[2:])
old=j(oldPath);zhunan=j(zhunanPath);prev={x['id']:x for x in old+zhunan};assert len(old)==211 and len(zhunan)==21 and len(prev)==232
held={'10005050031':{'name':'合興里','why':'2010 official CEC original identifies split parent of new 文化里'},'10005050017':{'name':'蟠桃里','why':'2025 secondary report attributes both 文化里 and 中興里 to 蟠桃里; conservatively hold conflicting parent lineage'},'10005050032':{'name':'文化里','why':'new 2010-02, no separate 2009 original return'}}
for k in ['10005050031','10005050017']:assert ro[k]['name']==held[k]['name']
nameToCode={v['name']:k for k,v in ro.items()if k not in held}
assert len(nameToCode)==29
proof={'schemaVersion':1,'status':'candidate_only_not_production','base':'f1f71cfe99602c526a4aaf55a5061a864002b2f2','electionDate':'2009-12-05','referenceDate':'2011-01-01','exactElectionDayBoundary':False,'officialRosterArchive':rosterPath,'officialRosterArchiveSHA256':sha(rosterPath),'sourcePins':sourcePins,'rosterRows':ro,'rosterSnapshots':[len(r)for r in rosters],'held':held,'townAlias':{'sourceElectionTownCode':'1000505A','officialRosterCode':'10005050','sourceElectionTownOfficial':'頭份鎮','referenceTown':'头份镇'},'areaChange':{'pdf':pdf,'url':'https://web.cec.gov.tw/api/file/fb5ab77b-803c-4fcf-843d-a1a80279caf5.pdf','pdfSHA256':sha(pdf),'physicalPage':4,'printedPage':3,'officialSplit':'合興里劃分後增設之文化里','effectiveMonth':'2010-02','effectiveDateContext':'https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482','conflictingLaterSource':'https://n.yam.com/article/20251018889084','policy':'Hold both historical parent candidates rather than infer, all 29 others have same decoded name and code across eight official snapshots.'},'geometry':{'sourceURL':'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10005.json','sourceBlob':blob(b(rawGeo)),'sourceSHA256':sha(rawGeo),'sourceDate':'2011-01','sourcePinArchive':'reports/research-handoffs/20261222-2009-county-mayor/geo-source-index.json','oldPath':oldPath,'oldBlob':blob(b(oldPath)),'oldSHA256':sha(oldPath),'zhunanPath':zhunanPath,'zhunanBlob':blob(b(zhunanPath)),'zhunanSHA256':sha(zhunanPath),'priorProof':prior+'proof.json','priorProofSHA256':sha(prior+'proof.json')},'files':{}}
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
for k,f in priorProof['files'].items():
 rawP=prior+f['sourceFile'];assert sha(rawP)==f['sourceSHA256']
 raw=j(rawP);row=[r for v in raw.values()for r in v if r['dept_code']=='05A']
 assert len(row)==1 and row[0]['area_name']=='頭份鎮'
 totals=[row[0][q]for q in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 d=j(f['path']);baseBytes=b(f['path']);marker=d.get('miaoli2009ToufenReference')
 if marker:
  baseBytes=baseBytes.rsplit(b',"miaoli2009ToufenReference":',1)[0]+b'}\n'
 us=[u for u in d['units']if u['townCode']=='1000505A']
 assert len(us)==31 and len({u['nameOfficial']for u in us})==31 and all(u['townOfficial']=='頭份鎮' for u in us)
 assert set(u['nameOfficial']for u in us)=={r['name']for r in ro.values()}
 assert [sum(u['statistics'][k] for u in us)for k in keys]==totals
 m={};adds={}
 for u in us:
  code=nameToCode.get(u['nameOfficial'])
  if not code: assert u['nameOfficial']in ['合興里','蟠桃里'];continue
  assert u['id']not in d['historicalReferenceScope']['unitCodes'] and code not in prev
  assert u['sourceCode'] is None and u['unitType']=='village' and u['verification']=='source_and_parent_reconciled'
  st=u['statistics'];assert all(isinstance(st[q],int)and st[q]>=0 for q in keys)
  assert sum(v for _,v in u['votes'])==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  m[u['id']]=[code,u['townCode'],u['townOfficial'],u['nameOfficial'],u['originalReportingCode']]
  adds[u['id']]={'statistics':st,'votes':u['votes']}
 assert len(m)==29 and set(nameToCode.values())=={v[0]for v in m.values()}
 proof['files'][k]={'path':f['path'],'baseBlob':blob(baseBytes),'sourceURL':f['sourceURL'],'sourceSHA256':sha(rawP),'sourcePath':rawP,'townTotals':totals,'mapRows':m,'additions':adds,'priorReferenceCount':232,'positive':sum(x['statistics']['valid_votes']>0 for x in adds.values()),'voteCells':sum(len(x['votes'])for x in adds.values())}
 if marker:assert marker=={'schemaVersion':1,'proofSHA256':sha(prefix+'proof.json'),'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':m}
# Exact projection and rounding used by the historical reference asset renderer.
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
ds=ogr.Open('TopoJSON:'+str(ROOT/rawGeo));raw={}
for f in ds.GetLayer():
 code=f.GetField('id');assert code not in raw
 raw[code]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
assert len([x for x in raw.values() if x[1]=='10005050'])==32
out={};projected={};matchedOld=0;precision8=0
maps=next(iter(proof['files'].values()))['mapRows'];ownref={v[0]:v for v in maps.values()}
d=j(proof['files']['mayor-regional']['path']);units={u['nameOfficial']:u for u in d['units']if u['townCode']=='1000505A'}
for code,(name,town,g) in raw.items():
 if code not in prev and code not in ownref:continue
 assert g.IsValid()
 g6,path6=render(g,6);g8,path8=render(g,8);assert g8 and g8.IsValid()
 if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,n=g6,path6,6
 else:gg,path,n=g8,path8,8
 assert gg.IsValid()and gg.GetArea()>0
 x0,x1,y0,y1=gg.GetEnvelope();box=[x0,y0,x1,y1];pt=lambda p:[round(x,4)for x in p.GetPoint()[:2]]
 projected[code]=gg
 if code in prev:
  assert prev[code]['d'] in (path6,path8),code
  matchedOld+=1;continue
 assert town=='10005050' and ro[code]['name']==name
 u=units[name];out[code]={'id':code,'nameOfficial':name,'geoNameOfficial':name,'townId':'1000505A','sourceTownId':'10005050','sourceTownName':'头份镇','originalReportingKey':u['originalReportingKey'],'d':path,'box':box,'center':pt(gg.Centroid()),'labelAnchor':pt(gg.PointOnSurface()),'county':u['county'],'town':u['town'],'name':u['name'],'townOfficial':u['townOfficial']}
 precision8+=n==8
assert len(out)==29 and matchedOld==232
pairs=0
for code in out:
 g=projected[code];x0,x1,y0,y1=g.GetEnvelope()
 for other,hg in projected.items():
  if other==code or(other in out and other<code):continue
  a,b0,c,d=hg.GetEnvelope()
  if x1<a or b0<x0 or y1<c or d<y0:continue
  pairs+=1;inter=g.Intersection(hg)
  assert inter.GetDimension()!=2 or inter.GetArea()<1e-8,(code,other,inter.GetArea())
geometry=dump([out[k]for k in sorted(out)])
proof['geometry'].update({'candidateSHA256':h(geometry),'candidatePath':asset,'checkedOldPaths':matchedOld,'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':[],'rendered':len(out),'precision8':precision8})
proof['summary']={'links':sum(len(x['mapRows'])for x in proof['files'].values()),'positive':sum(x['positive']for x in proof['files'].values()),'existingVoteCells':sum(x['voteCells']for x in proof['files'].values()),'existingStatisticsFields':145*4}
if '--verify' in sys.argv:
 assert (HERE/'candidate-geometry.json').read_bytes()==geometry
 assert b(asset)==geometry
 assert (HERE/'proof.json').read_bytes()==dump(proof)
else:
 (HERE/'candidate-geometry.json').write_bytes(geometry)
 (HERE/'proof.json').write_bytes(dump(proof))
print(proof['summary'],proof['geometry'])
