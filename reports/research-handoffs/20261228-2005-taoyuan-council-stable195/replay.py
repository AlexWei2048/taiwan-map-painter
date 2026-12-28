import urllib.request,json,zipfile,hashlib,io,re,collections,concurrent.futures
base='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/36bdabdd870e8514e32e84716b1deebf27ba4f6e/'
pins=json.loads("[{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/9e7fbeeb-a18d-4d55-9598-4ac862651166.zip\",\"sha256\":\"7080a1d527118f3044445aad4b6be45bb650bd8f9ec2b53089071b9120cc783d\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_94年9月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/953174f6-d700-4715-83e8-67df451f2399.zip\",\"sha256\":\"320e94f3074e9801f8765f5b0d467e5958a54c08ba0461ef0d55991acb2f57ac\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_94年12月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/3c2a418f-d610-45b0-85b8-501b99abee27.zip\",\"sha256\":\"5fee1d87253098bd1484e5c81b55b320cd683badfab7eb8dd9fb8703c41b21b8\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_95年3月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/193fb02d-7098-4474-87d0-7d57e09f1f43.zip\",\"sha256\":\"566557825caf1c9144d1a4cfbc2e2ff74e6fcb6d0e7aa43e7e40b3639d8ec0a3\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_95年6月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/d58b446e-3fc5-4e96-91f5-c3e87636f253.zip\",\"sha256\":\"c028347fcb76ea8662291e91c1b6586489fae3587bbbcbb458fbf6d1b20f0051\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_95年12月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/f25d172e-b5f0-4d63-be45-3d5e4ecbd72b.zip\",\"sha256\":\"58ffd6ada4d31b64e76bf311b00195d6b28e90ad25434a74d112cbbff4ecd8ae\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_96年12月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/941f1517-b45d-4813-bbe4-204db3112cc2.zip\",\"sha256\":\"a080af0925c5cc98052ecdbfc655a9d84f339f78ed1cd56b6950084389fecc7b\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_97年3月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/b6f8c366-003e-4e2e-b168-b0cfeb11b482.zip\",\"sha256\":\"ee3428afbf86633758309c16cc0a23426c90ec7b78e04a903a6d60cf3d2eb1cf\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_97年6月\"},{\"url\":\"https://www.ris.gov.tw/documents/data/5/1/ec0f6883-c6a0-4777-a092-88c0af672537.zip\",\"sha256\":\"eb1cb6e031d8666b64fd2e7d68542e47ffe9d8ca8afd120c20b679f6683c515c\",\"access\":\"record\",\"delivery\":\"official_historical_RIS_village_registry_97年12月\"}]")
direct=json.loads("[{\"id\":\"區域-01003-profiles-D\",\"url\":\"https://db.cec.gov.tw/static/elections/data/profiles/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/D/01_003_00_000_0000.json\",\"sha256\":\"79c897dbefe63d624a667eb123c21081faf99b73bad3434eb89f8a5b4d4c1357\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"},{\"id\":\"區域-01003-tickets-D\",\"url\":\"https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/D/01_003_00_000_0000.json\",\"sha256\":\"3ebbd9fba92a6bf45c9a189a882d9c10bd6d07164f17d6fa43a43fa5780198fc\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"},{\"id\":\"cec-village-statistics\",\"url\":\"https://db.cec.gov.tw/static/elections/data/profiles/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/L/01_003_00_000_0000.json\",\"sha256\":\"e0bc62f0229461884ebb44ff8f85c22e5939f9ef2a87ccfef184c43cfee742db\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"},{\"id\":\"cec-village-votes\",\"url\":\"https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/L/01_003_00_000_0000.json\",\"sha256\":\"339bc3fc7a7bf1a9b0a8cb30b94e9f78d9355cd5104dc46bd58035d6d7731ef8\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"},{\"id\":\"區域-01003-profiles-A\",\"url\":\"https://db.cec.gov.tw/static/elections/data/profiles/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/A/01_003_00_000_0000.json\",\"sha256\":\"861de0520664f939af404a084f89a5fc17d59eff6a7edcff1ccaf8ce5fb26451\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"},{\"id\":\"區域-01003-tickets-A\",\"url\":\"https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/T1/b7242ac7d8f160998b8e2d07293c9785/A/01_003_00_000_0000.json\",\"sha256\":\"a87a0bff7e82105c9485cbd48e5ad4f4ef463ef551eb561707873e78abcadb58\",\"access\":\"record\",\"delivery\":\"official_direct_aggregate\"}]")
paths=['assets/village-elections/2005-council-regional/10003.json','assets/village-elections/2008-president-regional/10003.json','assets/village-history/2011-01-01/10003-2008-reference.json','assets/village-history/2011-01-01/10003-2008-stable-roster-reference.json','reports/research-handoffs/20261226-taoyuan2008-stable-roster-reference/proof.json']
def get(url):
 for i in range(2):
  try: return urllib.request.urlopen(url,timeout=45).read()
  except Exception as e:
   if i: raise
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
 bs=list(ex.map(get,[x['url'] for x in pins+direct]+[base+p for p in paths]))
