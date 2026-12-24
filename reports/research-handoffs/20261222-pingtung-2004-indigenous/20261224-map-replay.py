import json,zipfile,pathlib,re,hashlib,gzip,copy
P=pathlib.Path('.');O=P/'supplement'
read=lambda f:json.load(open(P/f));write=lambda f,x:(O/f).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
pins=read('regional-ris-pins.json');snap=[]
for label,url,file,h,n,*_ in pins:
 f=P/'ris'/file;raw=f.read_bytes();assert len(raw)==n and hashlib.sha256(raw).hexdigest()==h
 d={};z=zipfile.ZipFile(f)
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  c,x=m.groups();c=c.decode();assert c not in d;d[c]=x.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
geo={x['id']:x for x in read('geometry.json')}
assert hashlib.sha256((P/'geometry.json').read_bytes()).hexdigest()=='954f56d7cf94bf2d061428ff15a844970571b08ce94b1d424c3f0ff4117de35d'
towns=['10013050','10013240'];roster={};unread={}
for tc in towns:
 rs=[{k:v for k,v in d.items() if k.startswith(tc)} for _,d in snap];assert all(d==rs[0] for d in rs);roster[tc]=rs[0];unread[tc]=[k for k,v in rs[0].items() if '�' in v.decode('cp950','replace')]
assert unread=={'10013050':['10013050012','10013050013'],'10013240':['10013240005']}
rp=json.load(gzip.open('scope-index.json.gz')) # indigenous baseline is not used here; downloaded regional file named same: distinguish by shape
assert '10013' in rp
ip=json.load(gzip.open('scope-index-candidate.json.gz'))
proof={'base':'8040ffa2865db047062ac0774940b13baac68d0f','sourcePins':pins,'geometrySha256':'954f56d7cf94bf2d061428ff15a844970571b08ce94b1d424c3f0ff4117de35d','rawRosters':{tc:{k:{'rawHex':v.hex(),'decoded':v.decode('cp950','replace')} for k,v in rs.items()} for tc,rs in roster.items()},'undecodableCodes':unread,'townSnapshotDigests':{tc:[[label,hashlib.sha256(json.dumps({k:v.hex() for k,v in sorted(d.items()) if k.startswith(tc)},separators=(',',':')).encode()).hexdigest()] for label,d in snap] for tc in towns},'ballots':{},'noElectionDayBoundaryCertified':True}
for b in ['regional','plains','mountain']:
 s=read(b+('-main.json' if b=='regional' else '-candidate.json'));old=copy.deepcopy(s);m=s['historicalReferenceScope']['unitCodes'];new={}
 for u in s['units']:
  tc=u['townCode'];n=u['nameOfficial'];uid=u['id']
  if tc not in towns or uid in m or u['unitType']!='village' or '�' in n:continue
  ids=[k for k,v in roster[tc].items() if k not in unread[tc] and v.decode('cp950','replace')==n];assert len(ids)<=1
  if not ids:continue
  rid=ids[0];g=geo[rid];assert g['townId']==tc and g['townOfficial']==u['townOfficial'] and g['nameOfficial']==n and g['countyOfficial']=='屏東縣'
  assert rid not in m.values() and rid not in new.values();new[uid]=rid
  assert 'historicalHouseholdVillageCode' not in u
  u['historicalHouseholdVillageCode']=rid;u['historicalHouseholdVillageCodeEvidence']='RIS 13版完整乡名册原始代码+名称字节完全相同；仅采用无乱码原名及既有2008→2011核验几何，非当届法定边界。'
  if b=='regional':assert rp['10013'][uid][6] is None;rp['10013'][uid][6]=rid
  else:assert ip[b]['units'][uid][8] is None;ip[b]['units'][uid][8]=rid
 assert len(new)==35
 m.update(new);assert len(set(m.values()))==len(m)
 if b!='regional':ip[b]['maps']=m
 s['verification']['decision']=s['verification'].get('decision','')+' 2026-12-24：仅满州、万丹官方13版原始乡名册字节逐码完全一致的无乱码村名新增历史参考；3个无法解码名及屏东市实际目录变化仍保留。'
 proof['ballots'][b]={'newMaps':new,'oldCount':len(old['historicalReferenceScope']['unitCodes']),'newCount':len(m)}
 for a,z in zip(old['units'],s['units']):
  assert all(a.get(k)==z.get(k) for k in a) and a['votes']==z['votes'] and a['statistics']==z['statistics']
 write(b+'-candidate.json',s)
(O/'regional-scope-index.json.gz').write_bytes(gzip.compress((json.dumps(rp,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
(O/'indigenous-scope-index.json.gz').write_bytes(gzip.compress((json.dumps(ip,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
write('map-raw-roster-proof.json',proof)
print({b:(q['oldCount'],q['newCount']) for b,q in proof['ballots'].items()})
