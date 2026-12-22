import json,zipfile,glob,re,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main')
# September and December 2005 bracket election; require every subsequent official code roster to agree.
files=sorted(glob.glob('/tmp/isl2004/ris-*.zip'),key=lambda f:tuple(map(int,re.findall(r'\d+',Path(f).name))))
files=[f for f in files if tuple(map(int,re.findall(r'\d+',Path(f).name)))>=(94,9)]
rosters={};forbidden=set()
for f in files:
 z=zipfile.ZipFile(f);s=z.read(z.namelist()[0]).decode('cp950','replace');d={}
 for line in s.splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip());assert m,(f,line)
  k,n=m.groups();assert k not in d;d[k]=n.strip()
 rosters[Path(f).name]=d
first=next(iter(rosters.values()));towns={k[:8] for d in rosters.values() for k in d}
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters.values()]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):forbidden.add(tc)
prior={}
for f in (root/'assets/village-history/2011-01-01').glob('*-2008-reference.json'):
 for x in json.load(open(f)):assert x['id'] not in prior;prior[x['id']]=x
P=json.load(open('preflight.json'));out={};held={};used=set()
for c,d in P.items():
 dup=C.Counter((r['townOfficial'],r['nameOfficial']) for r in d['rows'].values())
 for key,r in d['rows'].items():
  n=r['nameOfficial'];tc=r['risTownCode'];town=r['townOfficial']
  if '、' in n or dup[town,n]>1:held[key]='combined or duplicate original report';continue
  if tc.endswith('000'):held[key]='direct CEC town code 000';continue
  if tc in forbidden:held[key]='historical code roster changed or undecodable';continue
  ids=[i for i,nm in first.items() if i[:8]==tc and nm==n]
  if len(ids)!=1:held[key]='no unique exact historical official roster';continue
  rid=ids[0];f=prior.get(rid)
  if not f or f['nameOfficial']!=n or f['townId']!=tc or f['townOfficial']!=town or f['county']!=d['city']:held[key]='reference missing or original label not equal';continue
  assert rid not in used;used.add(rid);out[key]=rid
print(len(files),len(forbidden),'matches',len(out),'held',len(held),C.Counter(held.values()))
Path('map-preflight.json').write_text(json.dumps(dict(matched=out,held=held,changedTowns=sorted(forbidden),snapshots={k:len(v) for k,v in rosters.items()},source='RIS 2005-09 through 2008-12 roster stability and unique exact original name + official town code; 2011-01 previous history reference only.'),ensure_ascii=False,indent=2))
