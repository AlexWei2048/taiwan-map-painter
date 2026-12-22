import json,zipfile,glob,re,collections as C
from pathlib import Path
root=Path('/tmp/islnext/main')
files=sorted(glob.glob('/tmp/isl2004/ris-*.zip'),key=lambda f:tuple(map(int,re.findall(r'\d+',Path(f).name))))
rosters={}
for f in files:
 z=zipfile.ZipFile(f);d={}
 for line in z.read(z.namelist()[0]).decode('cp950','replace').splitlines():
  m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',line.strip());assert m,(f,line)
  k,n=m.groups();assert k not in d;d[k]=n.strip()
 rosters[Path(f).name]=d
first=next(iter(rosters.values()));towns={k[:8] for d in rosters.values() for k in d}
bad=set()
for tc in towns:
 a=[{k:n for k,n in d.items() if k.startswith(tc)} for d in rosters.values()]
 if any(x!=a[0] for x in a[1:]) or any('�' in n for n in a[0].values()):bad.add(tc)
prior={}
for f in (root/'assets/village-history/2011-01-01').glob('*-2008-reference.json'):
 for x in json.load(open(f)):assert x['id'] not in prior;prior[x['id']]=x
P=json.load(open('verified.json'));out={}
for y,a in P.items():
 m={};h={};used=set();counts=C.Counter()
 for co,d in a.items():
  by=C.defaultdict(list)
  for k,r in d['rows'].items():by[r['risTownCode']].append((k,r))
  for tc,rr in by.items():
   registry={k:n for k,n in first.items() if k.startswith(tc)}
   # Full authentic election-day CEC roster must match later historical RIS roster, no combined/duplicate/renamed entries. Later geometry only, not purported exact election-day.
   names=C.Counter(n.strip() for k,r in rr for n in r['name'].split('、'));rn=C.Counter(registry.values())
   if tc in bad or names!=rn or any(v!=1 for v in names.values()) or not registry:
    counts['town roster differs or unverified']+=len(rr);continue
   for k,r in rr:
    n=r['name'].strip();town=r['townOfficial'];
    if '、' in n:counts['combined untouched']+=1;continue
    ids=[i for i,nm in registry.items() if nm==n]
    assert len(ids)==1
    rid=ids[0];g=prior.get(rid)
    if not g or g['nameOfficial']!=n or g['townId']!=tc or g['townOfficial']!=town or g['county']!=d['county']:
     counts['geometry absent or exact original label differs']+=1;continue
    assert rid not in used;used.add(rid);m[co+':'+k]=rid
   h[tc]={'electionDateRosterSize':len(rr),'officialRegistryRosterSize':len(registry),'registryFirstVersion':next(iter(rosters)),'registryLastVersion':list(rosters)[-1]}
 print(y,len(m),len(h),dict(counts));out[y]={'matched':m,'verifiedWholeTownRosters':h,'heldCounts':counts,'historicalRegistrySnapshots':{k:len(v) for k,v in rosters.items()},'note':'当届CEC原村里表的全镇严格原名名单，逐一匹配2004-01至2008-12官方户政历史名册且后者逐版本未变化；2011-01几何仅为历史参考，不能认证投票日边界，未匹配不着色。'}
Path('map-preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
