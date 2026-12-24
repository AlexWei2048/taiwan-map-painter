import json,hashlib,tarfile,zipfile,io,re,math,subprocess,sys
from pathlib import Path
from osgeo import ogr,gdal
gdal.UseExceptions()
ROOT=Path(__file__).resolve().parent;BASE=ROOT.parents[2]
def h(v):return hashlib.sha256(v).hexdigest()
def blob(v):return hashlib.sha1(b'blob '+str(len(v)).encode()+b'\0'+v).hexdigest()
def dump(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def j(p):return json.loads(p.read_bytes())
geo=ROOT/'raw/rawgeo-68000.json';assert h(geo.read_bytes())=='c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7'
pdf=ROOT/'raw/crosswalk.pdf';assert h(pdf.read_bytes())=='65ba2bd7826e724423771b52278f52b99c289dc9a5aaedc38723957eb7cd990a'
roster=BASE/'sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz';assert h(roster.read_bytes())=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];rawkeys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
TOWNS={'05A':('050','蘆竹鄉'),'060':('060','大園鄉'),'070':('070','龜山鄉'),'110':('110','新屋鄉'),'120':('120','觀音鄉'),'130':('130','復興鄉')}
t=tarfile.open(roster);rr=[];pins=[]
for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
 bz=t.extractfile(n+'.zip').read();z=zipfile.ZipFile(io.BytesIO(bz));rows={}
 for l in z.read(z.namelist()[0]).splitlines():
  f=l.split(b',');code=f[0].decode(errors='ignore')
  if not code.startswith('10003') or code[5:8] not in [v[0]for v in TOWNS.values()]:continue
  ns=(f[2]if len(f)>3 else f[1]).strip()
  rows[code]={'name':ns.decode('cp950','replace').strip(),'rawHex':ns.hex()}
 rr.append(rows);pins.append([n+'.zip',h(bz),len(bz)])
