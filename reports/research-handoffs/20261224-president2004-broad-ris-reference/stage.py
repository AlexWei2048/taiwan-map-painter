import pathlib as P,hashlib,json,zipfile,re,copy,collections
sha=lambda p:hashlib.sha256(P.Path(p).read_bytes()).hexdigest()
pins=json.load(open('pins.json'));snap=[]
for label,url,f,h,*_ in pins:
 b=P.Path('ris/'+f).read_bytes();assert hashlib.sha256(b).hexdigest()==h;z=zipfile.ZipFile('ris/'+f);d={}
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  c,n=m.groups();d[c.decode()]=n.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
s=json.load(open('cross-decision.json'));o=P.Path('stage');o.mkdir(exist_ok=True)
core=P.Path('history-village-core.js').read_text();m=re.search(r'const president2004InitialPins=Object.freeze\((\{[^\n]+\})\);',core);pc=json.loads(m[1])
proof={'base':'e388b63943631580dac26a87ed0eac937f8adc31','priorReleasePending':1343,'sourcePins':pins,'exactElectionDayBoundary':False,'tallyBasis':'initial_opening_2004_03_20','sourceElection':'2004-03-20','towns':{},'counties':{}}
for p,rs in s.items():
 d=json.load(open(p));before=copy.deepcopy(d);co=d['countyCode'];pin=pc[co];gpath=pin['file'];assert gpath and sha(gpath)==pin['hash'];g={a['id']:a for a in json.load(open(gpath))};r=d['historicalReferenceScope']['unitCodes'];n=len(r);assert n==pin['n'];new={}
 decp='assets/village-elections/2004-legislative-regional/'+co+'.json';dec=json.load(open(decp));du={u['id']:u for u in dec['units']}
 for u in d['units']:
  a=rs.get(u['id'])
  if a is None:continue
  k=a['mapId'];v=du[a['decId']];t=u['townCode'];assert u['id'] not in r and k not in r.values() and u['sourceCode'] is None and u['unitType']=='village';assert v['unitType']=='village' and v['nameOfficial']==u['nameOfficial']==g[k]['nameOfficial'] and v['townCode']==t==g[k]['townId'] and v['townOfficial'].replace('臺','台')==u['townOfficial'].replace('臺','台')==g[k]['townOfficial'].replace('臺','台');assert dec['historicalReferenceScope']['unitCodes'][v['id']]==k and v['historicalHouseholdVillageCode']==k
  rr=[{k:v for k,v in dr.items() if k.startswith(t)} for _,dr in snap];assert all(x==rr[0] for x in rr)
  names={x['nameOfficial'] for x in d['units'] if x['townCode']==t};assert len(names)==len(rr[0]) and all(v.decode('cp950','replace') in names for v in rr[0].values() if '�' not in v.decode('cp950','replace'))
  assert rr[0][k].decode('cp950')==u['nameOfficial']
  if t not in proof['towns']:
   proof['towns'][t]={'rows':{k:{'rawHex':v.hex(),'name':v.decode('cp950','replace')} for k,v in rr[0].items()},'undecodable':[k for k,v in rr[0].items() if '�' in v.decode('cp950','replace')],'snapshotHashes':[[label,hashlib.sha256(json.dumps({k:v.hex() for k,v in sorted(dr.items()) if k.startswith(t)},separators=(',',':')).encode()).hexdigest()] for label,dr in snap]}
  u['historicalHouseholdVillageCode']=k;u['sameYearLegislativeUnitId']=v['id'];u['historicalHouseholdVillageCodeEvidence']='13版2004–2008年官方RIS完整乡镇名册原代码及名称字节一致、2004年3月原票及12月原区域票表同乡唯一原名、已核2011历史参考图形精确匹配；不确认为投票日法律边界，不反推司法重计。'
  r[u['id']]=k;new[u['id']]={'mapId':k,'legislativeUnitId':v['id'],'townCode':t,'name':u['nameOfficial'],'townOfficial':u['townOfficial'],'oldReportingCode':u['originalReportingCode']}
 assert len(new)==len(rs) and len(r)==len(set(r.values()))==n+len(new)
 for u,v in zip(d['units'],before['units']):
  if u['id'] in new:
   b=dict(u);[b.pop(k) for k in ('historicalHouseholdVillageCode','sameYearLegislativeUnitId','historicalHouseholdVillageCodeEvidence')];assert b==v
  else:assert u==v
 pin['n']=len(r);pout=o/p;pout.parent.mkdir(parents=True,exist_ok=True);pout.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
 proof['counties'][co]={'file':p,'sourceSHA256':sha(p),'decFile':decp,'decSHA256':sha(decp),'geometrySHA256':sha(gpath),'mapsBefore':n,'mapsAfter':len(r),'added':new}
(o/'history-village-core.js').write_text(core[:m.start(1)]+json.dumps(pc,ensure_ascii=False,separators=(',',':'))+core[m.end(1):])
p=o/'reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(proof['towns']),len(proof['counties']),sum(len(x['added']) for x in proof['counties'].values()),p)
