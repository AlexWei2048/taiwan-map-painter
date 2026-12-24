#!/usr/bin/env python3
"""Recheck candidate against fixed original evidence; no production files altered."""
import pathlib,json,hashlib,tarfile,zipfile,io
ROOT=pathlib.Path(__file__).resolve().parents[3]
HERE=pathlib.Path(__file__).resolve().parent
def read(p):return (ROOT/p).read_bytes()
def h(b):return hashlib.sha256(b).hexdigest()
def j(p):return json.loads(read(p))
def blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
P=json.loads((HERE/'proof.json').read_bytes())
assert P['exactElectionDayBoundary'] is False
arc=read(P['officialRosterArchive']);assert h(arc)==P['officialRosterArchiveSHA256']
t=tarfile.open(fileobj=io.BytesIO(arc));rs=[]
for _,url,n,dig,names,size in P['sourcePins']:
 b=t.extractfile(n).read();assert h(b)==dig and len(b)==size
 z=zipfile.ZipFile(io.BytesIO(b));assert z.namelist()==names
 a=[x.split(',')for x in z.read(names[0]).decode('cp950','replace').splitlines()if x.startswith('10003040')]
 rs.append({x[0]:(x[2]if len(x)>3 else x[1]).strip()for x in a})
assert [len(x)for x in rs]==[35,41,41,41,41,41,41,41]
source=read(P['geometry']['sourcePath']);assert h(source)==P['geometry']['sourceSHA256'];geo={x['id']:x for x in json.loads(source)}
candidate={x['id']:x for x in json.loads((HERE/'candidate-geometry.json').read_bytes())}
assert len(candidate)==29
old=set(rs[0].values()); held=set(P['areaChange']['excludedParents'])
assert set(v['nameOfficial']for v in candidate.values())==old-held
prev=j(P['geometry']['extraPath']);assert not set(candidate)&{x['id']for x in prev}
for code,x in candidate.items():
 assert all(r[code]==x['nameOfficial']for r in rs)
 g=geo[code];assert x['sourceTownId']==g['townId']=='10003040' and x['townId']=='1000304A'
 assert x['town']=='杨梅镇' and x['sourceTownName']==g['town']
 assert all(x[k]==v for k,v in g.items()if k not in ['townId','town'])
cells=positive=links=0
for k,f in P['files'].items():
 b=read(f['path']);d=json.loads(b)
 if 'taoyuan2009YangmeiReference' in d:
  m=d['taoyuan2009YangmeiReference'];assert m=={'schemaVersion':1,'proofSHA256':h((HERE/'proof.json').read_bytes()),'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':f['mapRows']}
  assert (ROOT/'assets/village-history/2011-01-01/10003-2009-yangmei-reference.json').read_bytes()==(HERE/'candidate-geometry.json').read_bytes()
  b=b.rsplit(b',"taoyuan2009YangmeiReference":',1)[0]+b'}\n'
 assert blob(b)==f['baseBlob']
 orig=read(f['sourcePath']);assert h(orig)==f['sourceSHA256']
 rows=[r for rr in json.loads(orig).values()for r in rr if r['dept_code']=='04A'];assert len(rows)==1 and rows[0]['area_name']=='楊梅鎮'
 assert [rows[0][key]for key in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')]==f['townTotals']
 us=[u for u in d['units']if u['townCode']=='1000304A'];assert len(us)==35 and set(u['nameOfficial']for u in us)==old
 assert [sum(u['statistics'][key]for u in us)for key in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]==f['townTotals']
 units={u['id']:u for u in us};assert len(f['mapRows'])==29
 for uid,(code,tc,town,name,rc)in f['mapRows'].items():
  u=units[uid];assert uid not in d['historicalReferenceScope']['unitCodes'] and uid not in d['taoyuan2009RosterReference']['mapRows']
  assert u['nameOfficial']==name==candidate[code]['nameOfficial'] and u['townCode']==tc=='1000304A' and u['townOfficial']==town=='楊梅鎮' and u['originalReportingCode']==rc
  st=u['statistics'];assert st==f['additions'][uid]['statistics'] and u['votes']==f['additions'][uid]['votes'] and sum(v for _,v in u['votes'])==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  cells+=len(u['votes']);positive+=st['valid_votes']>0;links+=1
assert (cells,positive,links)==(551,143,145)
print('8 rosters, 5 official CEC town profiles, 29 candidate reference features, 145 links, 551 existing votes, 580 existing stats, 6 excluded parents; no new formal data or legal boundary.')
