import json,hashlib,zipfile,tarfile,io,re,collections,os
from pathlib import Path
import sys,tempfile,subprocess
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-tainan-county-xinying-madou212/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
subprocess.run(['pdftotext','-layout','crosswalk.pdf','crosswalk.txt'],check=True);assert '民國94年11月從王公里劃分而出' in Path('xinying2.html').read_text()
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('tainanCounty2005Stable53Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for name,k in [('geo.json',pin['geometry']),('ref2004.json',pin['ref2004']),('ref2008.json',pin['ref2008'])]:
 raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(name).write_bytes(raw)
Path('later.tar.gz').write_bytes((root/pin['laterArchive']).read_bytes());Path('rismanifest.json').write_text(json.dumps([[x['file'],x['url'],x['sha256']] for x in pin['raw'] if x['file'].startswith('ris')]+[['later.tar.gz',pin['laterArchive'],pin['laterSHA256']]]))
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
towns={'新營市','麻豆鎮'};hold={'王公里','新東里','舊埔里','舊廍里','晉江里','晋江里','寮廍里','寮部里'}
shards={b:r(b+'.json') for b in ['mayor','council','township','assembly','ref2004','ref2008']};counts={};full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial'] in towns];assert len(a)==(57 if b in ['assembly','ref2004'] else 58),(b,len(a))
 vl=[x for x in rows(b+'-tickets-L.json') if key(x) in {u['id'] for u in a}]
 pl=[x for x in rows(b+'-profiles-L.json') if key(x) in {u['id'] for u in a}]
 assert len(pl)==len(a) and len(vl)==sum(len(u['votes']) for u in a),b
 c={x['id']:x['number'] for x in s['candidates']};vv={t:collections.Counter() for t in towns};ss={t:collections.Counter() for t in towns}
 for u in a:
  t=u['townOfficial'];v={str(x['cand_no']):x['ticket_num'] for x in vl if key(x)==u['id']};z=[x for x in pl if key(x)==u['id']]
  assert len(z)==1 and z[0]['area_name']==u['nameOfficial'] and {x['area_name'] for x in vl if key(x)==u['id']}=={u['nameOfficial']},(b,u['id'],z[0]['area_name'],u['nameOfficial'])
  assert v=={str(c[x]):n for x,n in u['votes']},(b,u['id'],v)
  for k,n in v.items():vv[t][k]+=n
  for k,f in stats.items():assert u['statistics'][k]==z[0][f],(b,u['id'],k);ss[t][k]+=z[0][f]
 for t in towns:
  dp=[x for x in rows(b+'-profiles-D.json') if x['area_name']==t]
  assert len(dp)==1 and dict(ss[t])=={k:dp[0][f] for k,f in stats.items()},(b,t,dp,ss[t])
  if b in ['council','mayor','township','assembly']:
   dv=[x for x in rows(b+'-tickets-D.json') if x['area_name']==t];d={str(x['cand_no']):x['ticket_num'] for x in dv};assert dict(vv[t])==d,(b,t,vv[t],d)
 counts[b]={'units':len(a),'voteCells':len(vl),'statCells':len(pl)*4,'parentVotes':{k:dict(v) for k,v in vv.items()},'parentStatistics':{k:dict(v) for k,v in ss.items()}}
 full[b]={(u['townOfficial'],u['nameOfficial']):u for u in a};assert len(full[b])==len(a)
g=r('geo.json');assert len(g)==516;bygeo={(f['townOfficial'],f['nameOfficial']):f for f in g};m={b:{} for b in ['mayor','council','township','assembly']};proofrows=[];cross={}
for l in Path('crosswalk.txt').read_text().splitlines():
 x=re.match(r'\s*(670000[17]0)\s+(\d{3})\s+臺南市(?:新營區|麻豆區)\s+(\S+)\s+(100110[17]0)\s+(\d{3})\s+臺南縣(?:新營市|麻豆鎮)\s+(\S+)',l)
 if x:
  a,b,c,d,e,f=x.groups();cross[d+e]=(a+b,c,f)
assert len(cross)==58
for k,u in full['council'].items():
 if k[1] in hold:continue
 a=full['assembly'][k];y=full['mayor'][k];t=full['township'][k];v4=full['ref2004'][k];v8=full['ref2008'][k];f=bygeo[k]
 assert u['originalReportingCode']==y['originalReportingCode']==t['originalReportingCode'];assert int(a['originalReportingCode'])==int(u['originalReportingCode'])-(int(u['originalReportingCode'])>=10), (k,[z['originalReportingCode'] for z in [u,a,y,t]])
 assert all(z['sourceCode'] is None for z in [u,a,y,t])
 assert f['townId']==u['townCode']==a['townCode']==y['townCode']==t['townCode']==v4['townCode']==v8['townCode']
 assert f['id']==shards['ref2008']['historicalReferenceScope']['unitCodes'][v8['id']]
 if k[0]=='麻豆鎮':assert f['id']==shards['ref2004']['historicalReferenceScope']['unitCodes'][v4['id']]
 new,nn,on=cross[f['id']];assert nn==on==k[1]
 for b,x in [('council',u),('assembly',a),('mayor',y),('township',t)]:assert not any(x['id'] in obj.get('unitCodes',{}) for obj in shards[b].values() if isinstance(obj,dict));m[b][x['id']]=f['id']
 proofrows.append({'town':k[0],'name':k[1],'code':f['id'],'postReformCode':new,'mayorId':y['id'],'councilId':u['id'],'assemblyId':a['id'],'townshipId':t['id'],'ref2004Id':v4['id'],'ref2008Id':v8['id']})
assert len(proofrows)==53 and all(len(x)==53 for x in m.values())
def loadris(raw,prefix):
 z=zipfile.ZipFile(io.BytesIO(raw));res={}
 for n in z.namelist():
  s=z.read(n).decode('cp950','replace')
  for l in s.splitlines():
   a=re.match(r'^('+prefix+r'\d{3})(.*)',l)
   if a:
    code,rest=a.groups();parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];name=parts[-1].strip();assert code not in res;res[code]=name
 return res
checks=[]
for f,url,digest in sorted([x for x in r('rismanifest.json') if x[0].startswith('ris')],key=lambda x:int(x[0][3:-4])):
 i=int(f[3:-4]);assert h(f)==digest;a=loadris(Path(f).read_bytes(),'100110[17]0');n=57 if i<4 else 58
 assert len(a)==n and all(a[q['code']]==q['name'] for q in proofrows),(f,len(a))
 assert ('10011010029' in a)==(i>=4)
 checks.append({'file':f,'sha256':h(f),'url':url,'districtCombinedCount':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')==r('rismanifest.json')[-1][2]
 for name in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  post=name in ['99-11','101-12'];a=loadris(zz.extractfile(name+'.zip').read(),'670000[17]0' if post else '100110[17]0');assert len(a)==58 and all(a[q['postReformCode' if post else 'code']]==q['name'] for q in proofrows),(name,len(a))
  checks.append({'artifact':name+'.zip','districtCombinedCount':len(a),'postReformCrosswalk':post})
assert counts==pin['sourceCounts'] and all(m[k]==p['unitCodes'] for k,p in pin['ballots'].items());print('EXACT',counts,'RIS',len(checks),'new',sum(map(len,m.values())))
