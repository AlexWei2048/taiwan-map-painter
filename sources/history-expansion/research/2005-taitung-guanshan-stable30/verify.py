import hashlib,json,tarfile,zipfile,csv,io,re, pathlib
from collections import Counter
P=pathlib.Path('.')
sha=lambda b: hashlib.sha256(b).hexdigest()
def read(p):
 b=(P/p).read_bytes()
 if str(p).startswith('assets/village-elections/2005-') and str(p).endswith('/10014.json'):
  s=json.loads(b); m=s.pop('taitungGuanshan2005Stable30Reference',None)
  if m is not None:
   if 'taitungCity2005IndigenousStable84Reference' in s:
    cf='reports/research-handoffs/20270102-2005-taitung-city-indigenous84/proof.json';cb=(P/cf).read_bytes();assert sha(cb)=='987cd6096087dff41679b76648bdcfeb8b271e251326db9f3d59ddd0ae28b8ff'
    cp=json.loads(cb)['ballots'][s['ballot']];cm=s.pop('taitungCity2005IndigenousStable84Reference')
    assert cm=={**cp,'proofSHA256':sha(cb)} and cp['sourceFile']==p and cp['oldShardSHA256']==m['oldShardSHA256']
   z=(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert sha(z)==m['oldShardSHA256'];b=z
 return b
j=lambda p: json.loads(read(p))
names=['德高里','豐泉里','新福里','中福里','電光里','月眉里']
codes={n:'1001403000'+str(i) for n,i in zip(names,[1,2,3,4,6,7])}
arch='sources/history-expansion/research/2005-taitung-city-stable184/originals.tar.gz'
late='sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz'
nccu='sources/history-expansion/research/2005-taoyuan-indigenous-stable524/originals.tar.gz'
geo='assets/village-history/2011-01-01/10014-2008-reference.json'
oldproof='reports/research-handoffs/20270101-2005-taitung-city-stable184/proof.json'
old=j(oldproof);assert sha(read(arch))==old['originals']['sha256'] and sha(read(late))==old['laterSHA256'];assert sha(read(nccu))=='60982253ea8d359c26a17aef472727ed874c7fccbe93bb510e45ac1f9c85797c'
a=tarfile.open(arch); L=tarfile.open(late); N=tarfile.open(nccu); ris=[]
for arc,fn in [(a,arch),(L,late)]:
 for n in arc.getnames():
  if not n.endswith('.zip'):continue
  raw=arc.extractfile(n).read();z=zipfile.ZipFile(io.BytesIO(raw))
  lines=[x for x in z.read(z.namelist()[0]).decode('cp950',errors='replace').splitlines() if x.startswith('10014030')]; assert len(lines)==7
  rows={}
  for line in lines:
   part=line[11:].strip(' ,\t\u3000');part=part.split(',')
   if part[0]=='10014030':part=part[1:]
   rows[line[:11]]=part[0].strip()
  assert all(rows[v]==k for k,v in codes.items()), (n,rows)
  ris.append({'archive':fn,'member':n,'sha256':sha(raw),'rows':rows})
assert len(ris)==20
g=j(geo);assert sha(read(geo))==old['geometry']['sha256'] and len(g)==146
for name,code in codes.items():
 f=[x for x in g if x['id']==code];assert len(f)==1 and f[0]['nameOfficial']==name and f[0]['townId']=='10014030' and f[0]['townOfficial']=='關山鎮' and f[0]['d']
ns={}
for key in ['votes','stats']:
 raw=N.extractfile('nccu-'+key+'.csv').read();assert sha(raw)=={'votes':'055f7c8f9878345421f6ee5b70f30f4c34bc757d586c5efa90cefcbc61db425c','stats':'5529b74c3c16057dfa07ca40fe249b404327a78f03ad9bb5c59880a37e95a7dd'}[key]
 ns[key]=[x for x in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))) if x['里'].startswith('臺東縣') and '關山鎮' in x['里']]
