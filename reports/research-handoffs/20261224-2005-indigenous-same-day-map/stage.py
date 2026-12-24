import hashlib,json,pathlib,re,zipfile,collections,subprocess
from pathlib import Path
R=Path('.');P=R/'reports/research-handoffs/20261224-2005-indigenous-same-day-map';D=json.load(open('ind-screen.json'))
rawProofPath='reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json'
rawProof=json.load(open(rawProofPath));snap=[]
h=lambda b:hashlib.sha256(b).hexdigest()
filehash=lambda p:h(Path(p).read_bytes())
for label,url,f,sha,*_ in rawProof['sourcePins']:
 b=(R/'ris'/f).read_bytes();assert h(b)==sha
 z=zipfile.ZipFile(R/'ris'/f);d={}
 for l in z.read(z.namelist()[0]).splitlines():
  m=re.match(rb'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  c,n=m.groups();c=c.decode();assert c not in d;d[c]=n.replace(b'\xa1\x40',b'').strip()
 snap.append((label,d))
used={}
for p,f in D.items():
 s=json.load(open(p));assert filehash(p)==f['sourceSha256']
 f['path']=p;f['countyCode']=s['countyCode'];f['ballot']=s['ballot'];f['mapRows']={}
 for id,r in f['additions'].items():
  tc=r['townCode'];n=r['nameOfficial'];code=r['mapId'];names=[d[code].decode('cp950') for _,d in snap];assert all(v==n for v in names)
  if tc not in used:
   dd=[{k:v.hex() for k,v in sorted(d.items()) if k.startswith(tc)} for _,d in snap]
   assert all(x==dd[0]for x in dd)
   used[tc]={'officialRosterCount':len(dd[0]),'rawRowsHex':dd[0],'snapshotHashes':[[l,h(json.dumps(x,separators=(',',':')).encode())] for (l,_),x in zip(snap,dd)]}
  assert used[tc]['rawRowsHex'][code]==snap[0][1][code].hex()
  assert f['towns'][tc]['rosterCount']==used[tc]['officialRosterCount']
  u=next(u for u in s['units'] if u['id']==id);assert u['originalCECRISTownCode']==tc
  f['mapRows'][id]=[code,tc,u['townOfficial'],n]
proof={'schemaVersion':1,'base':'859c82352375b75e229813397fa6622060b4e0a8','date':'2011-01-01','exactElectionDayBoundary':False,'sourceRosterProof':rawProofPath,'sourceRosterProofSHA256':filehash(rawProofPath),'sourceRosterArchive':'sources/history-expansion/research/2004-regional-originals/historical-ris-rosters.tar.gz','sourceRosterArchiveSHA256':filehash('sources/history-expansion/research/2004-regional-originals/historical-ris-rosters.tar.gz'),'sourcePins':rawProof['sourcePins'],'usedTownRosters':used,'files':{f['ballot']+'|'+f['countyCode']:f for f in D.values()},'summary':{'plains':53,'mountain':58,'strictReferences':111,'newDisplay':30,'displayUpgrade':81,'existingVoteCells':318,'existingStatisticsFields':444}}
b=(json.dumps(proof,ensure_ascii=False,indent=2)+'\n').encode();(P/'proof.json').write_bytes(b);hs=h(b);print('proof',hs)
for f in D.values():
 path=Path(f['path']);old=path.read_bytes();s=json.loads(old);assert (json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n').encode()==old
 s['council2005IndRosterReference']={'schemaVersion':1,'proofSHA256':hs,'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':f['mapRows']}
 path.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
 assert h((json.dumps({k:v for k,v in s.items() if k!='council2005IndRosterReference'},ensure_ascii=False,separators=(',',':'))+'\n').encode())==f['sourceSha256']
(P/'screen.py').write_bytes(Path('screen-ind.py').read_bytes());(P/'stage.py').write_bytes(Path('stage-ind.py').read_bytes())
