import json,hashlib,zipfile,tarfile,io,re,collections,os
from pathlib import Path
import sys,tempfile
root=Path(sys.argv[1]).resolve(); temp=tempfile.TemporaryDirectory(); os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-yunlin-mailiao-council11/proof.json').read_bytes()); raw=(root/pin['originals']['file']).read_bytes(); assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read(); assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes']; Path(x['file']).write_bytes(raw)
for b in ['council','township','mayor']:
 raw=(root/('assets/village-elections/2005-'+b+'-regional/10009.json')).read_bytes(); u=json.loads(raw)
 if b=='council':
  u.pop('yunlin2005MailiaoCouncil11Reference'); raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode(); assert hashlib.sha256(raw).hexdigest()==pin['oldShardSHA256']
 Path(b+'.json').write_bytes(raw)
for i,f in enumerate(pin['geometry']['files']): Path('g'+str(i)+'.json').write_bytes((root/f).read_bytes())
Path('yunlinproof.json').write_bytes((root/pin['priorProof']).read_bytes()); Path('later.tar.gz').write_bytes((root/pin['laterArchive']).read_bytes())
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
p=r('yunlinproof.json'); cert=r('township.json')['yunlin2005Township93Reference']; assert cert['proofSHA256']==h('yunlinproof.json')
shards={b:r(b+'.json') for b in ['mayor','township','council']}; counts={}; full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial']=='麥寮鄉']; assert len(a)==12
 vl=[x for x in rows(b+'-tickets-L.json') if key(x) in {u['id'] for u in a}]
 pl=[x for x in rows(b+'-profiles-L.json') if key(x) in {u['id'] for u in a}]
 assert len(pl)==12 and len(vl)==sum(len(u['votes']) for u in a)
 vv=collections.Counter(); ss=collections.Counter()
 for u in a:
  v={str(x['cand_no']):x['ticket_num'] for x in vl if key(x)==u['id']}; z=[x for x in pl if key(x)==u['id']]
  assert len(z)==1 and z[0]['area_name']==u['nameOfficial'] and {x['area_name'] for x in vl if key(x)==u['id']}=={u['nameOfficial']}
  assert v=={x.split(':')[-1]:n for x,n in u['votes']}
  for k,n in v.items():vv[k]+=n
  for k,f in stats.items():assert u['statistics'][k]==z[0][f];ss[k]+=z[0][f]
 dp=[x for x in rows(b+'-profiles-D.json') if x['area_name']=='麥寮鄉'];dv=[x for x in rows(b+'-tickets-D.json') if x['area_name']=='麥寮鄉']
 assert len(dp)==1 and dict(vv)=={str(x['cand_no']):x['ticket_num'] for x in dv}
 assert dict(ss)=={k:dp[0][f] for k,f in stats.items()}
 counts[b]={'units':len(a),'voteCells':len(vl),'statCells':len(pl)*4,'parentVotes':dict(vv),'parentStatistics':dict(ss)}
 full[b]={u['originalReportingCode']:u for u in a}
m={};proofrows=[];geo=[*r('g0.json'),*r('g1.json'),*r('g2.json')];bygeo={f['id']:f for f in geo}
for i,u in sorted(full['council'].items()):
 t=full['township'][i]; y=full['mayor'][i]
 if i=='0255':
  assert (u['nameOfficial'],t['nameOfficial'],y['nameOfficial'])==('瓦窯村','瓦窯村','瓦磘村')
  continue
 code=cert['unitCodes'][t['id']];assert code==shards['mayor']['historicalReferenceScope']['unitCodes'][y['id']]
 assert u['nameOfficial']==t['nameOfficial']==y['nameOfficial']==bygeo[code]['nameOfficial'];assert bygeo[code]['townId']==u['townCode']=='10009130'
 assert u['sourceCode'] is None and y['sourceCode'] is None and t['sourceCode'] is None
 m[u['id']]=code;proofrows.append({'councilId':u['id'],'mayorId':y['id'],'townshipId':t['id'],'name':u['nameOfficial'],'code':code})
assert len(m)==11
def loadris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw)); res={}
 for n in z.namelist():
  s=z.read(n).decode('cp950','replace')
  for l in s.splitlines():
   parts=[p for p in re.split(r"[,\t ]+",l.strip()) if p]
   if parts and re.match(r'^10009130\d{3}$',parts[0]):
    res[parts[0]]=parts[-1].strip()
 return res
checks=[]
for i,x in enumerate(p['rawRIS']):
 f=f'ylris{i}.zip'; assert h(f)==x['sha256'];a=loadris(Path(f).read_bytes())
 assert len(a)==12 and all(a[q['code']]==q['name'] for q in proofrows), (f,a)
 checks.append({'file':f,'sha256':h(f),'url':x['url'],'scopeCount':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')==p['registry']['laterSHA256']
 for name in p['registry']['laterSnapshots']:
  a=loadris(zz.extractfile(name+'.zip').read());assert len(a)==12 and all(a[q['code']]==q['name'] for q in proofrows),(name,a)
  checks.append({'artifact':name+'.zip','scopeCount':len(a)})
assert counts==pin['sourceCounts'] and m==pin['unitCodes']; print('EXACT',counts,'RIS',len(checks),'new',len(m))
