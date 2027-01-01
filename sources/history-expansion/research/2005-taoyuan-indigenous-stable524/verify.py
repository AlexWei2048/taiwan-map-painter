import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-taoyuan-indigenous-stable524/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('taoyuan2005IndigenousStable262Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for b in ['mayor','township','ref2008','pres2008']:
 k=pin[b];raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(b+'.json').write_bytes(raw)
for i,(f,h) in enumerate(zip(pin['geometryFiles'],pin['geometrySHA256s'])):
 raw=(root/f).read_bytes();assert hashlib.sha256(raw).hexdigest()==h;Path('geo'+str(i)+'.json').write_bytes(raw)
for i,k in enumerate(pin['priorGeometryProofs']):
 raw=(root/k['path']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path('prior'+str(i)+'.json').write_bytes(raw)
k=pin['priorMayorProof'];raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path('priorproof.json').write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
import json,hashlib,collections,re,tarfile,zipfile,io,csv
from pathlib import Path
r=lambda p:json.loads(Path(p).read_bytes());h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
P=r('priorproof.json');assert h('priorproof.json')=='defd6a3ad581b5685a994e89db36efde68d68f23ac0d827f6e677dfc3ecdf8b3'
prior={(x['townOfficial'],x['nameOfficial']):x for x in P['rows']};assert len(prior)==262
shards={b:r(b+'.json') for b in ['plains','mountain','mayor','township','ref2008','pres2008']}
g=[]
for i in range(4):
 assert h(f'geo{i}.json')==P['geometry']['sha256s'][i];a=r(f'geo{i}.json');assert len(a)==P['geometry']['lengths'][i];g+=a
byID={x['id']:x for x in g};assert len(byID)==411
for i in range(3):assert h(f'prior{i}.json')==P['geometry']['priorProofs'][i]['sha256']
maps={};selectedRows={};counts={}
def rawcsv(f):return list(csv.DictReader(open(f,encoding='utf-8-sig')))
ncv=rawcsv('nccu-votes.csv');ncs=rawcsv('nccu-stats.csv')
statnames=['registered_voters','ballots_cast','valid_votes','invalid_votes'];nccuNames=['里_選舉人數','里_投票數','里_有效票數','里_無效票數'];cecNames=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
key=lambda x:tuple(x[k] for k in ['prv_code','city_code','area_code','dept_code','li_code'])
for b,d,num in [('plains','十三','13'),('mountain','十四','14')]:
 s=shards[b];ct='桃園縣第'+d+'選區';cn={x['id']:str(int(x['number'])) for x in s['candidates']};nameby={str(int(x['number'])):x['nameOfficial'] for x in s['candidates']}
 assert len(s['units'])==462 and len(cn)==2 and len(s['historicalReferenceScope']['unitCodes'])==73
 nsv={x['里']:x for x in ncs if x['縣市選區']==ct and x['地區別']=='桃園縣'};assert len(nsv)==462
 nv=collections.defaultdict(dict)
 for x in ncv:
  if x['選區']!=ct or x['地區別']!='臺灣省桃園縣':continue
  no=str(int(x['號次']));assert no not in nv[x['里']] and nameby[no]==x['姓名'] and x['里_得票數'].isdigit();nv[x['里']][no]=int(x['里_得票數'])
 assert len(nv)==462
 cp={key(x):x for y in r(b+'-01003-profiles-D.json').values() for x in y};cv=collections.defaultdict(dict)
 for a in r(b+'-01003-tickets-D.json').values():
  for x in a:cv[key(x)][str(int(x['cand_no']))]=x['ticket_num']
 def er(f):return [[y.strip() for y in x] for x in csv.reader(open(b+'-'+f+'.csv',encoding='utf-8-sig'))]
 rawp={tuple(x[:5]):[int(x[i]) for i in [9,8,6,7]] for x in er('elprof') if x[0:2]==['01','003']}
 rawv=collections.defaultdict(dict)
 for x in er('elctks'):
  if x[0:2]==['01','003']:rawv[tuple(x[:5])][str(int(x[6]))]=int(x[7])
 townkeys={tuple(x[:5]):x[5] for x in er('elbase') if x[:2]==['01','003'] and x[2]==num and x[3]!='000' and x[4]=='0000'}
 rawcand=[x for x in er('elcand') if x[:3]==['01','003',num]]
 assert len(rawcand)==2
 sums=collections.defaultdict(lambda:[collections.Counter(),collections.Counter(),collections.Counter()]); selected=[];mm={}
 fullCount={'units':462,'votes':924,'known':0,'null':0,'zeros':0,'derivedInvalidZero':0};selCount={'selected':0,'votes':0,'known':0,'null':0,'zeros':0,'derivedInvalidZero':0}
 for u in s['units']:
  assert u['districtCode']==num and u['unitType']=='village' and u['sourceCode'] is None and u['originalReportingKey'] is None and u['sourceGrain']=='nccu_aggregate_village_record' and u['derivedVoteZeros']==[]
  t=u['townOfficial'];n=u['nameOfficial'];loc=ct+t+n;key0=tuple(u['originalTownKey']);assert townkeys[key0]==t
  v=nv[loc];z=nsv[loc];assert z['鄉鎮']==ct+t and v=={cn[x]:n for x,n in u['votes']};st=[z[f].strip() for f in nccuNames];derived=st[-1]=='--' and all(x.isdigit() for x in st[:3]) and st[1]==st[2]
  if derived:st[-1]='0'
  stats=[int(x) if x.isdigit() else None for x in st];assert stats==[u['statistics'][k] for k in statnames];assert u['invalidVotesBasis']==('derived_from_printed_cast_minus_valid' if derived else 'printed')
  vv,ss,cnt=sums[key0];vv.update(v)
  for i,x in enumerate(stats):
   if x is not None:ss[i]+=x;cnt[i]+=1
  fullCount['known']+=sum(x is not None for x in stats);fullCount['null']+=sum(x is None for x in stats);fullCount['zeros']+=sum(x==0 for x in stats);fullCount['derivedInvalidZero']+=derived
  if (t,n) not in prior:continue
  q=prior[t,n];code=q['mapId'];f=byID[code];assert u['townCode']==q['townCode']==f['townId'] and f['nameOfficial']==n and f['townOfficial']==t and u['id'] not in s['historicalReferenceScope']['unitCodes'] and code not in s['historicalReferenceScope']['unitCodes'].values() and u['boundaryStatus']=='missing'
  assert shards['mayor']['taoyuan2005Mayor262Reference']['unitCodes'][q['id']]==code
  for other in ['township','ref2008','pres2008']:
   y=[x for x in shards[other]['units'] if x['townOfficial']==t and x['nameOfficial']==n and x['townCode']==u['townCode'] and x['unitType']=='village'];assert len(y)==1
   m={x:v for q2 in shards[other].values() if isinstance(q2,dict) for x,v in q2.get('unitCodes',{}).items()};assert m[y[0]['id']]==code
  mm[u['id']]=code;selected.append({'id':u['id'],'town':t,'name':n,'code':code,'mayorId':q['id'],'townshipId':q['townshipReferenceId'],'priorProof':q['priorProof']})
  selCount['selected']+=1;selCount['votes']+=len(u['votes']);selCount['known']+=sum(x is not None for x in stats);selCount['null']+=sum(x is None for x in stats);selCount['zeros']+=sum(x==0 for x in stats);selCount['derivedInvalidZero']+=derived
 assert len(mm)==262 and len(sums)==13
 parents={}
 for key0,(vv,ss,cnt) in sums.items():
  z=cp[key0];a=rawp[key0];v=rawv[key0];dv=cv[key0];assert [z[k] for k in cecNames]==a and all(v.get(k)==x for k,x in dv.items()) and all(v[n]==0 for n in set(v)-set(dv));assert dict(vv)==v
  t=townkeys[key0];uu=[u for u in s['units'] if tuple(u['originalTownKey'])==key0];assert z['ris_prv_code']+z['ris_city_code']+z['ris_dept_code']==uu[0]['townCode'] and all(u['townOfficial']==t for u in uu)
  for i in range(4):assert ss[i]<=a[i] and (cnt[i]!=len(uu) or ss[i]==a[i])
  parents[t]={'units':len(uu),'votes':dict(vv),'statistics':a,'known':dict(cnt)}
 fullCount['parents']=parents;counts[b]={'county':fullCount,'selected':selCount};maps[b]=mm;selectedRows[b]=selected
allrows={q['code']:q['name'] for rows in selectedRows.values() for q in rows};assert len(allrows)==262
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
 if not x['file'].startswith('ris'):continue
 b=Path(x['file']).read_bytes();assert h(x['file'])==x['sha256'];a=ris(b);bad={k:v for k,v in allrows.items() if a.get(k)!=v}
 expected={'10003020080':'興平里','10003020081':'中興里'} if x['file'] in ['ris0.zip','ris1.zip','ris2.zip'] else {}
 assert bad==expected,(x['file'],bad);risChecks.append({'file':x['file'],'sha256':x['sha256'],'count':len(a),'expectedEarlierAbsent':expected})
with tarfile.open('later.tar.gz') as t:
 assert h('later.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
 for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  a=ris(t.extractfile(n+'.zip').read());assert all(a[k]==v for k,v in allrows.items());risChecks.append({'artifact':n+'.zip','count':len(a)})
assert len(risChecks)==20
result={'maps':maps,'rows':selectedRows,'counts':counts,'risChecks':risChecks}
Path('audit.json').write_text(json.dumps(result,ensure_ascii=False));print('EXACT',[(k,v['selected']) for k,v in counts.items()],'RIS 20 new',sum(map(len,maps.values())))

assert json.loads(json.dumps(result['counts']))==pin['sourceCounts'] and result['rows']==pin['rows'] and result['maps']=={k:v['unitCodes'] for k,v in pin['ballots'].items()} and result['risChecks']==pin['risChecks']
