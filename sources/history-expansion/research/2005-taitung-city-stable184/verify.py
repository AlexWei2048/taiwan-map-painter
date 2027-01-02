import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-taitung-city-stable184/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw)
 if 'taitungGuanshan2005Stable30Reference' in u:
  gp=(root/'reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json').read_bytes();assert hashlib.sha256(gp).hexdigest()=='d3ae836f0bcb48032a704f59ceb234b48c596829651ef4c15f57efa3b2fa5297'
  g=json.loads(gp)['ballots'][p['office']+'-'+p['ballot']];m=u.pop('taitungGuanshan2005Stable30Reference')
  assert g['sourceFile']==p['sourceFile'] and m['sourceFile']==p['sourceFile'] and m['proofFile']=='reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json' and m['proofSHA256']==hashlib.sha256(gp).hexdigest() and m['oldShardSHA256']==g['oldShardSHA256'] and m['exactElectionDayBoundary'] is False and m['unitCodes']=={r['id']:r['mapId'] for r in g['rows']} and len(g['rows'])==6
  raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==g['oldShardSHA256']
 u.pop('taitungCity2005Stable46Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for name,k in [('geo.json',pin['geometry']),('leg2004.json',pin['ref2004']),('leg2008.json',pin['ref2008']),('ref2008.json',pin['pres2008']),('proof2008.json',pin['ref2008Proof'])]:
 raw=(root/k['file']).read_bytes()
 # Only this exact subsequent 2004 reference marker may be projected out.
 if name=='leg2004.json' and k['file']=='assets/village-elections/2004-legislative-regional/10014.json' and k['sha256']=='eb658789a3a0455c168867bd95ed1d048c030a8feed614601dbba7447953003b' and hashlib.sha256(raw).hexdigest()=='dd4814ab0fd19996b7ceec31abc736fd26e5cc998c96ec7841869ff5dfa6b895':
  added=(root/'reports/research-handoffs/20270102-2004-taitung-city46/proof.json').read_bytes();assert hashlib.sha256(added).hexdigest()=='45b8255f8a59bcdcfcd766fc498980008669823488453cc22d81cfdc630ca120'
  q=json.loads(added);d=json.loads(raw);m=d.pop('taitungCity2004Stable46Reference')
  assert m['proofFile']=='reports/research-handoffs/20270102-2004-taitung-city46/proof.json' and m['proofSHA256']=='45b8255f8a59bcdcfcd766fc498980008669823488453cc22d81cfdc630ca120' and m['unitCodes']==q['unitCodes'] and m['oldShardSHA256']==k['sha256'] and m['exactElectionDayBoundary'] is False
  at=raw.rfind(b',"taitungCity2004Stable46Reference":');assert at>=0;raw=raw[:at]+b'}\n';assert json.loads(raw)==d
 assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(name).write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
towns={'台東市','臺東市'}
files={'mayor':'mayor','council':'council','township':'township','assembly':'assembly','ref2004':'leg2004','ref2008':'leg2008'}
shards={b:r(f+'.json') for b,f in files.items()};counts={};full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial'] in towns];assert len(a)==46,(b,len(a))
 ids={u['id'] for u in a};vl=[x for x in rows(b+'-tickets-L.json') if key(x) in ids];pl=[x for x in rows(b+'-profiles-L.json') if key(x) in ids]
 assert len(pl)==len(a) and len(vl)==sum(len(u['votes']) for u in a),(b,len(pl),len(vl),sum(len(u['votes']) for u in a))
 c={x['id']:x['number'] for x in s['candidates']};vv=collections.Counter();ss=collections.Counter()
 for u in a:
  v={str(x['cand_no']):x['ticket_num'] for x in vl if key(x)==u['id']};z=[x for x in pl if key(x)==u['id']]
  assert len(z)==1 and z[0]['area_name']==u['nameOfficial'] and {x['area_name'] for x in vl if key(x)==u['id']}=={u['nameOfficial']},(b,u['id'],z[0]['area_name'],u['nameOfficial'])
  assert v=={str(c[x]):n for x,n in u['votes']},(b,u['id'],v)
  vv.update(v)
  for k,f in stats.items():assert u['statistics'][k]==z[0][f],(b,u['id'],k);ss[k]+=z[0][f]
 dp=[x for x in rows(b+'-profiles-D.json') if x['area_name'] in towns]
 assert len(dp)==1 and dict(ss)=={k:dp[0][f] for k,f in stats.items()},(b,dp,ss)
 if b in ['council','mayor','township','assembly']:
  dv=[x for x in rows(b+'-tickets-D.json') if x['area_name'] in towns];d={str(x['cand_no']):x['ticket_num'] for x in dv};assert dict(vv)==d,(b,vv,d)
 counts[b]={'units':len(a),'voteCells':len(vl),'statCells':len(pl)*4,'parentVotes':dict(vv),'parentStatistics':dict(ss)}
 full[b]={u['nameOfficial']:u for u in a};assert len(full[b])==46
g=r('geo.json');assert len(g)==146
bygeo={f['nameOfficial']:f for f in g if f['townId']=='10014010'};assert len(bygeo)==46
m={b:{} for b in ['mayor','council','township','assembly']};proofrows=[]
p2008=r('proof2008.json');assert h('proof2008.json')=='698065df60728500da16e8cb9a4ae4c765c8e4e8da37f9595bbc6b9aa7565e46'
pmap=r('ref2008.json');cert=pmap['taidongTaixi2008Reference'];pres={u['nameOfficial']:u for u in pmap['units'] if u['townOfficial'] in towns};assert len(pres)==46
for k,u in full['council'].items():
 a=full['assembly'][k];y=full['mayor'][k];t=full['township'][k];v4=full['ref2004'][k];v8=full['ref2008'][k];f=bygeo[k]; pv=pres[k]
 assert len({u['originalReportingCode'],a['originalReportingCode'],y['originalReportingCode'],t['originalReportingCode'],v4['originalReportingCode'],v8['originalReportingCode'],pv['originalReportingCode']})==1
 assert all(z['sourceCode'] is None for z in [u,a,y,t])
 assert f['townId']=='10014010' and f['townOfficial']=='臺東市' and cert['unitCodes'][pv['id']]==f['id']
 assert any(z['id']==pv['id'] and z['geoId']==f['id'] and z['statistics']==pv['statistics'] and z['votes']==pv['votes'] for z in p2008['shards']['10014']['president-regional']['rows'])
 for b,x in [('council',u),('assembly',a),('mayor',y),('township',t)]:
  assert not any(x['id'] in obj.get('unitCodes',{}) for obj in shards[b].values() if isinstance(obj,dict));m[b][x['id']]=f['id']
 proofrows.append({'town':'台東市','name':k,'code':f['id'],'mayorId':y['id'],'councilId':u['id'],'assemblyId':a['id'],'townshipId':t['id'],'leg2004Id':v4['id'],'leg2008Id':v8['id'],'pres2008Id':pv['id']})
assert len(proofrows)==46 and all(len(x)==46 for x in m.values())
def loadris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));res={}
 for n in z.namelist():
  s=z.read(n).decode('cp950','replace')
  for l in s.splitlines():
   a=re.match(r'^(10014010\d{3})(.*)',l)
   if a:
    code,rest=a.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];name=parts[-1].strip();assert code not in res;res[code]=name
 return res
