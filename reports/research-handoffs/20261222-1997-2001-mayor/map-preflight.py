import json,zipfile,glob,re,collections as C,hashlib
from pathlib import Path
root=Path('/tmp/islnext/main')
files=sorted(glob.glob('/tmp/isl2004/ris-*.zip'),key=lambda f:tuple(map(int,re.findall(r'\d+',Path(f).name))))
rosters={}
for f in files:
 z=zipfile.ZipFile(f);d={}
 for line in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip());assert m,(f,line);k,n=m.groups();assert k not in d;d[k]=n.strip()
 rosters[Path(f).name]=d
first=next(iter(rosters.values()));towns={k[:8] for d in rosters.values() for k in d};bad=set()
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters.values()]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):bad.add(tc)
out={};pins={}
for y in [1997,2001]:
 pins[y]={};out[y]={};used=set()
 for p in sorted((root/f'assets/village-elections/{y}-mayor-regional').glob('*.json')):
  s=json.load(open(p));co=s['countyCode'];f=root/f'assets/village-history/2011-01-01/{co}-2008-reference.json';geo={a['id']:a for a in json.load(open(f))} if f.exists() else {};by=C.defaultdict(list)
  for u in s['units']:by[u['townCode'].removeprefix('source:')].append(u)
  m={};proof={};counts=C.Counter()
  for tc,rs in by.items():
   reg={k:n for k,n in first.items() if k.startswith(tc)}
   if not tc.isdigit() or tc in bad or not reg or any(u['unitType']!='village' for u in rs) or C.Counter(u['nameOfficial'] for u in rs)!=C.Counter(reg.values()) or len({u['nameOfficial'] for u in rs})!=len(rs):
    counts['whole_roster_different_or_unverified']+=len(rs);continue
   n=0
   for u in rs:
    ids=[i for i,name in reg.items() if name==u['nameOfficial']]
    if len(ids)!=1:counts['ambiguous']+=1;continue
    rid=ids[0];g=geo.get(rid)
    if not g or g['nameOfficial']!=u['nameOfficial'] or g['townId']!=tc or g['townOfficial']!=u['townOfficial'] or g['county']!=s['county']:counts['geometry_or_label_differs']+=1;continue
    assert rid not in used;used.add(rid);m[u['id']]=rid;n+=1
   if n:proof[tc]={'electionDateRosterSize':len(rs),'officialRegistryRosterSize':len(reg),'matched':n}
  out[y][co]={'unitCodes':m,'wholeTownRosters':proof,'heldCounts':dict(counts)}
  pins[y][co]={'county':s['county'],'rows':len(s['units']),'n':len(m),'file':str(f.relative_to(root)) if m else None,'hash':hashlib.sha256(f.read_bytes()).hexdigest() if m else None}
 print(y,'maps',sum(z['n'] for z in pins[y].values()),'towns',sum(len(z['wholeTownRosters']) for z in out[y].values()))
Path('map-preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
Path('registry-pins.json').write_text(json.dumps(pins,ensure_ascii=False,indent=2)+'\n')
