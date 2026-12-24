import json,gzip,hashlib,pathlib,re,collections
P=pathlib.Path('.');out=P/'candidate';out.mkdir(exist_ok=True)
load=lambda p:json.load(open(p))
def save(f,v):p=out/f;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
sha=lambda p:hashlib.sha256(P.joinpath(p).read_bytes()).hexdigest()
s=load('march-scope-screen.json');orig=load('proof.json');idx=json.load(gzip.open('scope-index.json.gz'));p=json.load(gzip.open('pres-proof.json.gz'));core=P.joinpath('latest-core.js').read_text();pat=r'const president2004InitialPins=Object.freeze\((\{[^\n]+\})\);';match=re.search(pat,core);pins=json.loads(match.group(1));proof={'reviewedMain':'1f8b2ad2f3d31a909295d488f935c93d604bb276','sourceElection':'2004-03-20','tallyBasis':'initial_opening_2004_03_20','sourceRosterProofSHA256':sha('proof.json'),'sourceLegislativeIndexSHA256':sha('scope-index.json.gz'),'historicalReferenceDate':'2011-01-01','exactElectionDayBoundary':False,'counties':{},'held':{}}
n=0
for c,x in s.items():
 if not x['new']:continue
 d=load(c+'-pres.json');before=json.loads(json.dumps(d));by={u['id']:u for u in d['units']};g={f['id']:f for f in load(c+'-geometry.json')};maps=d['historicalReferenceScope']['unitCodes'];q=p['counties'][c]['rows'];mp=p['mapProof']['county'][c];add={};held=[]
 for uid,v in x['new'].items():
  u=by[uid];key=':'.join(uid.split(':')[-2:]);r=q[key];code=v['mapCode'];leg=v['legislativeUnitId'];t=u['townCode'];f=g[code]
  if any('Evidence' in k or 'Adjudication' in k or 'Supplement' in k for k in u):held.append(uid);continue
  assert uid not in maps and key not in mp['refs'] and u['sourceCode'] is None and u['unitType']=='village'
  assert r['name']==u['nameOfficial']==v['name']==idx[c][leg][0]==f['nameOfficial']
  assert r['risTownCode']==u['townCode']==idx[c][leg][1]==f['townId']
  assert r['votes']==[n for _,n in u['votes']] and r['stats']==[u['statistics'][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
  assert orig['counties'][c]['added'][leg]==code and orig['towns'][t]['rows'][code]['name']==u['nameOfficial'] and code not in orig['towns'][t]['undecodable']
  assert len(orig['towns'][t]['snapshotHashes'])==13
  # no new vote or legal boundary, same year identity after independent full-town raw-code/name bracket
  u['historicalHouseholdVillageCode']=code;u['sameYearLegislativeUnitId']=leg;u['historicalHouseholdVillageCodeEvidence']='2004年3月原票村名与12月原区域票表及2004–2008官方RIS完整乡镇代码/原名字节跨版一致；只接2011历史参考，不认定投票日法定界，不反推司法重计。'
  ref={'mapId':code,'legislativeUnitId':leg,'townCode':t,'name':u['nameOfficial'],'townOfficial':u['townOfficial'],'oldReportingCode':r['archiveCode'][2]}
  maps[uid]=code;mp['refs'][key]=ref;add[uid]=ref
  assert f['townOfficial'].replace('臺','台')==u['townOfficial'].replace('臺','台')
 n+=len(add);mp['count']=len(mp['refs']);pins[c]['n']=len(maps)
 assert len(set(maps.values()))==len(maps)
 for u,v in zip(d['units'],before['units']):
  if u['id'] in add:
   for k in ['historicalHouseholdVillageCode','sameYearLegislativeUnitId','historicalHouseholdVillageCodeEvidence']:u1=dict(u);break
   for k in ['historicalHouseholdVillageCode','sameYearLegislativeUnitId','historicalHouseholdVillageCodeEvidence']:u1.pop(k,None)
   assert u1==v,(u['id'],set(u1)^set(v))
  else:assert u==v
 proof['counties'][c]={'mapsBefore':len(before['historicalReferenceScope']['unitCodes']),'mapsAfter':len(maps),'geometryHash':pins[c]['hash'],'added':add};proof['held'][c]={'specialPriorEvidenceRows':held,'towns':x['heldTowns']}
 save('assets/village-elections/2004-president-regional/'+c+'.json',d)
 print(c,len(add),'held prior',len(held),'maps',len(maps))
assert n==462,n
f=out/'reports/research-handoffs/20261224-president2004-bracketed-map-supplement/proof.json';save(str(f.relative_to(out)),proof)
p['mapProof']['rosterSupplement']={'proofFile':str(f.relative_to(out)),'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'count':n}
f2=out/'reports/research-handoffs/20261223-president2004-initial-village-and-judicial-preflight/proof-expanded.json.gz';f2.parent.mkdir(parents=True,exist_ok=True);f2.write_bytes(gzip.compress((json.dumps(p,ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0))
core=core[:match.start(1)]+json.dumps(pins,ensure_ascii=False,separators=(',',':'))+core[match.end(1):]
(out/'history-village-core.js').write_text(core)
print('total',n)
