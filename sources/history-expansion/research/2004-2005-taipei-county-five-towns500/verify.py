import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2004-2005-taipei-county-five-towns500/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('taipeiCounty2004to2005FiveTowns125Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for b in ['township','ref2008','pres2008']:
 k=pin[b];raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(b+'.json').write_bytes(raw)
for b,k in pin['geometryInputs'].items():
 raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(b+'.json').write_bytes(raw)
for b,k in pin['priorTownshipProofs'].items():
 raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(b+'-proof.json').write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
import json,hashlib,collections,re,tarfile,zipfile,io,subprocess
from pathlib import Path
r=lambda f:json.loads(Path(f).read_bytes());h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
T=r('township.json');prior={};held={};towns={}
for k in ['sanxia','tamsui','taishan','wugu','xizhi']:
 p=r(k+'-proof.json');m=T[k+'Township2005DisplayReference'];assert h(k+'-proof.json')==m['proofSHA256'] and p['unitCodes']==m['unitCodes'] and p['formalDataUnchanged'] and p['sourceCodesUnchanged'] and p['exactElectionDayBoundary'] is False
 towns[k]=p['townCode'];held[k]=p['held']
 for q in p['rows']:
  u=next(x for x in T['units'] if x['id']==q['id'])
  assert u['votes']==q['votes'] and u['statistics']==q['statistics'] and u['nameOfficial']==q['name'] and m['unitCodes'][u['id']]==q['mapId']
  tag=(u['townOfficial'],u['nameOfficial']);assert tag not in prior;prior[tag]={'town':tag[0],'name':tag[1],'code':q['mapId'],'townCode':u['townCode'],'townshipId':u['id'],'marker':k+'Township2005DisplayReference','proofKey':k,'newCode':q['geoOriginalId'],'newName':q.get('postMergerName',q['name'])}
assert len(prior)==125
G={x['id']:x for b in ['geo','sanxia-geo','tamsui-geo','xizhi-geo'] for x in r(b+'.json')};assert len(G)==997
D={b:r(b+'.json') for b in ['mayor','council','assembly','ref2004','ref2008','pres2008']};ind={}
for b in ['ref2008','pres2008']:
 d=D[b];m={u:v for x in d.values() if isinstance(x,dict) for u,v in x.get('unitCodes',{}).items()}
 ind[b]={(u['townOfficial'],u['nameOfficial']):(u,m.get(u['id'])) for u in d['units'] if u['unitType']=='village'}
rows={};maps={};counts={};heldTargets={}
raw=lambda f:[x for y in r(f).values() for x in y];key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'));stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
for b in ['mayor','council','assembly','ref2004']:
 s=D[b];c={x['id']:str(x['number']) for x in s['candidates']};vl=collections.defaultdict(list);pl=collections.defaultdict(list)
 for x in raw(b+'-tickets-L.json'):vl[key(x)].append(x)
 for x in raw(b+'-profiles-L.json'):pl[key(x)].append(x)
 old={u:v for q in s.values() if isinstance(q,dict) for u,v in q.get('unitCodes',{}).items()};mm={};aa=[];parents={};hh=[]
 for t in sorted({q['town'] for q in prior.values()}):
  us=[u for u in s['units'] if u['townOfficial']==t];vv=collections.Counter();ss=collections.Counter()
  for u in us:
   v=vl[u['id']];z=pl[u['id']]
   vv.update({c[k]:n for k,n in u['votes']});ss.update(u['statistics'])
   tag=(t,u['nameOfficial'])
   if tag not in prior:
    assert u['id'] not in old;hh.append({'id':u['id'],'town':t,'name':u['nameOfficial']});continue
   q=prior[tag];code=q['code'];f=G[code]
   assert len(z)==1 and len(v)==len(u['votes']) and z[0]['area_name']==u['nameOfficial'] and all(x['area_name']==u['nameOfficial'] for x in v) and {str(x['cand_no']):x['ticket_num'] for x in v}=={c[k]:n for k,n in u['votes']} and all(u['statistics'][k]==z[0][n] for k,n in stats.items())
   assert u['sourceCode'] is None and u['unitType']=='village' and u['boundaryStatus']=='missing' and u['townCode']==q['townCode']==f['townId'] and f['nameOfficial']==q['name'] and f['townOfficial']==t and u['id'] not in old and code not in old.values()
   for other in ['ref2008','pres2008']:
    w,othercode=ind[other][tag];assert w['townCode']==u['townCode'] and othercode==code
   mm[u['id']]=code;aa.append({'id':u['id'],**q})
  Dp=[x for x in raw(b+'-profiles-D.json') if x['area_name']==t];V=[x for x in raw(b+'-tickets-D.json') if x['area_name']==t]
  assert len(Dp)==1 and dict(vv)=={str(x['cand_no']):x['ticket_num'] for x in V} and all(ss[k]==Dp[0][f] for k,f in stats.items())
  parents[t]={'units':len(us),'votes':dict(vv),'statistics':dict(ss)}
 assert len(mm)==125;maps[b]=mm;rows[b]=aa;counts[b]={'selected':125,'voteCells':sum(len(u['votes']) for u in s['units'] if u['id'] in mm),'statisticsCells':500,'parents':parents};heldTargets[b]=hh
assert h('crosswalk.pdf')=='a611a072803155233b54fbe63a4a70be47d0ce8a1252dde1219fe680d60b13a2'
crosswalk={}
for line in subprocess.check_output(['pdftotext','-layout','crosswalk.pdf','-'],text=True).splitlines():
 m=re.search(r'(65000\d{3})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(10001\d{3})\s+(\d{3})\s+(\S+)\s+(\S+)',line)
 if m:
  a,b,c,d,e,f,g,hh=m.groups();crosswalk[e+f]=[a+b,hh,d,g,c]
assert all(crosswalk[q['code']][:3]==[q['newCode'],q['name'],q['newName']] for q in prior.values())
def ris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));a={}
 for n in z.namelist():
  for l in z.read(n).decode('cp950','replace').splitlines():
   m=re.match(r'^((?:10001|65000)\d{6})(.*)',l)
   if m:
    code,rest=m.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];assert code not in a;a[code]=parts[-1]
 return a
risChecks=[]
for x in r('rawmanifest.json'):
 if not x['file'].startswith('ris'):continue
 b=Path(x['file']).read_bytes();assert h(x['file'])==x['sha256'];a=ris(b);assert all(a[q['code']]==q['name'] for q in prior.values());risChecks.append({'file':x['file'],'sha256':x['sha256'],'count':len(a)})
with tarfile.open('later.tar.gz') as t:
 assert h('later.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
 for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  a=ris(t.extractfile(n+'.zip').read());assert all(a.get(q['code'])==q['name'] or a.get(q['newCode'])==q['newName'] for q in prior.values());risChecks.append({'artifact':n+'.zip','count':len(a)})
assert len(risChecks)==20
result={'maps':maps,'rows':rows,'counts':counts,'heldTargets':heldTargets,'priorHolds':held,'risChecks':risChecks}
Path('audit.json').write_text(json.dumps(result,ensure_ascii=False));print('EXACT',[(k,v['selected'],v['voteCells']) for k,v in counts.items()],'RIS 20 new',sum(map(len,maps.values())), 'held',[(k,len(v)) for k,v in heldTargets.items()])

assert json.loads(json.dumps(result['counts']))==pin['sourceCounts'] and result['rows']==pin['rows'] and result['maps']=={k:v['unitCodes'] for k,v in pin['ballots'].items()} and result['risChecks']==pin['risChecks'] and result['heldTargets']==pin['originalHeldScopes'] and result['priorHolds']==pin['priorHolds']