assert all(r==rr[0]for r in rr)and len(rr[0])==130
ro=rr[0];cross={}
for nt,nv,na,nn,ot,ov,oa,on in re.findall(r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$',subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode(),re.M):
 if ot+ov in ro:
  assert ot+ov not in cross
  cross[ot+ov]=[nt+nv,na,nn,oa,on]
assert len(cross)==129
assert '10003050005'not in cross
held={'10003060011':'RIS CP950 raw name unreadable; CEC, crosswalk and atlas 菓林村', '10003110020':'CEC 糠榔村; CP950 original invalid; 2014 crosswalk and 2011 map 槺榔村'}
raw={};ds=ogr.Open('TopoJSON:'+str(geo))
for f in ds.GetLayer():
 code=f.GetField('id');assert code not in raw
 raw[code]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
mapping={};towns={}
for td,(rt,tn)in TOWNS.items():
 old={k:v for k,v in ro.items()if k[5:8]==rt};tgeo={k:v for k,v in raw.items()if v[1]=='68000'+rt}
 assert len(old)==len(tgeo)
 for k,v in old.items():
  if k in held:continue
  gid='68000'+k[5:]
  assert gid in tgeo and tgeo[gid][0]==v['name'],(k,v,tgeo.get(gid,[])[:2])
  if k in cross:assert cross[k][0]==gid and cross[k][4][:-1]==v['name'][:-1]
  else:assert k=='10003050005'and v['name']=='大華村'
  mapping[k]=[gid,td,tn,v['name']]
 towns[td]={'sourceTownCode':'10003'+td,'rosterTownCode':'10003'+rt,'officialTown':tn,'fullRoster':len(old),'matched':sum(k in mapping for k in old)}
assert len(mapping)==128
proof={'base':'5f3934287e73019a0745b3413207af4ddc96567d','schemaVersion':1,'status':'candidate_only_not_production','electionDate':'2009-12-05','referenceDate':'2011-01-01','exactElectionDayBoundary':False,'sourceNotes':{'crosswalk':'https://www.ris.gov.tw/documents/data/8/4/10617adb-a896-482a-abd9-7a428884f4b6.pdf','2014change':'https://gazette.tycg.gov.tw/TYBulletin/Home/ViewMain/211','2014stats':'https://www.stat.gov.tw/public/Attachment/632391839IGBKG0IN.pdf','2014dahua':'https://tcmb.culture.tw/zh-tw/detail?id=127360&indexCode=Culture_Place','raw':'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/68000.json'},'rosterSHA256':h(roster.read_bytes()),'rosterSnapshots':pins,'rosterRows':ro,'crosswalkSHA256':h(pdf.read_bytes()),'crosswalkRows':cross,'towns':towns,'held':held,'excludedTown':'龍潭鄉: 31→30, 干城村 deletion','geometry':{'rawSHA256':h(geo.read_bytes()),'rawBlob':blob(geo.read_bytes())},'files':{}}
prev={}
for p in sorted((BASE/'assets/village-history/2011-01-01').glob('10003-2009-*')):
 if p.name=='10003-2009-rural-reference.json':continue
 a=j(p);assert not(set(prev)&{u['id']for u in a});prev.update({u['id']:u for u in a})
 proof['geometry'].setdefault('prior',[]).append([str(p.relative_to(BASE)),len(a),blob(p.read_bytes()),h(p.read_bytes())])
assert len(prev)==299
pdir=BASE/'reports/research-handoffs/20261224-taoyuan2009-yangmei-reference'
for p in sorted((BASE/'assets/village-elections').glob('2009-*/10003.json')):
 d=j(p);baseBytes=p.read_bytes();marker=d.pop('taoyuan2009RuralReference',None)
 if marker:baseBytes=baseBytes.rsplit(b',"taoyuan2009RuralReference":',1)[0]+b'}\n'
 ballot=p.parent.name[5:];rawP=pdir/'raw'/f'{ballot}-town.json';profile=[r for v in j(rawP).values()for r in v]
 covered=set(d['historicalReferenceScope']['unitCodes'])
 for k in d:
  if k.endswith('Reference'):
   mm=d[k].get('mapRows',{});covered.update(mm if isinstance(mm,dict)else [v[0]for v in mm])
 m={};add={};ts={}
 for td,(rt,tn)in TOWNS.items():
  us=[u for u in d['units']if u['townCode']=='10003'+td]
  orig=[r for r in profile if r['dept_code']==td]
  assert len(orig)==1 and orig[0]['area_name']==tn
  assert len(us)==towns[td]['fullRoster'] and len({u['nameOfficial']for u in us})==len(us)
  sums=[sum(u['statistics'][q]for u in us)for q in keys];assert sums==[orig[0][q]for q in rawkeys]
  ts[td]=sums
  lookup={x[3]:k for k,x in mapping.items()if x[1]==td}
  for u in us:
   code=lookup.get(u['nameOfficial'])
   if not code:assert (u['nameOfficial'],td)in [('糠榔村','110'),('菓林村','060')];continue
   assert u['id']not in covered and code not in prev and u['sourceCode']is None and u['unitType']=='village' and u['verification']=='source_and_parent_reconciled'
   st=u['statistics'];assert sum(v for _,v in u['votes'])==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   m[u['id']]=[code,u['townCode'],u['townOfficial'],u['nameOfficial'],u['originalReportingCode']];add[u['id']]={'votes':u['votes'],'statistics':st}
 assert len(m)==128 and set(v[0]for v in m.values())==set(mapping)
 proof['files'][ballot]={'path':str(p.relative_to(BASE)),'baseBlob':blob(baseBytes),'sourcePath':str(rawP.relative_to(BASE)),'sourceSHA256':h(rawP.read_bytes()),'townTotals':ts,'mapRows':m,'additions':add,'positive':sum(u['statistics']['valid_votes']>0 for u in add.values()),'voteCells':sum(len(u['votes'])for u in add.values()),'priorReferenceCount':len(covered)}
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
out={};projected={};matchedOld=0;precision8=0
d=j(BASE/'assets/village-elections/2009-mayor-regional/10003.json');units={(u['townCode'],u['nameOfficial']):u for u in d['units']}
for gid,(name,town,g)in raw.items():
 code='10003'+gid[5:]
 if code not in prev and code not in mapping:continue
 assert g.IsValid(),(code,name)
 g6,path6=render(g,6);g8,path8=render(g,8);assert g8 and g8.IsValid()
 if g6 and g6.IsValid()and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,n=g6,path6,6
 else:gg,path,n=g8,path8,8
 assert gg.IsValid()and gg.GetArea()>0
 projected[code]=gg
 if code in prev:
  assert prev[code]['d'] in (path6,path8),(code,prev[code]['d'][:80],path6[:80])
  matchedOld+=1;continue
 assert mapping[code][0]==gid and mapping[code][3]==name
 u=units['10003'+mapping[code][1],name];x0,x1,y0,y1=gg.GetEnvelope();pt=lambda p:[round(x,4)for x in p.GetPoint()[:2]]
 out[code]={'id':code,'geoOriginalId':gid,'nameOfficial':name,'geoNameOfficial':name,'townId':u['townCode'],'sourceTownId':'10003'+TOWNS[mapping[code][1]][0],'sourceTownName':u['town'],'originalReportingKey':u['originalReportingKey'],'d':path,'box':[x0,y0,x1,y1],'center':pt(gg.Centroid()),'labelAnchor':pt(gg.PointOnSurface()),'county':u['county'],'town':u['town'],'name':u['name'],'townOfficial':u['townOfficial']}
 precision8+=n==8
assert len(out)==128 and matchedOld==299
pairs=0
for code in out:
 g=projected[code];x0,x1,y0,y1=g.GetEnvelope()
 for k,hg in projected.items():
  if k==code or(k in out and k<code):continue
  a,b,c,d=hg.GetEnvelope()
  if x1<a or b<x0 or y1<c or d<y0:continue
  pairs+=1;inter=g.Intersection(hg)
  assert inter.GetDimension()!=2 or inter.GetArea()<1e-8,(code,k,inter.GetArea())
geometry=dump([out[k]for k in sorted(out)]);proof['geometry'].update({'exactOldPaths':matchedOld,'newPaths':len(out),'bboxPairs':pairs,'materialOverlapPairs':[],'precision8':precision8,'candidateSHA256':h(geometry)})
proof['summary']={'physicalVillages':len(out),'links':sum(len(x['mapRows'])for x in proof['files'].values()),'positive':sum(x['positive']for x in proof['files'].values()),'existingVoteCells':sum(x['voteCells']for x in proof['files'].values()),'existingStatisticsFields':len(out)*5*4}
if '--verify' in sys.argv:
 assert (ROOT/'candidate-geometry.json').read_bytes()==geometry
 assert (BASE/'assets/village-history/2011-01-01/10003-2009-rural-reference.json').read_bytes()==geometry
 assert (ROOT/'proof.json').read_bytes()==dump(proof)
else:
 (ROOT/'candidate-geometry.json').write_bytes(geometry);(ROOT/'proof.json').write_bytes(dump(proof))
print(proof['summary']);print(proof['geometry'])
