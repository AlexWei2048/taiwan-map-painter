import csv,collections as C,json,glob,re,zipfile
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
root=Path('/tmp/islnext/main')
# Deliberately require code roster stability in each available 2004–2008 snapshot, not just matching names.
rosters={};files=sorted(glob.glob('ris-*.zip'),key=lambda f:tuple(map(int,re.findall(r'\d+',f))))
for f in files:
 z=zipfile.ZipFile(f);s=z.read(z.namelist()[0]).decode('cp950','replace')
 d={}
 for l in s.splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m,(f,l)
  k,n=m.groups();assert k not in d;d[k]=n.strip()
 rosters[f]=d
towns={k[:8] for d in rosters.values() for k in d}
changed=set()
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters.values()]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):changed.add(tc)
prior={}
for f in (root/'assets/village-history/2011-01-01').glob('*-2008-reference.json'):
 for x in json.load(open(f)):
  assert x['id'] not in prior;prior[x['id']]=x
names={tuple(x[:5]):x[5] for x in csv.reader(open('regional-elbase.csv',encoding='utf-8-sig'))}
K=lambda x:tuple(x[f] for f in ['prv_code','city_code','area_code','dept_code','li_code'])
def tc(x):return x['ris_prv_code']+x['ris_city_code']+x['ris_dept_code']
d={K(x)[:4]:x for f in glob.glob('regional-*-profiles-D.json') for a in json.load(open(f)).values() for x in a}
p={K(x):x for f in glob.glob('regional-*-profiles-L.json') for a in json.load(open(f)).values() for x in a}
dups=C.Counter((k[:4],x['area_name']) for k,x in p.items());matches={};held={};used=set()
first=next(iter(rosters.values()))
badTown={tuple(x[0][:4]) for x in json.load(open("regional-preflight.json"))["unitConflicts"]}
for k,x in sorted(p.items()):
 n=x['area_name'];co=names[k[:2]+('00','000','0000')];key=':'.join(k);town=names.get(k[:4]+('0000',));t=d[k[:4]];code=tc(t)
 if k[:4] in badTown:held[key]='Yilan village statistics do not reconcile; full affected township held';continue
 if '、' in n or dups[k[:4],n]>1:held[key]='combined or duplicate original scope';continue
 if code.endswith('000') or t['area_name']!=town or tc(x)!=code:held[key]='CEC historical township code or name mismatch';continue
 if code in changed:held[key]='historical household registry code roster changed or invalid glyph';continue
 ids=[i for i,nm in first.items() if i[:8]==code and nm==n]
 if len(ids)!=1:held[key]='no unique exact official January 2004 roster code';continue
 rid=ids[0];geo=prior.get(rid)
 if not geo or geo['nameOfficial']!=n or geo['townId']!=code or geo['townOfficial']!=town or geo['countyOfficial']!=co:held[key]='no verified 2008-to-2011 historical reference association';continue
 if rid in used:raise AssertionError((key,rid))
 used.add(rid);matches[key]=rid
print('rosters',len(rosters),'towns',len(towns),'changed or undecodable',len(changed),'matches',len(matches),'held',len(held),C.Counter(held.values()))
Path('map-preflight.json').write_text(json.dumps(dict(source='Official RIS 2004-01 through 2008-12 snapshots; only entire same town roster and exact original name/code, with already proved 2008 to 2011 post-election reference geometry. Not election-day boundary.',reference='https://www.ris.gov.tw/documents/html/5/1/558.html',matched=matches,held=held,changedTowns=sorted(changed),snapshots={f:len(d) for f,d in rosters.items()}),ensure_ascii=False,indent=2))
