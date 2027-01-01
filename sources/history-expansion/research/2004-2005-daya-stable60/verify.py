import json,hashlib,zipfile,tarfile,io,re,collections,os,sys,tempfile
from pathlib import Path
root=Path(sys.argv[1]).resolve();temp=tempfile.TemporaryDirectory();os.chdir(temp.name)
pin=json.loads((root/'reports/research-handoffs/20270101-2004-2005-daya-stable60/proof.json').read_bytes());raw=(root/pin['originals']['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['originals']['sha256']
with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as z:
 for x in pin['raw']:
  raw=z.extractfile(x['file']).read();assert hashlib.sha256(raw).hexdigest()==x['sha256'] and len(raw)==x['bytes'];Path(x['file']).write_bytes(raw)
for b,p in pin['ballots'].items():
 raw=(root/p['sourceFile']).read_bytes();u=json.loads(raw);u.pop('daya2004to2005Stable12Reference');raw=(json.dumps(u,ensure_ascii=False,separators=(',',':'))+'\n').encode();assert hashlib.sha256(raw).hexdigest()==p['oldShardSHA256'];Path(b+'.json').write_bytes(raw)
for name,k in [('geo.json',pin['geometry']),('ref2008.json',pin['ref2008']),('pres2008.json',pin['pres2008'])]:
 raw=(root/k['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==k['sha256'];Path(name).write_bytes(raw)
raw=(root/pin['laterArchive']).read_bytes();assert hashlib.sha256(raw).hexdigest()==pin['laterSHA256'];Path('later.tar.gz').write_bytes(raw);Path('rawmanifest.json').write_text(json.dumps(pin['raw']))
r=lambda p:json.loads(Path(p).read_bytes())
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
rows=lambda p:[x for a in r(p).values() for x in a]
key=lambda x:':'.join(x[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
stats={'registered_voters':'votable_population','ballots_cast':'vote_ticket','valid_votes':'valid_ticket','invalid_votes':'invalid_ticket'}
towns={'大雅鄉'}
files={'mayor':'mayor','council':'council','township':'township','assembly':'assembly','ref2004':'ref2004','ref2008':'ref2008'}
shards={b:r(f+'.json') for b,f in files.items()};counts={};full={}
for b,s in shards.items():
 a=[u for u in s['units'] if u['townOfficial'] in towns];assert len(a)==(15 if b=='ref2008' else 13),(b,len(a))
 ids={u['id'] for u in a};vl=[x for x in rows(b+'-tickets-L.json') if key(x) in ids];pl=[x for x in rows(b+'-profiles-L.json') if key(x) in ids]
 assert len(pl)==len(a) and len(vl)==sum(len(u['votes']) for u in a),(b,len(pl),len(vl),sum(len(u['votes']) for u in a))
 c={x['id']:x['number'] for x in s['candidates']};vv={t:collections.Counter() for t in towns};ss={t:collections.Counter() for t in towns}
 for u in a:
  t=u['townOfficial'];v={str(x['cand_no']):x['ticket_num'] for x in vl if key(x)==u['id']};z=[x for x in pl if key(x)==u['id']]
  assert len(z)==1 and z[0]['area_name']==u['nameOfficial'] and {x['area_name'] for x in vl if key(x)==u['id']}=={u['nameOfficial']},(b,u['id'],z[0]['area_name'],u['nameOfficial'])
  assert v=={str(c[x]):n for x,n in u['votes']},(b,u['id'],v)
  vv[t].update(v)
  for k,f in stats.items():assert u['statistics'][k]==z[0][f],(b,u['id'],k);ss[t][k]+=z[0][f]
 for t in towns:
  dp=[x for x in rows(b+'-profiles-D.json') if x['area_name']==t]
  assert len(dp)==1 and dict(ss[t])=={k:dp[0][f] for k,f in stats.items()},(b,t,dp,ss[t])
  if b in ['council','mayor','township','assembly']:
   dv=[x for x in rows(b+'-tickets-D.json') if x['area_name']==t];d={str(x['cand_no']):x['ticket_num'] for x in dv};assert dict(vv[t])==d,(b,t,vv[t],d)
 counts[b]={'units':len(a),'voteCells':len(vl),'statCells':len(pl)*4,'parentVotes':{k:dict(v) for k,v in vv.items()},'parentStatistics':{k:dict(v) for k,v in ss.items()}}
 full[b]={(u['townOfficial'],u['nameOfficial']):u for u in a};assert len(full[b])==len(a)
g=r('geo.json');assert len(g)==408
bygeo={(f['townOfficial'],f['nameOfficial']):f for f in g if f['townOfficial'] in towns};assert len(bygeo)==15
m={b:{} for b in ['mayor','council','township','assembly','ref2004']};proofrows=[]
pmap=r('pres2008.json');pres={(u['townOfficial'],u['nameOfficial']):u for u in pmap['units'] if u['townOfficial'] in towns};assert len(pres)==15
hold={'上楓村'}
for k,u in full['council'].items():
 if k[1] in hold:continue
 a=full['assembly'][k];y=full['mayor'][k];t=full['township'][k];v4=full['ref2004'][k];v8=full['ref2008'][k];f=bygeo[k];pv=pres[k]
 assert all(z['sourceCode'] is None for z in [u,a,y,t,v4])
 assert all(z['townCode']==f['townId'] for z in [u,a,y,t,v4,v8,pv])
 assert f['townOfficial']==k[0]
 assert pmap['historicalReferenceScope']['unitCodes'][pv['id']]==f['id'] and shards['ref2008']['historicalReferenceScope']['unitCodes'][v8['id']]==f['id']
 for b,x in [('assembly',a),('mayor',y),('township',t),('council',u),('ref2004',v4)]:
  assert not any(x['id'] in obj.get('unitCodes',{}) for obj in shards[b].values() if isinstance(obj,dict));m[b][x['id']]=f['id']
 proofrows.append({'town':k[0],'name':k[1],'code':f['id'],'mayorId':y['id'],'councilId':u['id'],'assemblyId':a['id'],'townshipId':t['id'],'ref2004Id':v4['id'],'leg2008Id':v8['id'],'pres2008Id':pv['id']})
assert len(proofrows)==12 and all(len(x)==12 for x in m.values())
def loadris(raw):
 z=zipfile.ZipFile(io.BytesIO(raw));res={}
 for n in z.namelist():
  s=z.read(n).decode('cp950','replace')
  for l in s.splitlines():
   a=re.match(r'^((?:10006100|66000180)\d{3})(.*)',l)
   if a:
    code,rest=a.groups();new=code.startswith('66000180');code='10006100'+code[-3:] if new else code;parts=[x.strip() for x in re.split(r'[,\t ]+',rest) if x.strip()];name=parts[-1].strip();name=name[:-1]+'村' if new and name.endswith('里') else name;assert code not in res;res[code]=name
 return res
checks=[]
for x in [x for x in r('rawmanifest.json') if x['file'].startswith('ris')]:
 f=x['file'];assert h(f)==x['sha256'];a=loadris(Path(f).read_bytes());assert len(a) in [13,15] and all(a[q['code']]==q['name'] for q in proofrows),(f,len(a))
 checks.append({'file':f,'sha256':h(f),'url':x['url'],'count':len(a)})
with tarfile.open('later.tar.gz') as zz:
 assert h('later.tar.gz')=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
 for name in ['98-06','98-12','99-03','99-06','99-07','99-10','99-11','101-12']:
  a=loadris(zz.extractfile(name+'.zip').read());assert len(a)==15 and all(a[q['code']]==q['name'] for q in proofrows),(name,len(a))
  checks.append({'artifact':name+'.zip','count':len(a)})
import subprocess
text=subprocess.check_output(['pdftotext','-layout','crosswalk.pdf','-'],text=True)
crosswalk={}
for line in text.splitlines():
 m0=re.search(r'66000180\s+(\d{3})\s+臺中市大雅區\s+(\S+)\s+10006100\s+(\d{3})\s+臺中縣大雅鄉\s+(\S+)',line)
 if m0:
  code,new,code2,old=m0.groups();assert code==code2 and new[:-1]+'村'==old;crosswalk['10006100'+code]=old
assert len(crosswalk)==15 and all(crosswalk[q['code']]==q['name'] for q in proofrows)
result={'sourceCounts':counts,'maps':m,'rows':proofrows,'risChecks':checks};Path('audit.json').write_text(json.dumps(result,ensure_ascii=False));print('EXACT',[(k,v['units'],v['voteCells'],v['statCells']) for k,v in counts.items()],'RIS',len(checks),'new',sum(map(len,m.values())))

assert result['sourceCounts']==pin['sourceCounts'] and result['rows']==pin['rows'] and result['maps']=={k:v['unitCodes'] for k,v in pin['ballots'].items()} and result['risChecks']==pin['risChecks']
