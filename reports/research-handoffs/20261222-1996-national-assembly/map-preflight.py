import json,glob,zipfile,re,collections as C,hashlib
from pathlib import Path
root=Path('/tmp/islnext/main');rosters={}
for f in sorted(glob.glob('/tmp/isl2004/ris-*.zip')):
 z=zipfile.ZipFile(f);d={}
 for l in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
  k,n=m.groups();assert k not in d;d[k]=n.strip()
 rosters[f]=d
assert len(rosters)==13
by=C.defaultdict(dict)
for k,n in next(iter(rosters.values())).items():by[k[:8]][k]=n
stable={t:d for t,d in by.items() if all({k:n for k,n in r.items() if k.startswith(t)}==d for r in rosters.values()) and all('�' not in n for n in d.values())}
prior={}
for f in (root/'assets/village-history/2011-01-01').glob('*-2008-reference.json'):
 for x in json.load(open(f)):
  assert x['id'] not in prior;prior[x['id']]=x
for y in [1996]:
 d=json.load(open('preflight.json'));matched={};held={};towns=0
 for r in d['good']:
  t=r['townCode'];
  if r['town'] in ('树林镇','芦洲乡','汐止镇','太平乡'):held[':'.join(r['code'])]='NCCU uses later municipality names; no historical geometry inferred';continue
  names=[x['nameOfficial'] for x in r['units']];v=stable.get(t)
  if v is None or len(names)!=len(set(names)) or len(v)!=len(names) or set(v.values())!=set(names):held[':'.join(r['code'])]='complete roster difference or code unstable';continue
  a={}
  for u in r['units']:
   n=u['nameOfficial'];i=next(k for k,s in v.items() if s==n);f=prior.get(i)
   if not f or f['townId']!=t or f['nameOfficial']!=n or __import__('opencc').OpenCC('t2s').convert(f['countyOfficial']).replace('臺','台')!=r['county'] or f['townOfficial']!=r['townOfficial']:break
   a[':'.join(u['key'])]=i
  if len(a)!=len(names):held[':'.join(r['code'])]='reference feature missing/label different';continue
  assert not set(a.values())&set(matched.values());matched.update(a);towns+=1
 print(y,'matched',len(matched),'towns',towns,'held',len(held),flush=True)
 json.dump({'maps':matched,'held':held,'towns':towns},open(f'{y}-map-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
