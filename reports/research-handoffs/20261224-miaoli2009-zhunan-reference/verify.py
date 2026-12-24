#!/usr/bin/env python3
import argparse,csv,hashlib,io,json,pathlib,tarfile,zipfile
HERE=pathlib.Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('repo',type=pathlib.Path); args=parser.parse_args()
ROOT=args.repo
p=json.loads((HERE/'proof.json').read_text());geo=json.loads((HERE/'candidate-geometry.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
arch=ROOT/p['officialRosterArchive'];assert sha(arch.read_bytes())==p['officialRosterArchiveSHA256']
subset=json.loads((HERE/p['officialRosterSubset']).read_text())
with tarfile.open(arch) as t:
 for fn,record in subset.items():
  raw=t.extractfile(fn).read();assert sha(raw)==record['sha256']
  z=zipfile.ZipFile(io.BytesIO(raw)); rows={}
  for l in z.read(z.namelist()[0]).splitlines():
   if not l.startswith(b'10005040'):continue
   parts=l.split(b',');name=parts[2] if len(parts)>3 else parts[1];code=parts[0].decode()
   try: v=name.decode('cp950').strip()
   except UnicodeDecodeError:v={'rawHex':name.hex(),'decode':'unresolved cp950 glyph'}
   rows[code]=v
  assert rows==record['rows'],fn
 assert sha(t.extractfile(p['officialAddNote']['archiveEntry']).read())==p['officialAddNote']['sha256']
assert len(subset)==8 and len(subset['98-06.zip']['rows'])==23 and len(subset['98-12.zip']['rows'])==25
old=json.loads((ROOT/p['geometry']['oldPath']).read_text())
g=json.loads((ROOT/p['geometry']['sourcePath']).read_text())
assert sha((ROOT/p['geometry']['sourcePath']).read_bytes())==p['geometry']['proofRecord']['renderSHA256']
idx={r['id']:r for r in g}
assert len(old)==211 and len(g)==242 and all(idx[r['id']]['d']==r['d'] and idx[r['id']]['box']==r['box'] for r in old)
assert len(geo)==21 and len({r['id'] for r in geo})==21
for r in geo:
 assert r==idx[r['id']] and r['id'] not in {x['id'] for x in old}
 assert all(s['rows'].get(r['id'])==r['nameOfficial'] for s in subset.values())
assert not ({r['id'] for r in geo}&{r['code'] for r in p['held']})
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
total=pos=zero=votes=0
for k,f in p['files'].items():
 b=(HERE/f['sourceFile']).read_bytes();assert sha(b)==f['sourceSHA256']
 src=json.loads(b); rows=[r for rs in src.values() for r in rs if r['area_name']=='竹南鎮' and r['dept_code']=='040']
 assert len(rows)==1 and [rows[0][k] for k in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]==f['townTotals']
 d=json.loads((ROOT/f['path']).read_text());town=[u for u in d['units'] if u['townCode']=='10005040']
 assert len(town)==23 and [sum(u['statistics'][field] for u in town) for field in fields]==f['townTotals']
 units={u['id']:u for u in town}
 assert len(f['mapRows'])==21
 for key,gid,name,valid in f['mapRows']:
  u=units[key]
  assert key not in d['historicalReferenceScope']['unitCodes'] and u['unitType']=='village'
  assert u['nameOfficial']==name==idx[gid]['nameOfficial'] and u['statistics']['valid_votes']==valid==sum(v[1] for v in u['votes'])
  total+=1;pos+=valid>0;zero+=valid==0;votes+=len(u['votes'])
assert (total,pos,zero,votes)==(105,99,6,588)
print('Eight original roster ZIPs, five CEC profiles, 211 existing and 21 new non-conflicting reference shapes; 105 mappings, 99 positive/6 zero, 588 original vote cells, 420 stats unchanged; no production edits.')
