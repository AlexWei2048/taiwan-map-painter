import pathlib,hashlib,json,tarfile,io,os,sys,tempfile
root=pathlib.Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2004-2005-kaohsiung-county-four-towns290/proof.json').read_bytes())
def write(p,b):
 p=pathlib.Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256'];write('originals.tar.gz',raw)
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as T:
 for x in pin['raw']:
  b=T.extractfile(x['file']).read();assert hashlib.sha256(b).hexdigest()==x['sha256'] and len(b)==x['bytes'];write('raw/'+x['file'],b)
for p in pin['ballots'].values():
 f=p['sourceFile'];d=json.loads((root/f).read_bytes());d.pop('kaohsiungCounty2004to2005Stable145Reference');b=(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(b).hexdigest()==p['oldShardSHA256'];write(f,b)
for p in [pin['township'],*pin['priorTownshipProofs'].values(),*pin['geometryInputs'].values()]:
 f=p['file'];b=(root/f).read_bytes();assert hashlib.sha256(b).hexdigest()==p['sha256'];write(f,b)
f=pin['laterArchive'];b=(root/f).read_bytes();assert hashlib.sha256(b).hexdigest()==pin['laterSHA256'];write(f,b)
import json,hashlib,zipfile,tarfile,io,re,collections
from pathlib import Path
r=lambda f:json.loads(Path(f).read_bytes());h=lambda f:hashlib.sha256(Path(f).read_bytes()).hexdigest()
t=r('assets/village-elections/2005-township-regional/10012.json')
u={x['id']:x for x in t['units']}
geo={x['id']:x for f in ['10012-2008-reference.json','10012-2005-township-fengshan74-reference.json','10012-2005-township-gangshan29-reference.json'] for x in r('assets/village-history/2011-01-01/'+f)}
p1=r('reports/research-handoffs/20261230-2005-kaohsiung-fengshan-township74/proof.json')
p2=r('reports/research-handoffs/20261231-2005-kaohsiung-township-sameday71/proof.json')
prior={}
for p,m in [(p1,'fengshan2005Township74Reference'),(p2,'kaohsiung2005Township71Reference')]:
 for a in p['rows']:
  x=u[a['id']];c=a['mapId'];g=geo[c]
  assert x['unitType']=='village' and x['sourceCode']==None and x['votes']==a['votes'] and x['statistics']==a['statistics'] and x['nameOfficial']==a['name'] and t[m]['unitCodes'][x['id']]==c and g['townId']==x['townCode'] and g['nameOfficial']==x['nameOfficial'] and g['geoOriginalId']==a['geoOriginalId']
  k=(x['townOfficial'],x['nameOfficial']);assert k not in prior
  prior[k]={'town':k[0],'name':k[1],'townCode':x['townCode'],'code':c,'townshipId':x['id'],'marker':m,'oldRIS':a.get('oldOfficeRosterCode',a.get('oldOfficialRIS')),'newRIS':a.get('newOfficeRosterCode',a.get('newOfficialRIS')),'newName':g['geoNameOfficial']}
assert len(prior)==145
raw=lambda f:[x for y in r('raw/'+f).values() for x in y];key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'));stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
D={b:r('assets/village-elections/'+f+'/10012.json') for b,f in [('assembly','2005-national-assembly-party'),('ref2004','2004-legislative-regional')]}
rows={};maps={};counts={};held={}
for b,s in D.items():
 c={x['id']:str(x['number']) for x in s['candidates']};vl=collections.defaultdict(list);pl=collections.defaultdict(list)
 for x in raw(b+'-tickets-L.json'):vl[key(x)].append(x)
 for x in raw(b+'-profiles-L.json'):pl[key(x)].append(x)
 old=s['historicalReferenceScope']['unitCodes'];mm={};aa=[];parents={};hh=[]
 for town in sorted({q['town'] for q in prior.values()}):
  us=[x for x in s['units'] if x['townOfficial']==town];vv=collections.Counter();ss=collections.Counter()
  for x in us:
   vv.update({c[k]:n for k,n in x['votes']});ss.update(x['statistics'])
   tag=(town,x['nameOfficial'])
   if tag not in prior:hh.append({'id':x['id'],'town':town,'name':x['nameOfficial'],'oldMapped':x['id'] in old});continue
   a=prior[tag];g=geo[a['code']];v=vl[x['id']];z=pl[x['id']]
   assert len(z)==1 and len(v)==len(x['votes']) and z[0]['area_name']==x['nameOfficial'] and all(y['area_name']==x['nameOfficial'] for y in v) and {str(y['cand_no']):y['ticket_num'] for y in v}=={c[k]:n for k,n in x['votes']} and all(x['statistics'][k]==z[0][n] for k,n in stats.items()),(b,x['id'])
   assert x['sourceCode'] is None and x['unitType']=='village' and x['boundaryStatus']=='missing' and x['townCode']==a['townCode']==g['townId'] and g['nameOfficial']==a['name'] and g['townOfficial']==town and x['id'] not in old and a['code'] not in old.values()
   mm[x['id']]=a['code'];aa.append({'id':x['id'],**a})
  dp=[x for x in raw(b+'-profiles-D.json') if x['area_name']==town];v=[x for x in raw(b+'-tickets-D.json') if x['area_name']==town]
  assert len(dp)==1 and dict(vv)=={str(x['cand_no']):x['ticket_num'] for x in v} and all(ss[k]==dp[0][f] for k,f in stats.items()),(b,town,len(dp),dict(vv),{str(x['cand_no']):x['ticket_num'] for x in v})
  parents[town]={'units':len(us),'votes':dict(vv),'statistics':dict(ss)}
 assert len(mm)==145; maps[b]=mm;rows[b]=aa;counts[b]={'selected':145,'voteCells':sum(len(x['votes']) for x in s['units'] if x['id'] in mm),'statisticsCells':580,'parents':parents};held[b]=hh
def ris(data):
 z=zipfile.ZipFile(io.BytesIO(data));out={}
 for n in z.namelist():
  for l in z.read(n).decode('cp950','replace').splitlines():
   m=re.match(r'^((?:10012|64000)\d{6})(.*)',l)
   if m:
    code,rest=m.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];assert code not in out;out[code]=parts[-1]
 return out