checks=[]
for x in [x for x in r('rawmanifest.json') if x['file'].startswith('ris')]:
 f=x['file'];assert h(f)==x['sha256'];a=loadris(Path(f).read_bytes());assert len(a)==46 and all(a[q['code']]==q['name'] for q in proofrows),(f,len(a))
 checks.append({'file':f,'sha256':h(f),'url':x['url'],'count':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')==p2008['sourceRoster']['archiveSHA256']
 for name in p2008['sourceRoster']['archiveDates']:
  a=loadris(zz.extractfile(name+'.zip').read());assert len(a)==46 and all(a[q['code']]==q['name'] for q in proofrows),(name,len(a))
  checks.append({'artifact':name+'.zip','count':len(a)})
assert '臺東市各里行政區域45年來未曾整編過' in Path('county-release.html').read_text()
import subprocess
txt=subprocess.check_output(['pdftotext','-layout','cec-change-p135.pdf','-'],text=True);assert '臺東市原 46 里 1,035 鄰，調整為 38 里 719 鄰' in txt
assert counts==pin['sourceCounts'] and all(m[k]==v['unitCodes'] for k,v in pin['ballots'].items()) and proofrows==pin['rows'] and checks==pin['risChecks'];print('EXACT',[(k,v['units'],v['voteCells'],v['statCells']) for k,v in counts.items()],'RIS',len(checks),'new',sum(map(len,m.values())))
