import json,hashlib,zipfile,tarfile,io,re,collections,os
from pathlib import Path
import sys,tempfile,subprocess
root=Path(sys.argv[1]).resolve(); temp=tempfile.TemporaryDirectory(); os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2005-tainan-city-stable-three-ballots255/proof.json').read_bytes()); raw=(root/pin['originals']['file']).read_bytes(); assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read(); assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes']; Path(x['file']).write_bytes(raw)
subprocess.run(['pdftotext','-layout','crosswalk.pdf','crosswalk.txt'],check=True);assert '民國九十五年二月水交社﹝興中里、明德里、荔宅里﹞三里里鄰調整' in Path('south.html').read_text();assert '塭南里' in Path('ann.html').read_text() and '公塭里' in Path('ann.html').read_text()
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes(); u=json.loads(raw);u.pop('tainanCity2005Stable85Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for name,key in [('geo.json',pin['geometry']),('geo2008.json',pin['geometry']['sameOfficialReference2008']),('ref2004.json',pin['ref2004']),('ref2008.json',pin['ref2008'])]:
 raw=(root/key['file']).read_bytes()
 # A later reviewed 2004 East/South reference may extend this one archived input.
 # Authenticate the complete new bytes and independent proof, then replay the old bytes exactly.
 if name=='ref2004.json' and hashlib.sha256(raw).hexdigest()!=key['sha256']:
  assert key=={'file':'assets/village-elections/2004-legislative-regional/10021.json','sha256':'666f8702809999d41027ace407a5a0e8484d0570f5885806f3e7c6913afcfd3c'}
  assert hashlib.sha256(raw).hexdigest()=='c9b6996a737c2ff9b123725f11a55dd94ae046c519216ec4b44e0ab015efd91a'
  now=json.loads(raw); marker=now.pop('tainanCity2004Stable78Reference')
  pf='reports/research-handoffs/20270102-2004-tainan-city-stable78/proof.json'; evidence=(root/pf).read_bytes()
  assert hashlib.sha256(evidence).hexdigest()=='a6267dff40e34acb46d14d197e323c203602a55a73519f210ebf65c399c436c4'
  proof=json.loads(evidence)
  assert marker['proofFile']==pf and marker['proofSHA256']==hashlib.sha256(evidence).hexdigest()
  assert marker['sourceFile']==key['file'] and marker['oldShardSHA256']==key['sha256']==proof['oldShardSHA256'] and marker['unitCodes']==proof['unitCodes'] and len(marker['unitCodes'])==78
  assert (now['year'],now['office'],now['ballot'],now['countyCode'],now['electionDate'])==(2004,'legislative','regional','10021','2004-12-11')
  assert marker['exactElectionDayBoundary'] is False and proof['exactElectionDayBoundary'] is False
  raw=(json.dumps(now,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 assert hashlib.sha256(raw).hexdigest()==key['sha256'];Path(name).write_bytes(raw)
Path('later.tar.gz').write_bytes((root/pin['laterArchive']).read_bytes());Path('rismanifest.json').write_text(json.dumps([[x['file'],x['url'],x['sha256']] for x in pin['raw'] if x['file'].startswith('ris')]+[['later.tar.gz',pin['laterArchive'],pin['laterSHA256']]]))
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
towns={'南區','安南區'};hold={'興中里','明德里','荔宅里','塭南里','公塭里','鹽田里'}
shards={b:r(b+'.json') for b in ['mayor','council','assembly','ref2004','ref2008']};counts={};full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial'] in towns];assert len(a)==(90 if b=='ref2008' else 91),(b,len(a))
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
  if b in ['council','mayor','assembly']:
   dv=[x for x in rows(b+'-tickets-D.json') if x['area_name']==t];d={str(x['cand_no']):x['ticket_num'] for x in dv};assert dict(vv[t])==d,(b,t,vv[t],d)
 counts[b]={'units':len(a),'voteCells':len(vl),'statCells':len(pl)*4,'parentVotes':{k:dict(v) for k,v in vv.items()},'parentStatistics':{k:dict(v) for k,v in ss.items()}}
 full[b]={(u['townOfficial'],u['nameOfficial']):u for u in a};assert len(full[b])==len(a)
g=r('geo.json');g08=r('geo2008.json');assert len(g)==182 and len(g08)==227;bygeo={(f['townOfficial'],f['nameOfficial']):f for f in g}
geo08={x['id']:x for x in g08};m={b:{} for b in ['mayor','council','assembly']};proofrows=[]
cross={}
for l in Path('crosswalk.txt').read_text().splitlines():
 x=re.match(r'\s*(670003[35]0)\s+(\d{3})\s+臺南市(?:南區|安南區)\s+(\S+)\s+(100210[26]0)\s+(\d{3})\s+臺南市(?:南區|安南區)\s+(\S+)',l)
 if x:
  a,b,c,d,e,f=x.groups();cross[d+e]=(a+b,c,f)
assert len(cross)==90
for k,u in full['council'].items():
 a=full['assembly'][k];y=full['mayor'][k];v4=full['ref2004'][k]
 if k[1] in hold:continue
 f=bygeo[k];v8=full['ref2008'][k];f08=geo08[f['id']]
 assert u['originalReportingCode']==a['originalReportingCode']==y['originalReportingCode'],k
 assert all(z['sourceCode'] is None for z in [u,a,y])
 assert f['townId']==u['townCode']==a['townCode']==y['townCode']==v4['townCode']==v8['townCode']
 assert f['id']==shards['ref2008']['historicalReferenceScope']['unitCodes'][v8['id']] and f['d']==f08['d'] and f['townId']==f08['townId'] and f['nameOfficial']==f08['nameOfficial']
 if k[0]=='安南區':assert f['id']==shards['ref2004']['historicalReferenceScope']['unitCodes'][v4['id']]
 new,nn,on=cross[f['id']];assert nn==on==k[1]
 for b,x in [('council',u),('assembly',a),('mayor',y)]:assert x['id'] not in shards[b]['historicalReferenceScope']['unitCodes'];m[b][x['id']]=f['id']
 proofrows.append({'town':k[0],'name':k[1],'code':f['id'],'postReformCode':new,'mayorId':y['id'],'councilId':u['id'],'assemblyId':a['id'],'ref2004Id':v4['id'],'ref2008Id':v8['id']})
assert len(proofrows)==85 and all(len(x)==85 for x in m.values())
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
for f,url,digest in sorted(r('rismanifest.json')[:12],key=lambda x:int(x[0][3:-4])):
 i=int(f[3:-4]);assert h(f)==digest;a=loadris(Path(f).read_bytes(),'100210[26]0');n=91 if i<5 else 90
 assert len(a)==n and all(a[q['code']]==q['name'] for q in proofrows),(f,len(a))
 checks.append({'file':f,'sha256':h(f),'url':url,'districtCombinedCount':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')==r('rismanifest.json')[-1][2]
 for name in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  post=name in ['99-11','101-12'];a=loadris(zz.extractfile(name+'.zip').read(),'670003[35]0' if post else '100210[26]0');assert len(a)==90 and all(a[q['postReformCode' if post else 'code']]==q['name'] for q in proofrows),(name,len(a))
  checks.append({'artifact':name+'.zip','districtCombinedCount':len(a),'postReformCrosswalk':post})
assert counts==pin['sourceCounts'] and all(m[k]==p['unitCodes'] for k,p in pin['ballots'].items());print('EXACT',counts,'RIS',len(checks),'new',sum(map(len,m.values())))