checks=[]
with tarfile.open('originals.tar.gz') as T:
 for n in sorted((x for x in T.getnames() if re.fullmatch(r'ris\d+.zip',x)),key=lambda x:int(x[3:-4])):
  data=T.extractfile(n).read();a=ris(data);bad=[(q['oldRIS'],q['name'],a.get(q['oldRIS'])) for q in prior.values() if a.get(q['oldRIS'])!=q['name']]; assert not bad,(n,bad)
  checks.append({'file':n,'sha256':hashlib.sha256(data).hexdigest(),'count':len(a)})
assert h('sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
with tarfile.open('sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz') as T:
 for n in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  b=T.extractfile(n+'.zip').read();a=ris(b);bad=[(q['oldRIS'],q['newRIS'],q['name'],q['newName'],a.get(q['oldRIS']),a.get(q['newRIS'])) for q in prior.values() if not(a.get(q['oldRIS'])==q['name'] or a.get(q['newRIS'])==q['newName'])]; assert not bad,(n,bad)
  checks.append({'artifact':n+'.zip','count':len(a)})
assert len(checks)==20
import subprocess
with tarfile.open('originals.tar.gz') as T:
 b=T.extractfile('crosswalk.pdf').read()
assert hashlib.sha256(b).hexdigest()=='369907fe5c5c7b0c7a6163907b30173ee267749497f1ec9f7cf97b954af888c5'
lines=subprocess.run(['pdftotext','-layout','-','-'],input=b,stdout=subprocess.PIPE,check=True).stdout.decode().splitlines();crosswalk={}
for line in lines:
 m=re.search(r'(64000\d{3})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(10012\d{3})\s+(\d{3})\s+(\S+)\s+(\S+)',line)
 if m:
  a,c,d,e,f,g,h0,i=m.groups();crosswalk[f+g]=(a+c,i,e)
assert all(crosswalk[q['oldRIS']]==(q['newRIS'],q['name'],q['newName']) for q in prior.values())
out={'maps':maps,'rows':rows,'counts':counts,'held':held,'risChecks':checks}
Path('audit.json').write_text(json.dumps(out,ensure_ascii=False));print('EXACT',[(k,v['selected'],v['voteCells'],len(held[k])) for k,v in counts.items()],'RIS',len(checks))

assert out['maps']=={k:v['unitCodes'] for k,v in pin['ballots'].items()} and out['rows']==pin['rows'] and out['counts']==pin['sourceCounts'] and out['held']==pin['originalHeldScopes'] and out['risChecks']==pin['risChecks']