sha=lambda b:hashlib.sha256(b).hexdigest()
for p,b in zip(pins+direct,bs): assert sha(b)==p['sha256'],(p['url'],sha(b))
rosters=[]
for p,b in zip(pins,bs):
 z=zipfile.ZipFile(io.BytesIO(b)); d={}
 for line in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip())
  assert m,(p['url'],line)
  k,n=m.groups(); assert k not in d; d[k]=n.strip()
 rosters.append(d)
v,s,oldgeo,geo,oldproof=[json.loads(x) for x in bs[-5:]]
assert sha(bs[-2])==oldproof['geometry']['newSHA256']
assert sha(bs[-3])==oldproof['geometry']['oldSHA256']
g={x['id']:x for x in geo}; oldg={x['id']:x for x in oldgeo}
assert len(g)==len(geo)==456 and len(oldg)==len(oldgeo)
assert all(x in g and all(g[x][k]==oldg[x][k] for k in ['d','box','center','labelAnchor','nameOfficial','townOfficial','countyOfficial','townId']) for x in oldg)
print('OLD_GEOMETRY_EXACT',len(oldg))
dp,dt,lp,lt,ap,at=[json.loads(x) for x in bs[len(pins):len(pins)+len(direct)]]
def key(row): return tuple(row[k] for k in ['prv_code','city_code','area_code','dept_code','li_code'])
def stat(row):return [row[k] for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
def votes(rows):return {row['cand_no']:row['ticket_num'] for row in rows}
def flat(z):return [r for rows in z.values() for r in rows]
pidx={key(r):r for r in flat(lp)}
tidx=collections.defaultdict(list)
for r in flat(lt):tidx[key(r)].append(r)
groups=collections.defaultdict(list); da=collections.defaultdict(list)
for u in v['units']:
 k=tuple(u['originalReportingKey'].split(':'));sp=stat(pidx[k]);tv=votes(tidx[k])
 assert pidx[k]['area_name']==u['nameOfficial']
 assert all(r['area_name']==u['nameOfficial'] for r in tidx[k])
 assert sp==list(u['statistics'].values()),(k,sp,u['statistics'])
 uv={int(x[0].split(':')[-1]):x[1] for x in u['votes']}
 assert tv==uv,(k,tv,uv)
 assert sum(uv.values())==sp[2] and sp[1]==sp[2]+sp[3] and sp[1]<=sp[0]
 groups[u['townCode']].append(u);da[k[:3]].append(u)
def sumresults(us):
 st=[sum(u['statistics'][k] for u in us) for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
 vt=collections.Counter()
 for u in us:
  for a,n in u['votes']:vt[int(a.split(':')[-1])]+=n
 return st,dict(vt)
for k,us in da.items():
 st,vt=sumresults(us); p=[r for r in flat(ap) if key(r)[:3]==k]; t=[r for r in flat(at) if key(r)[:3]==k]
 assert len(p)==1 and stat(p[0])==st and votes(t)==vt,(k,st)
print('ALL_ORIGINALS',len(v['units']),sum(len(u['votes']) for u in v['units']),len(da))
target=['10003070','1000305A','10003130','10003020','1000304A','10003120']
proof={}
alladd={}
for t in target:
 us=groups[t];oldtown={'1000304A':'10003040','1000305A':'10003050'}.get(t,t)
 sets=[{k:n for k,n in d.items() if k.startswith(oldtown)} for d in rosters]
 assert all(x==sets[0] for x in sets)
 codes={n:k for k,n in sets[0].items()}
 assert len(codes)==len(us)==len(sets[0]) and {u['nameOfficial'] for u in us}==set(codes)
 k=tuple(us[0]['originalReportingKey'].split(':'))[:4]; assert all(tuple(u['originalReportingKey'].split(':'))[:4]==k for u in us)
 st,vt=sumresults(us); p=[r for r in flat(dp) if key(r)[:4]==k];d=[r for r in flat(dt) if key(r)[:4]==k]
 assert len(p)==1 and stat(p[0])==st and votes(d)==vt,(t,k,p,st)
 tadd={};held=[]
 for u in us:
  uid=u['id'];c=codes[u['nameOfficial']]
  if c not in g: held.append([uid,c,u['nameOfficial']]);continue
  f=g[c]
  assert f['nameOfficial']==u['nameOfficial'] and f['townId']==t and f['townOfficial']==u['townOfficial'],(t,c,f['townId'],f['townOfficial'],u['townOfficial'])
  assert uid not in v['historicalReferenceScope']['unitCodes'] and c not in v['historicalReferenceScope']['unitCodes'].values()
  assert u['sourceCode'] is None and u['unitType']=='village' and u['sourceGrain']=='official_aggregate_village_record'
  old8=[x for x in s['units'] if x['nameOfficial']==u['nameOfficial'] and x['townOfficial']==u['townOfficial'] and s['historicalReferenceScope']['unitCodes'].get(x['id'])==c]
  assert len(old8)==1
  tadd[uid]={"mapId":c,"town":t,"name":u['nameOfficial'],"originalKey":u['originalReportingKey'],"votes":len(u['votes']),"positive":u['statistics']['valid_votes']>0,"previous2008Unit":old8[0]['id']}
 assert len(tadd)==len(set(x['mapId'] for x in tadd.values()))
 proof[t]={"town":us[0]['townOfficial'],"rosterTown":oldtown,"rawRows":len(us),"officialRSTRows":len(sets[0]),"parentStats":st,"parentVotes":vt,"newReferences":len(tadd),"held":held,"rows":tadd}
 alladd.update(tadd)
assert len(alladd)==195 and len(set(x['mapId'] for x in alladd.values()))==195
print('RESULTS',[(k,x['newReferences'],len(x['held'])) for k,x in proof.items()])
# GEOS polygon topology independently replay on exact old/new file, with proper nested ring holes.
import ctypes as C
G=C.CDLL('libgeos_c.so.1')
G.initGEOS.argtypes=[C.c_void_p,C.c_void_p]; G.initGEOS(None,None)
def fn(n,args,ret): f=getattr(G,n);f.argtypes=args;f.restype=ret;return f
P=C.c_void_p;I=C.c_int;D=C.c_double
read=fn('GEOSGeomFromWKT',[C.c_char_p],P);valid=fn('GEOSisValid',[P],C.c_byte);contains=fn('GEOSContains',[P,P],C.c_byte)
area=fn('GEOSArea',[P,C.POINTER(D)],I);inter=fn('GEOSIntersection',[P,P],P);destroy=fn('GEOSGeom_destroy',[P],None)
def getarea(g): o=D();assert area(g,C.byref(o));return o.value
def mk(w): p=read(w.encode());assert p,w[:100];return p
def shape(x):
 rings=[]
 for chunk in re.findall(r'M([^Z]+)Z',x['d']):
  points=re.findall(r'(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)',chunk)
  assert len(points)>=4 and points[0]==points[-1]
  rings.append('('+','.join(a+' '+b for a,b in points)+')')
 assert rings
 ps=[mk('POLYGON ('+r+')') for r in rings];ars=[getarea(p) for p in ps]
 assert all(valid(p)==1 for p in ps),x['id']
 parents=[None]*len(ps)
 for i,p in enumerate(ps):
  big=[j for j,q in enumerate(ps) if ars[j]>ars[i] and contains(q,p)==1]
  if big:parents[i]=min(big,key=lambda j:ars[j])
 def depth(i):return 0 if parents[i] is None else depth(parents[i])+1
 polys=['('+','.join([rings[i]]+[rings[j] for j in range(len(ps)) if parents[j]==i and depth(j)%2==1])+')' for i in range(len(ps)) if depth(i)%2==0]
 geom=mk('MULTIPOLYGON ('+','.join(polys)+')')
 for p in ps:destroy(p)
 return geom
gs={i:shape(x) for i,x in g.items()}
assert all(valid(x)==1 for x in gs.values()) and all(getarea(x)>0 for x in gs.values())
added=set(x['mapId'] for x in alladd.values());tested=0;maxarea=0;seen=set()
for i in added:
 a=g[i]['box']
 for j,x in g.items():
  if i==j or tuple(sorted([i,j])) in seen:continue
  seen.add(tuple(sorted([i,j])))
  b=x['box']
  if min(a[2],b[2])<=max(a[0],b[0]) or min(a[3],b[3])<=max(a[1],b[1]):continue
  tested+=1; p=inter(gs[i],gs[j]);assert p,(i,j)
  ma=getarea(p);destroy(p);maxarea=max(maxarea,ma);assert ma<=1e-8,(i,j,ma)
for p in gs.values():destroy(p)
summary={'base':'36bdabdd870e8514e32e84716b1deebf27ba4f6e','exactElectionDayBoundary':False,'geometry':{'oldPath':paths[2],'oldSHA256':sha(bs[-3]),'newPath':paths[3],'newSHA256':sha(bs[-2]),'oldMapObjectsExact':len(oldg),'allMapObjectsValid':len(g),'sourceProof':paths[4],'sourceProofSHA256':sha(bs[-1]),'materialIntersectionPairs':tested,'maxIntersectionArea':maxarea},'rawSources':{'RIS':[{**p,'bytes':len(b)} for p,b in zip(pins,bs)],'CEC':[{**p,'bytes':len(b)} for p,b in zip(direct,bs[len(pins):])]},'originals':{'units':len(v['units']),'votes':sum(len(u['votes']) for u in v['units']),'stats':4*len(v['units']),'districtParents':len(da),'targetTownParents':len(target)},'newReferences':195,'oldReferences':len(v['historicalReferenceScope']['unitCodes']),'totalReferences':len(v['historicalReferenceScope']['unitCodes'])+195,'positive':sum(x['positive'] for x in alladd.values()),'zero':sum(not x['positive'] for x in alladd.values()),'targetTownProof':proof,'remainingTownQueueKeys':['village:2005-council-regional:10003:'+t for t in groups],'productionDataUnchangedExcept':'historicalReferenceScope.unitCodes','calendarLimit':'All references are 2011 shapes, never election-day legal boundaries or official vote-table codes'}
print('PROOFJSON='+json.dumps(summary,ensure_ascii=False,separators=(',',':')))
