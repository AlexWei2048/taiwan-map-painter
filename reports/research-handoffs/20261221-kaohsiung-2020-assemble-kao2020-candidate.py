import collections,ctypes as C,hashlib,json,pathlib,re
P=pathlib.Path
read=lambda p: json.loads(P(p).read_text())
proof=read('proof.json')
rows=proof['acceptedScope']['stations']+read('expanded.json')['scope']+read('qishan-meinong.json')['scopeVerifiedRows']
assert len(rows)==129 and sorted(x['station'] for x in rows)==list(range(1,130))
maprows={r['id']:r for r in read('map.json')}
groups=collections.defaultdict(list)
for r in rows: groups[r['code']].append(r)
assert len(groups)==99 and len({r['district'] for r in rows})==9
G=C.CDLL('libgeos_c.so.1')
G.initGEOS(None,None)
for fn,args,out in [('GEOSGeomFromWKT',[C.c_char_p],C.c_void_p),('GEOSisValid',[C.c_void_p],C.c_byte),('GEOSGeom_destroy',[C.c_void_p],None)]:
 f=getattr(G,fn);f.argtypes=args;f.restype=out
covered=[];fail=[];units=[]
for code, source in sorted(groups.items()):
 r=source[0]; m=maprows[code];name=r.get('village',r.get('villageInScope'))
 assert m['nameOfficial']==name
 assert all(z.get('village',z.get('villageInScope'))==name and z['district']==r['district'] for z in source)
 votes=[sum(z['values'][i] for z in source) for i in range(7)]
 assert sum(votes[:3])==votes[3] and votes[3]+votes[4]==votes[5]<=votes[6]
 for sub in m['d'].strip().split('Z'):
  if not sub.strip():continue
  pts=re.findall(r'(-?[0-9.]+),(-?[0-9.]+)',sub)
  assert len(pts)>=3
  if pts[-1]!=pts[0]:pts.append(pts[0])
  geom=G.GEOSGeomFromWKT(('POLYGON(('+','.join(' '.join(p) for p in pts)+'))').encode())
  if not geom or G.GEOSisValid(geom)!=1: fail.append(code)
  if geom:G.GEOSGeom_destroy(geom)
 covered.append({**m,'town':r['district']})
 units.append(dict(townNameAsPrinted=r['district'],villageNameAsPrinted=name,villageOfficialCode=code,ballotVotes=votes[:3],turnout=dict(electorate=votes[6],ballots=votes[5],valid=votes[3],invalid=votes[4]),originalRowReferences=[dict(id=z['station'],pdfPage=z['returnsPage'],scopePage=z['scopePage'],officialGazetteScope=z['scope']) for z in source]))
a=dict(schemaVersion=1,contestId=proof['contest'],date='2020-08-15',office='mayor',nature='by-election',ballot='regional',publicationStatus='official-form8-partial-village-results',scope='official-printed-form4-and-election-day-precinct-jurisdiction-rollup',mapRenderable=False, source={'url':proof['source']['url'],'sha256':proof['source']['sha256'],'locator':'PDF 45–55 頁本批所轄村里及 465–470 頁表四'},ballotOrder=[dict(number=i+1,name=x) for i,x in enumerate(proof['ballot'])],units=units)
bydistrict=collections.Counter(x['townNameAsPrinted'] for x in units)
print(dict(villages=len(units),districts=dict(bydistrict),failedPolygons=sorted(set(fail))))
mdata=[r for r in covered if r['id'] not in fail]
def write(p,d): P(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
write('candidate-returns.json',a)
write('candidate-map.json',mdata)
print(len(mdata), hashlib.sha256(P('candidate-map.json').read_bytes()).hexdigest())

