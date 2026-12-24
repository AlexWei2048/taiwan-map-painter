#!/usr/bin/env python3
import argparse,hashlib,io,json,pathlib,tarfile,zipfile
HERE=pathlib.Path(__file__).resolve().parent
parser=argparse.ArgumentParser();parser.add_argument('repo',type=pathlib.Path);root=parser.parse_args().repo
p=json.loads((HERE/'proof.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
arch=root/p['officialRosterArchive'];assert sha(arch.read_bytes())==p['officialRosterArchiveSHA256']
roster=json.loads((HERE/p['roster']).read_text())
with tarfile.open(arch) as t:
 for fn,r in roster.items():
  b=t.extractfile(fn).read(); assert sha(b)==r['sha256']
  z=zipfile.ZipFile(io.BytesIO(b));rows={}
  for line in z.read(z.namelist()[0]).splitlines():
   if not line.startswith((b'10016010',b'10016020')):continue
   parts=line.split(b',');name=parts[2] if len(parts)>3 else parts[1];code=parts[0].decode()
   try:v=name.decode('cp950').strip()
   except UnicodeDecodeError:v={'rawHex':name.hex(),'decode':'unresolved cp950 glyph'}
   rows[code]=v
  assert rows==r['rows'],fn
assert len(roster)==8 and all(len(r['rows']) in (55,56) for r in roster.values())
assert roster['98-06.zip']['rows']['10016010001']=='新復里' and '10016010001' not in roster['99-03.zip']['rows']
for e in p['priorEvidence']: assert blob((root/e['path']).read_bytes())==e['blob']
old=json.loads((root/p['geometry']['oldPath']).read_text())
src=(root/p['geometry']['sourcePath']).read_bytes();g=json.loads(src);assert sha(src)==p['geometry']['sourceSHA256']
geom=json.loads((HERE/'candidate-geometry.json').read_text());idx={r['id']:r for r in g}
assert len(old)==62 and len(g)==94 and all(idx[r['id']]['d']==r['d'] and idx[r['id']]['box']==r['box'] for r in old)
oldIDs={r['id'] for r in old};assert len(geom)==32 and len({r['id'] for r in geom})==32 and all(r==idx[r['id']] and r['id'] not in oldIDs for r in geom)
prior=json.loads((root/p['priorEvidence'][0]['path']).read_text());shili=json.loads((root/p['priorEvidence'][1]['path']).read_text())
prev=[v for d in prior['datasets'].values() for v in d['links'].values()]
assert any(v==['10016020022','果葉村','10016020','菓葉村','湖西鄉'] for v in prev)
assert any(x['mapId']=='10016010031' and x['originalUnit']['nameOfficial']=='嵵裡里' for x in shili['datasets'].values())
for x in geom:
 if x['id']=='10016010031':assert all(r['rows'][x['id']]=='■裡里' for r in roster.values())
 elif x['id']=='10016020022':assert all(r['rows'][x['id']]['rawHex']=='99d9b8ada7f8a140' for r in roster.values())
 else:assert all(r['rows'][x['id']]==x['nameOfficial'] for r in roster.values())
assert not ({x['id'] for x in geom}&{h['code'] for h in p['held']})
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];keys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
total=votes=0
for k,f in p['files'].items():
 b=(HERE/f['sourceFile']).read_bytes();assert sha(b)==f['sourceSHA256']
 source=json.loads(b);rows=[r for rs in source.values() for r in rs if r['dept_code'] in ('010','020')]
 assert len(rows)==2 and [[next(r for r in rows if r['dept_code']==tc)[key] for key in keys] for tc in ('010','020')]==f['townTotals']
 b=(root/f['path']).read_bytes();assert blob(b)==f['baseBlob'];d=json.loads(b)
 units={u['id']:u for u in d['units']};assert len(units)==96
 for i,tc in enumerate(('10016010','10016020')):
  town=[u for u in units.values() if u['townCode']==tc];assert len(town)==(33 if i==0 else 22)
  assert [sum(u['statistics'][field] for u in town) for field in fields]==f['townTotals'][i]
 assert len(f['mapRows'])==32
 for uid,gid,tc,name,geoName,valid in f['mapRows']:
  u=units[uid];g=idx[gid];assert u['townCode']==g['townId']==tc and u['nameOfficial']==name and g['nameOfficial']==geoName and gid not in oldIDs and uid not in d['historicalReferenceScope']['unitCodes'] and u['unitType']=='village' and valid>0 and u['statistics']['valid_votes']==valid==sum(v[1] for v in u['votes'])
  assert name==geoName or (gid,name,geoName)==('10016020022','果葉村','菓葉村');total+=1;votes+=len(u['votes'])
assert (total,votes)==(96,627)
print('Three actual 2009 CEC profiles, eight archived household rosters, earlier pinned alias evidence and 62 old plus 32 additional geometries verified; 96 candidate links, 627 old vote cells, 384 existing stats.')
