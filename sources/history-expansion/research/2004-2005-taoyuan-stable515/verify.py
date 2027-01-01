import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2004-2005-taoyuan-stable515/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('taoyuan2004to2005Stable515Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for b in ['mayor','township','ref2008','pres2008']:
 k=pin[b];raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(b+'.json').write_bytes(raw)
for i,(f,h) in enumerate(zip(pin['geometryFiles'],pin['geometrySHA256s'])):
 raw=(root/f).read_bytes();assert hashlib.sha256(raw).hexdigest()==h;Path('geo'+str(i)+'.json').write_bytes(raw)
for i,k in enumerate(pin['priorGeometryProofs']):
 raw=(root/k['path']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path('prior'+str(i)+'.json').write_bytes(raw)
k=pin['priorMayorProof'];raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path('priorproof.json').write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
r=lambda p:json.loads(Path(p).read_bytes()); h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
p=r('priorproof.json');towns=set(q['townOfficial'] for q in p['rows']); prior={(q['townOfficial'],q['nameOfficial']):q for q in p['rows']};assert len(prior)==262
shards={b:r(b+'.json') for b in ['assembly','ref2004','mayor','township','ref2008','pres2008']}
assert h('priorproof.json')=='defd6a3ad581b5685a994e89db36efde68d68f23ac0d827f6e677dfc3ecdf8b3'
g=[]
for i in range(4):
 assert h(f'geo{i}.json')==p['geometry']['sha256s'][i];a=r(f'geo{i}.json');assert len(a)==p['geometry']['lengths'][i];g+=a
byID={x['id']:x for x in g};assert len(byID)==411
for i in range(3):assert h(f'prior{i}.json')==p['geometry']['priorProofs'][i]['sha256']
maps={};selectedRows={};counts={};holds={}
for ballot in ['assembly','ref2004']:
 s=shards[ballot];c={x['id']:str(x['number']) for x in s['candidates']};oldMap=s['historicalReferenceScope']['unitCodes'];assert len(oldMap)==73
 raw=lambda k:[x for a in r(ballot+'-'+k+'.json').values() for x in a]
 key=lambda x:':'.join(x[k] for k in ['prv_code','city_code','area_code','dept_code','li_code'])
 vl=collections.defaultdict(list)
 for x in raw('tickets-L'):vl[key(x)].append(x)
 pl=collections.defaultdict(list)
 for x in raw('profiles-L'):pl[key(x)].append(x)
 dv=raw('tickets-D');dp=raw('profiles-D');stat={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
 counts[ballot]={'selectedVotes':0,'selectedStatistics':0,'parent':{}}
 scope={}; rr=[]; hold=[]
 for t in towns:
  vv=collections.Counter();ss=collections.Counter();a=[u for u in s['units'] if u['townOfficial']==t]
  for u in a:
   v=vl[u['id']];z=pl[u['id']];assert len(z)==1 and len(v)==len(u['votes']) and {str(x['cand_no']):x['ticket_num'] for x in v}=={c[x]:n for x,n in u['votes']}
   assert all(u['statistics'][k]==z[0][f] for k,f in stat.items())
   vv.update({c[k]:n for k,n in u['votes']});ss.update(u['statistics'])
  D=[x for x in dp if x['area_name']==t];V=[x for x in dv if x['area_name']==t];assert len(D)==1 and dict(vv)=={str(x['cand_no']):x['ticket_num'] for x in V} and all(ss[k]==D[0][f] for k,f in stat.items())
  counts[ballot]['parent'][t]={'units':len(a),'votes':dict(vv),'statistics':dict(ss)}
 tmap={(u['townOfficial'],u['nameOfficial']):u for u in s['units'] if u['unitType']=='village'}
 for loc,q in prior.items():
  t,n=loc;u=tmap.get(loc)
  if not u or u['townCode']!=q['townCode'] or (t=='中壢市' and n in ['興國里','中山里','中興里','興平里']) or (t=='龍潭鄉' and n in ['干城村','龍祥村']):
   hold.append({'town':t,'name':n,'targetId':u['id'] if u else None});continue
  v=vl[u['id']];z=pl[u['id']];assert all(x['area_name']==n for x in v) and z[0]['area_name']==n
  code=q['mapId'];f=byID[code];assert f['townId']==u['townCode'] and f['townOfficial']==t and f['nameOfficial']==n and u['sourceCode'] is None and u['boundaryStatus']=='missing' and u['id'] not in oldMap and code not in oldMap.values()
  assert shards['mayor']['taoyuan2005Mayor262Reference']['unitCodes'][q['id']]==code
  for b in ['township','ref2008','pres2008']:
   y=[x for x in shards[b]['units'] if x['townOfficial']==t and x['nameOfficial']==n and x['townCode']==u['townCode'] and x['unitType']=='village'];assert len(y)==1
   m={x:v for q2 in shards[b].values() if isinstance(q2,dict) for x,v in q2.get('unitCodes',{}).items()}
   assert m[y[0]['id']]==code
  scope[u['id']]=code;rr.append({'id':u['id'],'town':t,'name':n,'code':code,'mayorId':q['id'],'townshipId':q['townshipReferenceId'],'priorProof':q['priorProof']})
  counts[ballot]['selectedVotes']+=len(u['votes']);counts[ballot]['selectedStatistics']+=4
 assert len(scope)==(258 if ballot=='assembly' else 257)
 counts[ballot]['selected']=len(scope);maps[ballot]=scope;selectedRows[ballot]=rr;holds[ballot]=hold
 assert len(set(scope.values()))==len(scope)
allrows={q['code']:q['name'] for v in selectedRows.values() for q in v}
def ris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));a={}
 for n in z.namelist():
  for l in z.read(n).decode('cp950','replace').splitlines():
   m=re.match(r'^(10003\d{6})(.*)',l)
   if m:
    code,rest=m.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];assert code not in a;a[code]=parts[-1]
 return a
risChecks=[]
for x in r('rawmanifest.json'):
 if not x['file'].startswith('ris') or not x['file'].endswith('.zip'):continue
 b=Path(x['file']).read_bytes();assert h(x['file'])==x['sha256'];a=ris(b);assert all(a[k]==v for k,v in allrows.items());risChecks.append({'file':x['file'],'sha256':x['sha256'],'count':len(a)})
assert h('later.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
with tarfile.open('later.tar.gz') as t:
 for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  a=ris(t.extractfile(n+'.zip').read());assert all(a[k]==v for k,v in allrows.items());risChecks.append({'artifact':n+'.zip','count':len(a)})
for k in ['ris9401add.txt','ris9401delete.txt']:assert not any(l.startswith('10003') for l in Path(k).read_bytes().decode('cp950').splitlines())
assert len(risChecks)==20
result={'counts':counts,'maps':maps,'rows':selectedRows,'holds':holds,'risChecks':risChecks}
Path('audit.json').write_text(json.dumps(result,ensure_ascii=False));print('EXACT',[(k,v['selected'],v['selectedVotes'],v['selectedStatistics']) for k,v in counts.items()],'RIS 20 new',sum(map(len,maps.values())))

assert result['counts']==pin['sourceCounts'] and result['rows']==pin['rows'] and result['maps']=={k:v['unitCodes'] for k,v in pin['ballots'].items()} and result['risChecks']==pin['risChecks'] and result['holds']==pin['originalHeldScopes']