def flat(x):return [v for z in x.values() for v in z]
def n(v):return int(v.replace(',',''))
p={'schemaVersion':1,'status':'reference_candidate','countyCode':'10014','townCode':'10014030','townOfficial':'關山鎮','exactElectionDayBoundary':False,'formalDataUnchanged':True,'sourceCodesUnchanged':True,'geometry':{'file':geo,'sha256':sha(read(geo)),'count':len(g)},'archives':{x:sha(read(x)) for x in [arch,late,nccu,oldproof]},'risChecks':ris,'held':{'nameOfficial':'里壟里','geometryName':'里壠里','code':'10014030005','reason':'原票與歷史圖形字形不一致，歷次官方碼冊原字節解碼異常，不以全局異體或同鎮推定'},'ballots':{}}
for b,k,district in [('mayor-regional','mayor',None),('township-regional','township',None),('national-assembly-party','assembly',None),('council-plains','plains','第八選區'),('council-mountain','mountain','第十一選區')]:
 path=f'assets/village-elections/2005-{b}/10014.json';s=j(path);town=[x for x in s['units'] if x['townOfficial']=='關山鎮'];assert len(town)==7 and set(x['nameOfficial'] for x in town)==set(names+['里壟里'])
 c={x['id']:int(x['number']) for x in s['candidates']}; stats=['registered_voters','ballots_cast','valid_votes','invalid_votes']; rr=[]; sources={}
 if not district:
  for kind in ('tickets','profiles'):
   member=f'{k}-{kind}-L.json';raw=a.extractfile(member).read();pin=next(x for x in old['raw'] if x['file']==member);assert sha(raw)==pin['sha256'];sources[kind]=pin
   if kind=='tickets':t=flat(json.loads(raw))
   else: f=flat(json.loads(raw))
 else:
  dc={};pv={}
  for kind in ('tickets','profiles'):
   raw=read('sources/history-expansion/research/2005-taitung-guanshan-stable30/'+k+'-'+kind+'.json');pin=next(x for x in s['provenance'] if '01014-'+kind+'-D' in x['id']);assert sha(raw)==pin['sha256'];sources[kind]=pin
   arr=[x for x in flat(json.loads(raw)) if x.get('area_name')=='關山鎮'];assert arr and all(x['ris_dept_code']=='030' for x in arr)
   if kind=='tickets':dc={x['cand_no']:x['ticket_num'] for x in arr}
   else:assert len(arr)==1;pv={z:arr[0][x] for z,x in zip(stats,['votable_population','vote_ticket','valid_ticket','invalid_ticket'])}
  got=Counter()
  for u in town:got.update({c[x]:y for x,y in u['votes']})
  assert dict(got)==dc and {z:sum(u['statistics'][z] for u in town) for z in stats}==pv
  sources['townTotals']={'votes':dc,'stats':pv}
 for u in town:
  if u['nameOfficial'] not in codes:continue
  assert u['sourceCode'] is None and u['unitType']=='village' and u['boundaryStatus']=='missing'
  uv={c[x]:y for x,y in u['votes']};us=u['statistics'];assert all(type(us[z])==int for z in stats) and sum(uv.values())==us['valid_votes'] and us['valid_votes']+us['invalid_votes']==us['ballots_cast']
  if not district:
   target=u['id'].split(':'); match=lambda x: [x['prv_code'],x['city_code'],x['area_code'],x['dept_code'],x['li_code']]==target and x['area_name']==u['nameOfficial']; vv={x['cand_no']:x['ticket_num'] for x in t if match(x)};pp=[x for x in f if match(x)]; assert len(pp)==1 and vv==uv
   assert all(pp[0][x]==us[z] for z,x in zip(stats,['votable_population','vote_ticket','valid_ticket','invalid_ticket']))
  else:
   key='臺東縣'+district+'關山鎮'+u['nameOfficial'];v=[x for x in ns['votes'] if x['里']==key]; q=[x for x in ns['stats'] if x['里']==key]; assert len(q)==1 and len(v)==len(uv) and {n(x['號次']):n(x['里_得票數']) for x in v}==uv
   assert all((q[0][x]=='--' and z=='invalid_votes' and u.get('invalidVotesBasis')=='derived_from_printed_cast_minus_valid' and us[z]==0 and us['ballots_cast']==us['valid_votes']) or n(q[0][x])==us[z] for z,x in zip(stats,['里_選舉人數','里_投票數','里_有效票數','里_無效票數']))
  rr.append({'id':u['id'],'nameOfficial':u['nameOfficial'],'mapId':codes[u['nameOfficial']],'votes':u['votes'],'statistics':us})
 assert len(rr)==6
 p['ballots'][b]={'sourceFile':path,'oldShardSHA256':sha(read(path)),'year':s['year'],'electionDate':s['electionDate'],'office':s['office'],'ballot':s['ballot'],'sources':sources,'rows':rr}
 print(b,len(rr),sum(len(x['votes']) for x in rr))
print('proof exact',len(ris),len(p['ballots'])*6)
stable=json.loads(read('reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json'));stable['geometry'].pop('aggregateSHA256');assert json.loads(json.dumps(p,ensure_ascii=False))==stable
