import urllib.request,json,math,re,hashlib,csv,io,subprocess,concurrent.futures,sys
from osgeo import ogr
from pathlib import Path
proof=json.loads(Path(__file__).with_name('proof.json').read_text());P=proof['params'];B='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/c0b2acd56032ed212ad807cfbeb0d174d75b8c3a/'
def fetch(url,sha=None):
 b=urllib.request.urlopen(url,timeout=90).read()
 if sha:assert hashlib.sha256(b).hexdigest()==sha
 return b
urls={'raw':(P['view']['rawURL'],P['view']['rawSHA256']),'old':(B+P['view']['file'],P['view']['sha256']),'full':(B+P['view']['oldFile'],P['view']['oldSHA256']),'plains':(B+'assets/village-elections/2016-legislative-plains/64000.json',None),'mountain':(B+'assets/village-elections/2016-legislative-mountain/64000.json',None),'base':(P['sameDayBase']['url'],P['sameDayBase']['sha256']),'cross':(P['ris']['officialCrosswalk'],P['ris']['officialCrosswalkSHA256'])}
for x in P['sourceFiles']+proof['parentSources']:urls[x['sourceFile']]=(x['url'],x['sha256'])
for x in P['ris']['sources']:urls[x['date']]=(x['url'],x['sha256'])
with concurrent.futures.ThreadPoolExecutor(max_workers=12)as pool:D=dict(zip(urls,pool.map(lambda u:fetch(*u),urls.values())))
t=json.loads(D['raw']);old=json.loads(D['old']);full=json.loads(D['full']);scale,translate=t['transform']['scale'],t['transform']['translate']; raw=t['objects']['64000']['geometries']
def arc(k,n):
 x=y=0;out=[]
 for dx,dy in t['arcs'][k if k>=0 else ~k]:
  x+=dx;y+=dy;lon,lat=x*scale[0]+translate[0],y*scale[1]+translate[1];l,a,q=map(math.radians,(lon-120.97,lat,-23.60));X,Y,Z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
  out.append((round(275+10000*math.atan2(Y,X*math.cos(q)-Z*math.sin(q)),n),round(300-10000*math.atanh(Z*math.cos(q)+X*math.sin(q)),n)))
 return out if k>=0 else out[::-1]
def ring(ks,n):return [p for i,k in enumerate(ks)for p in arc(k,n)[bool(i):]]
def geometry(f,n):
 pol=[f['arcs']]if f['type']=='Polygon'else f['arcs']
 return ogr.CreateGeometryFromJson(json.dumps({'type':'MultiPolygon','coordinates':[[ring(r,n)for r in p]for p in pol]}))
def parse(x):
 rings=[[(float(a),float(b)) for a,b in re.findall(r'([\d.-]+),([\d.-]+)',p)]for p in x['d'].split('M')[1:]]
 # existing shapes may contain holes; all affected local shapes have distinct polygons; symmetric difference reconstructs hole parity.
 z=None
 for r in rings:
  g=ogr.CreateGeometryFromJson(json.dumps({'type':'Polygon','coordinates':[r+[r[0]]]}))
  if z is None:z=g
  elif g.IsValid() and z.IsValid():z=z.SymDifference(g)
  else:return ogr.CreateGeometryFromJson(json.dumps({'type':'MultiPolygon','coordinates':[[r+[r[0]]]for r in rings]}))
 return z
def pols(g):
 return [g] if g.GetGeometryName()=='POLYGON' else [g.GetGeometryRef(i) for i in range(g.GetGeometryCount())]
