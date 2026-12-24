import pathlib,json,hashlib,gzip,zipfile,re,copy
R=pathlib.Path('/tmp/round0700/pingtung-both');O=pathlib.Path('/tmp/round0700/broad-map');O.mkdir(exist_ok=True)
pins=json.load(open('regional-ris-pins.json'));snap=[]
for label,url,f,sha,*_ in pins:
 z=zipfile.ZipFile('ris/'+f);assert hashlib.sha256(pathlib.Path('ris/'+f).read_bytes()).hexdigest()==sha;d={}
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  c,n=m.groups();d[c.decode()]=n.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
prooffile='reports/research-handoffs/20261222-2004-legislative-regional/scope-index.json.gz';index=json.load(gzip.open(R/prooffile));scan=json.load(open('regional-next-raw-roster-map-scan.json'));hold=json.load(open('regional-map-preflight.json'))
proof={'sourcePins':pins,'noElectionDayBoundaryCertified':True,'towns':{},'counties':{}}
core=(R/'history-village-core.js').read_text();core0=core;core=next(l for l in core.splitlines() if l.startswith('const regional2004Reference='));originalLine=core
for c,m in scan.items():
 p='assets/village-elections/2004-legislative-regional/'+c+'.json';s=json.load(open(R/p));old=copy.deepcopy(s);geo=R/('assets/village-history/2011-01-01/'+c+'-2008-reference.json');g={x['id']:x for x in json.load(open(geo))};got=s['historicalReferenceScope']['unitCodes'];prev=len(got)
 for u in s['units']:
  if u['id'] not in m:continue
  uid=u['id'];rid=m[uid];tc=u['townCode'];n=u['nameOfficial'];assert tc==rid[:8] and uid not in got and rid not in got.values() and u['unitType']=='village'
  rs=[{k:v for k,v in d.items() if k.startswith(tc)} for _,d in snap];assert all(d==rs[0] for d in rs);assert rs[0][rid].decode('cp950')==n and all(v.decode('cp950','replace')!=n for k,v in rs[0].items() if k!=rid)
  assert hold['held'][uid]=='historical household registry code roster changed or invalid glyph'
  q=g[rid];assert [q['countyOfficial'],q['townOfficial'],q['nameOfficial'],q['townId']]==[u['countyOfficial'],u['townOfficial'],n,tc]
  assert uid in index[c] and index[c][uid][6] is None
  index[c][uid][6]=rid;got[uid]=rid
  assert 'historicalHouseholdVillageCode' not in u;u['historicalHouseholdVillageCode']=rid;u['historicalHouseholdVillageCodeEvidence']='RIS 13版完整乡名册原始代码＋名称字节完全一致；仅无乱码原名及既有2008→2011已核几何作历史参考，非当届法定边界。'
  if tc not in proof['towns']:
   proof['towns'][tc]={'rows':{k:{'rawHex':v.hex(),'name':v.decode('cp950','replace')} for k,v in rs[0].items()},'undecodable':[k for k,v in rs[0].items() if '�' in v.decode('cp950','replace')],'snapshotHashes':[[label,hashlib.sha256(json.dumps({k:v.hex() for k,v in sorted(d.items()) if k.startswith(tc)},separators=(',',':')).encode()).hexdigest()] for label,d in snap]}
 assert len(got)==prev+len(m) and len(set(got.values()))==len(got)
 for u,v in zip(old['units'],s['units']):assert all(v[k]==x for k,x in u.items())
 s['verification']['decision']=s['verification'].get('decision','')+' 2026-12-24：重新比较全部13版原始代码及名称字节，限定完整整乡名册字节一致、无乱码唯一原名及既有已核历史参考；所有造字不辨、真实目录变化及其他范围继续保留。'
 tag='"'+c+'":{"county":"'+s['county']+'","rows":'+str(len(s['units']))+',"n":'+str(prev)+',"file":"'+str(geo.relative_to(R))+'"'
 assert core.count(tag)==1,(c,tag)
 core=core.replace(tag,tag.replace(',"n":'+str(prev)+',',',"n":'+str(len(got))+','))
 path=O/p;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
 proof['counties'][c]={'baselineMapCount':prev,'newMapCount':len(got),'added':m,'geometrySha256':hashlib.sha256(geo.read_bytes()).hexdigest(),'baselineGitSha':hashlib.sha1(('blob '+str((R/p).stat().st_size)+'\0').encode()+(R/p).read_bytes()).hexdigest()}
(O/'history-village-core.js').write_text(core0.replace(originalLine,core))
p=O/prooffile;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(gzip.compress((json.dumps(index,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
p=O/'reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json';p.write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print('towns',len(proof['towns']),'counties',len(proof['counties']),'maps',sum(len(q['added']) for q in proof['counties'].values()))
