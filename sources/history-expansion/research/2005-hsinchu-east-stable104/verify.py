import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-hsinchu-east-stable104/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('hsinchuEast2005StableReference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for name,k in [('geo.json',pin['geometry']),('leg2004.json',pin['ref2004']),('leg2008.json',pin['ref2008']),('ref2008.json',pin['pres2008'])]:
 raw=(root/k['file']).read_bytes()
 # Only this exact subsequent 2004 reference marker may be projected out.
 if name=='leg2004.json' and k['file']=='assets/village-elections/2004-legislative-regional/10018.json' and k['sha256']=='398ad7404ddcb6548fcc7a661456bf753a93d9c784734d2d6170315d5d4ec422' and hashlib.sha256(raw).hexdigest()=='01ff784b5d8e9c40eadf3bd63f53403fca8fce527a60a54e7a8870c4e74045c4':
  added=(root/'reports/research-handoffs/20270102-2004-hsinchu-east44/proof.json').read_bytes();assert hashlib.sha256(added).hexdigest()=='bdf87ffe1a7ed44efe048dfa38c6d0b78def13caa5bd749cd02d7c89e1a86636'
  q=json.loads(added);d=json.loads(raw);m=d.pop('hsinchuEast2004Stable44Reference')
  assert m['proofFile']=='reports/research-handoffs/20270102-2004-hsinchu-east44/proof.json' and m['proofSHA256']=='bdf87ffe1a7ed44efe048dfa38c6d0b78def13caa5bd749cd02d7c89e1a86636' and m['unitCodes']==q['unitCodes'] and m['oldShardSHA256']==k['sha256'] and m['exactElectionDayBoundary'] is False
  at=raw.rfind(b',"hsinchuEast2004Stable44Reference":');assert at>=0;raw=raw[:at]+b'}\n';assert json.loads(raw)==d
 assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(name).write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
files={'mayor':'mayor','council':'council','assembly':'assembly','ref2004':'leg2004','ref2008':'leg2008'}
shards={b:r(f+'.json') for b,f in files.items()};counts={};full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial']=='東區'];assert len(a)=={'mayor':55,'council':17,'assembly':53,'ref2004':52,'ref2008':53}[b],(b,len(a))
 ids={u['id'] for u in a};allv=rows(b+'-tickets-L.json');allp=rows(b+'-profiles-L.json');vl=[x for x in allv if key(x) in ids];pl=[x for x in allp if key(x) in ids]
 assert len(pl)==len(a) and len(vl)==sum(len(u['votes']) for u in a),(b,len(pl),len(vl),sum(len(u['votes']) for u in a))
 c={x['id']:x['number'] for x in s['candidates']};vv=collections.Counter();ss=collections.Counter();prefix=':'.join(a[0]['id'].split(':')[:4])+':'
 for u in a:
  assert u['id'].startswith(prefix)
  v={str(x['cand_no']):x['ticket_num'] for x in vl if key(x)==u['id']};z=[x for x in pl if key(x)==u['id']]
  assert len(z)==1 and z[0]['area_name']==u['nameOfficial'] and {x['area_name'] for x in vl if key(x)==u['id']}=={u['nameOfficial']},(b,u['id'],z[0]['area_name'],u['nameOfficial'])
  assert v=={str(c[x]):n for x,n in u['votes']},(b,u['id'],v)
  vv.update(v)
  for k,f in stats.items():assert u['statistics'][k]==z[0][f],(b,u['id'],k);ss[k]+=z[0][f]
 dps=[x for x in rows(b+'-profiles-D.json') if x['area_name']=='東區'];assert len(dps)==1
 dp={k:dps[0][f] for k,f in stats.items()};rawv=[x for x in allv if key(x).startswith(prefix)];rawp=[x for x in allp if key(x).startswith(prefix)];rawsum={k:sum(x[f] for x in rawp) for k,f in stats.items()}
 if b!='council':assert rawsum==dp,(b,rawsum,dp)
 else:
  rawp=[x for x in allp if x['dept_code']=='001'];rawsum={k:sum(x[f] for x in rawp) for k,f in stats.items()};assert rawsum==dp,(b,rawsum,dp)
 rawvotes=collections.Counter()
 for x in rawv:rawvotes[str(x['cand_no'])]+=x['ticket_num']
 dv=None
 if b in ['council','mayor','assembly']:
  drows=[x for x in rows(b+'-tickets-D.json') if x['area_name']=='東區'];dv={str(x['cand_no']):x['ticket_num'] for x in drows}
  if b!='council':assert dict(rawvotes)==dv,(b,rawvotes,dv)
  else:
   assert sum(dv.values())==35189 and dict(rawvotes)!=dv;ar=[x for x in rows('council-tickets-A.json') if x['area_code']=='02'];ap=[x for x in rows('council-profiles-A.json') if x['area_code']=='02'];assert dict(vv)=={str(x['cand_no']):x['ticket_num'] for x in ar};assert len(ap)==1 and dict(ss)=={k:ap[0][f] for k,f in stats.items()}
 if b!='council':assert dict(ss)==dp and dict(vv)==dict(rawvotes)
 else:assert len(rawp)==55 and len(pl)==17 and ss['valid_votes']==20281 and dp['valid_votes']==72862
 counts[b]={'formalUnits':len(a),'formalVoteCells':len(vl),'formalStatCells':len(pl)*4,'formalVotes':dict(vv),'formalStatistics':dict(ss),'rawFullDistrictRows':len(rawp),'rawSameConstituencyVoteCells':len(rawv),'rawSameConstituencyVotes':dict(rawvotes),'rawFullDistrictStatistics':dp,'parentVotesOriginalD':dv,'note':'D2 formal 17 rows exact independent A control; D stats concatenate D1+D2, D票35189 mismatches D2 L20281; preserve original conflict/no claim D1 adopted' if b=='council' else 'formal whole scope exact parent'}
 full[b]={u['nameOfficial']:u for u in a if u['unitType']=='village' and ';' not in u['nameOfficial'] and '、' not in u['nameOfficial']}
g=r('geo.json');assert len(g)==119
bygeo={f['nameOfficial']:f for f in g if f['townId']=='10018010'};assert len(bygeo)==51
m={b:{} for b in ['mayor','council','assembly']};proofrows=[]
pmap=r('ref2008.json');pres={u['nameOfficial']:u for u in pmap['units'] if u['townOfficial']=='東區' and u['unitType']=='village' and '、' not in u['nameOfficial']};assert len(pres)==51
hold={'高峰里','偉功里','武功里','育賢里','三民里','關東里','金山里','光復里','東園里'}
selected=set.intersection(*(set(full[k]) for k in ['mayor','assembly','ref2004','ref2008']),set(pres),set(bygeo))-hold
assert len(selected)==44 and len(selected&set(full['council']))==16
for k in sorted(selected):
 a=full['assembly'][k];y=full['mayor'][k];u=full['council'].get(k);v4=full['ref2004'][k];v8=full['ref2008'][k];f=bygeo[k];pv=pres[k]
 assert all(z['sourceCode'] is None for z in [a,y]+([u] if u else []))
 assert all(z['townCode']=='10018010' for z in [a,y,v4,v8,pv]+([u] if u else []))
 assert f['townId']=='10018010' and f['townOfficial']=='東區' and pmap['historicalReferenceScope']['unitCodes'][pv['id']]==f['id']
 for b,x in [('council',u),('assembly',a),('mayor',y)]:
  if x is None:continue
  assert not any(x['id'] in obj.get('unitCodes',{}) for obj in shards[b].values() if isinstance(obj,dict));m[b][x['id']]=f['id']
 proofrows.append({'town':'東區','name':k,'code':f['id'],'mayorId':y['id'],'councilId':u['id'] if u else None,'assemblyId':a['id'],'leg2004Id':v4['id'],'leg2008Id':v8['id'],'pres2008Id':pv['id']})
assert len(proofrows)==44 and [len(m[k]) for k in ['mayor','council','assembly']]==[44,16,44]
def loadris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));res={}
 for n in z.namelist():
  s=z.read(n).decode('cp950','replace')
  for l in s.splitlines():
   a=re.match(r'^(10018010\d{3})(.*)',l)
   if a:
    code,rest=a.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];name=parts[-1].strip();assert code not in res;res[code]=name
 return res
checks=[]
for x in [x for x in r('rawmanifest.json') if x['file'].startswith('ris')]:
 f=x['file'];assert h(f)==x['sha256'];a=loadris(Path(f).read_bytes());assert all(a[q['code']]==q['name'] for q in proofrows),(f,len(a))
 checks.append({'file':f,'sha256':h(f),'url':x['url'],'count':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
 for name in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  a=loadris(zz.extractfile(name+'.zip').read());assert all(a[q['code']]==q['name'] for q in proofrows),(name,len(a))
  checks.append({'artifact':name+'.zip','count':len(a)})
assert counts==pin['sourceCounts'] and all(m[k]==v['unitCodes'] for k,v in pin['ballots'].items()) and proofrows==pin['rows'] and checks==pin['risChecks'];print('EXACT',[(k,v['formalUnits'],v['formalVoteCells'],v['formalStatCells'],v['rawFullDistrictRows']) for k,v in counts.items()],'RIS',len(checks),'new',sum(map(len,m.values())))
