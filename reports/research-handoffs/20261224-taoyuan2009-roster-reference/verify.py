#!/usr/bin/env python3
"""Replay fixed original roster bytes, map geometries and ballot rows without downloading or assigning vote totals."""
import hashlib, pathlib, zipfile, tarfile, io, json
ROOT=pathlib.Path(__file__).resolve().parents[3]
def read(p):return (ROOT/p).read_bytes()
def sha(b):return hashlib.sha256(b).hexdigest()
def document(p):return json.loads(read(p))
proof=document('reports/research-handoffs/20261224-taoyuan2009-roster-reference/proof.json')
assert proof['date']=='2011-01-01' and not proof['exactElectionDayBoundary']
archive=read(proof['officialRosterArchive']);assert sha(archive)==proof['officialRosterArchiveSHA256']
tf=tarfile.open(fileobj=io.BytesIO(archive),mode='r:gz')
def archived(name):return tf.extractfile(name).read()
def roster(b,tc):
 z=zipfile.ZipFile(io.BytesIO(b));out={}
 for l in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  a=l.split(',')
  if a[0].startswith(tc):out[a[0]]=a[2].strip() if len(a)>3 else a[1].strip()
 return out
for k,u,n,h,m,l in proof['sourcePins']:
 b=archived(n);assert sha(b)==h and len(b)==l and zipfile.ZipFile(io.BytesIO(b)).namelist()==m
for item in proof['officialAddDocs']:assert sha(archived(item['name']))==item['sha256']
for item in proof['changeEvidence']:
 if 'excerpt' in item:assert sha(read(item['excerpt']))==item['excerptSHA256']
 for e in item.get('excerpts',[]):assert sha(read(e['path']))==e['sha256']
physical={}
for tc,t in proof['towns'].items():
 r=[roster(archived(x[2]),tc) for x in proof['sourcePins']]
 assert r[0]==t['oldRoster'] and len(r[0])==(81 if tc=='10003020' else 46)
 assert list(map(len,r))==[t['registryCounts'][x[2]] for x in proof['sourcePins']]
 assert set(t['accepted'].values())==set(r[0].values())-set(t['excludedParents'])
 for code,name in t['accepted'].items():
  assert all(a[code]==name for a in r);physical[code]=name
assert len(physical)==121
g=proof['geometry']
for path,dig in [(g['oldPath'],g['oldSHA256']),(g['sourcePath'],g['sourceSHA256']),(g['extraPath'],g['extraSHA256'])]:assert sha(read(path))==dig
old=document(g['oldPath']);source={a['id']:a for a in document(g['sourcePath'])};extra={a['id']:a for a in document(g['extraPath'])}
assert len(old)==149 and len(source)==321 and len(extra)==121 and set(physical)==set(extra)
assert all(o['d']==source[o['id']]['d'] and o['box']==source[o['id']]['box'] for o in old)
assert all(all(extra[c][k]==v for k,v in source[c].items()) and extra[c]['nameOfficial']==n for c,n in physical.items())
assert not (set(extra)&{o['id']for o in old})
cells=positive=stats=0
for group,f in proof['files'].items():
 b=read(f['path']);d=json.loads(b)
 raw=b.rsplit(b',"taoyuan2009RosterReference":',1)[0]+b'}\n';assert sha(raw)==f['sourceSHA256']
 marker=d['taoyuan2009RosterReference'];assert marker['mapRows']==f['mapRows'] and marker['proofSHA256']==sha(read('reports/research-handoffs/20261224-taoyuan2009-roster-reference/proof.json'))
 base=d['historicalReferenceScope']['unitCodes'];assert len(base)==149 and len(marker['mapRows'])==121
 u={x['id']:x for x in d['units']}
 for tc,t in proof['towns'].items():assert sorted(x['nameOfficial']for x in u.values()if x['townCode']==tc)==sorted(t['oldRoster'].values())
 for uid,(c,tc,tn,n,rc) in marker['mapRows'].items():
  x=u[uid];s=x['statistics'];v=[r[1]for r in x['votes']]
  assert uid not in base and c not in base.values() and c[:8]==tc and x['townCode']==tc and x['townOfficial']==tn and x['nameOfficial']==n and x['originalReportingCode']==rc
  assert extra[c]['originalReportingKey'].split(':')[-1]==rc and sum(v)==s['valid_votes'] and s['valid_votes']+s['invalid_votes']==s['ballots_cast']<=s['registered_voters']
  cells+=len(v);positive+=sum(v)>0;stats+=4
assert (cells,positive,stats)==(3146,584,2420)
print('8/8 pinned original rosters, 121 physical codes, 605 joins, 584 positive-vote references, 3146 existing vote cells, 2420 existing statistics; six split parents excluded.')