gs={f['properties']['id']:geometry(f,8)for f in raw};assert len(gs)==891 and all(g.IsValid()for g in gs.values());oldBy={f['id']:f for f in full}
base=list(csv.reader(io.StringIO(D['base'].decode('utf-8-sig'))));same={(r[3],r[5])for r in base if r[:2]==['64','000']and r[4]!='0000'}
ris=[{r[0]:r[2]for r in csv.reader(io.StringIO(D[x['date']].decode('utf-8-sig')))if len(r)>2}for x in P['ris']['sources']]
cross=subprocess.run(['pdftotext','-layout','-','-'],input=D['cross'],check=True,capture_output=True).stdout.decode()
cases={};shapes=[];metrics=[];idsAll=set();aliases={}
wanted=['64:000:01:010:A001','64:000:01:020:A004','64:000:01:050:A046']
for ballot in ('plains','mountain'):
 s=json.loads(D[ballot]);kind='L2'if ballot=='plains'else'L3';T=json.loads(D[kind+'-64000-tickets.json']);S=json.loads(D[kind+'-64000-profiles.json']);nums={c['id']:int(c['number'])for c in s['candidates']};rows=[]
 for u in s['units']:
  if u['id']not in wanted:continue
  names=u['nameOfficial'].split('、')
  assert all(sum(x['townCode']==u['townCode']and n in x['nameOfficial'].split('、')for x in s['units'])==1 for n in names)
  k=u['originalReportingKey'].split(':');kk='_'.join(k[:4])+'_0000';v=[r for r in T[kk]if r['li_code']==k[-1]];p=[r for r in S[kk]if r['li_code']==k[-1]]
  assert len(p)==1 and all(r['area_name']==u['nameOfficial']for r in v+p)
  assert sorted((r['cand_no'],r['ticket_num'])for r in v)==sorted((nums[i],n)for i,n in u['votes'])
  assert [p[0][z]for z in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')]==[u['statistics'][z]for z in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
  assert u['verification']=='source_and_parent_reconciled'
  row={k:u[k]for k in ('id','townCode','townOfficial','nameOfficial','name','originalReportingCode','districtCode','votes','statistics','sourceGrain')};row['shapeId']=u['townCode']+'-2016-whole-'+u['originalReportingCode'];rows.append(row)
  if ballot!='plains':continue
  members=[]
  for n in names:
   matches=[f for f in raw if f['properties']['town']==u['townCode']and f['properties']['name']==n];assert len(matches)==1
   f=matches[0];m=f['properties']['id'];assert oldBy[m]['nameOfficial']==n and (u['townCode'][-3:],n)in same
   candidates=[m,m[:7]+'1'+m[-3:],m[:7]+'2'+m[-3:]] if m[:8]=='64000050' else [m]
   matches=[k for k in candidates if all(d.get(k)==n for d in ris)];assert len(matches)==1,(m,n,matches)
   if matches[0]!=m:
    aliases[m]=matches[0];assert re.search(r'(?m)^\s*'+matches[0][:8]+r'\s+'+matches[0][-3:]+r'\s+高雄市三民區第(?:一|二)\s*'+re.escape(n)+r'(?:\s|$)',cross)
   members.append(m)
  ids=set(members);assert not ids&idsAll;idsAll|=ids
  z=gs[members[0]]
  for m in members[1:]:z=z.Union(gs[m])
  assert z.IsValid()and abs(sum(gs[m].GetArea()for m in members)-z.GetArea())<1e-8
  for m,g in gs.items():
   if m not in ids and z.Intersects(g):assert z.Intersection(g).GetArea()<1e-8,(u['id'],m)
  coords=[[[[round(x,2),round(y,2)]for x,y in p.GetGeometryRef(i).GetPoints()]for i in range(p.GetGeometryCount())]for p in pols(z)]
  r=ogr.CreateGeometryFromJson(json.dumps({'type':'MultiPolygon','coordinates':coords}));assert r.IsValid()
  # Serialize exact two-digit historical rendering after union, not guessed lines.
  d=''.join('M'+'L'.join(f'{x:g},{y:g}'for x,y in ring[:-1])+'Z'for pol in coords for ring in pol)
  a,b,c,e=r.GetEnvelope();anchor=r.PointOnSurface()
  sh={'id':row['shapeId'],'county':s['county'],'town':u['town'],'townId':u['townCode'],'name':u['name'],'nameOfficial':u['nameOfficial'],'memberIds':members,'memberNames':names,'d':d,'box':[a,c,b,e],'center':[(a+b)/2,(c+e)/2],'labelAnchor':[anchor.GetX(),anchor.GetY()],'wholeGroupOnly':True,'exactElectionDayBoundary':False,'historicalReferenceDate':'2015-10-01','reportingId':u['id']}
  assert parse(sh).IsValid()and parse(sh).SymDifference(r).GetArea()<1e-8
  metrics.append({'id':u['id'],'members':len(ids),'rawArea':z.GetArea(),'projectedArea':r.GetArea(),'sourceMemberAreaSum':sum(gs[m].GetArea()for m in members),'roundedSymDiff':r.SymDifference(z).GetArea(),'outerOverlap':0})
  shapes.append(sh)
 cases[ballot+'-64000']=rows
assert len(idsAll)==91 and len(shapes)==3
keep=[f for f in old if f['id']not in idsAll];assert len(old)-len(keep)==91
for sh in shapes:
 r=parse(sh)
 for f in keep+shapes:
  if f['id']==sh['id']:continue
  a,b,c,d=sh['box'];e,g,h,i=f['box']; 
  if b>i or c<e or a>h or d<g:continue
  x=parse(f)
  if r.Intersects(x):
   assert x.IsValid(),(sh['id'],f['id'],'invalid')
   assert r.Intersection(x).GetArea()<1e-8,(sh['id'],f['id'],r.Intersection(x).GetArea())


import collections
out=[]
for ballot,kind in [('plains','L2'),('mountain','L3')]:
 s=json.loads(D[ballot]);nums={c['id']:int(c['number'])for c in s['candidates']};parentsT=json.loads(D[kind+'-64000-town-tickets.json'])['64_000_00_000_0000'];parentsS=json.loads(D[kind+'-64000-town-profiles.json'])['64_000_00_000_0000']
 for town in ['010','020','050']:
  us=[u for u in s['units']if u['townCode'][-3:]==town];t=collections.Counter()
  for u in us:
   for key,n in u['votes']:t[nums[key]]+=n
  v=[r for r in parentsT if r['dept_code']==town];ss=[r for r in parentsS if r['dept_code']==town];assert len(ss)==1;assert dict(t)=={r['cand_no']:r['ticket_num']for r in v};stats=[sum(u['statistics'][k]for u in us)for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']];assert stats==[ss[0][z]for z in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
  out.append({'ballot':ballot,'town':town,'records':len(us),'votes':{str(k):v for k,v in t.items()},'stats':stats})
assert out==proof['parentChecks'];assert shapes==proof['shapes'];assert aliases==proof['aliases'];assert sorted(idsAll)==proof['removedIds']
root=Path(__file__).resolve().parents[3];blob=(root/P['view']['file']).read_bytes();assert hashlib.sha256(blob).hexdigest()==proof['newFileSHA'];assert json.loads(blob)==keep+shapes
print('8 original CEC L/D tables, 6 exact parent totals, 4 official RIS snapshots, 41 crosswalk aliases, 91 exact source members, 6 whole references, prior geometries unmodified.')
