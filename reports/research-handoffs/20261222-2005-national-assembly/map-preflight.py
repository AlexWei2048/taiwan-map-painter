import json,zipfile,glob,re,collections as C
from pathlib import Path
from opencc import OpenCC
norm=lambda x:OpenCC('t2s').convert(x).replace('臺','台')
root=Path('/tmp/islnext/main')
files=sorted(glob.glob('/tmp/isl2004/ris-*.zip'),key=lambda f:tuple(map(int,re.findall(r'\d+',Path(f).name))))
files=[f for f in files if tuple(map(int,re.findall(r'\d+',Path(f).name)))>=(94,1)]
rosters={}
for f in files:
 z=zipfile.ZipFile(f);a={}
 for line in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip());assert m
  k,n=m.groups();a[k]=n.strip()
 rosters[Path(f).name]=a
first=next(iter(rosters.values()));towns={k[:8] for d in rosters.values() for k in d};bad=set()
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters.values()]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):bad.add(tc)
prior={x['id']:x for f in (root/'assets/village-history/2011-01-01').glob('*-2008-reference.json') for x in json.load(open(f))}
P=json.load(open('verified.json'));matches={};held=C.Counter()
for co,a in P.items():
 dup=C.Counter((r['townOfficial'],r['nameOfficial']) for r in a['rows'].values());county=norm(a['county'])
 for k,r in a['rows'].items():
  tc=r['risTownCode'];n=r['nameOfficial']
  if '、' in n or dup[r['townOfficial'],n]>1:held['combined or duplicate']+=1;continue
  if tc in bad:held['roster changed']+=1;continue
  ids=[i for i,nm in first.items() if i[:8]==tc and nm==n]
  if len(ids)!=1:held['no exact historical registry']+=1;continue
  x=prior.get(ids[0])
  if not x or x['nameOfficial']!=n or x['townId']!=tc or x['townOfficial']!=r['townOfficial'] or x['county']!=county:held['no exact geometry']+=1;continue
  matches[k]=ids[0]
assert len(matches)==4699 and len(matches)==len(set(matches.values()))
Path('map-preflight.json').write_text(json.dumps({'matched':matches,'heldCounts':held,'snapshots':{k:len(v) for k,v in rosters.items()}},ensure_ascii=False,separators=(',',':')))
