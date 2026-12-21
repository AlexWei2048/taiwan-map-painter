import json,sys,pathlib,hashlib,re
from shapely.geometry import Polygon,box
from shapely.strtree import STRtree
def shape(d):
 rs=re.findall(r'M([^MZ]+)Z',d)
 assert rs and len(rs)==d.count('M')==d.count('Z') and re.fullmatch(r'[MLZ0-9.,-]+',d)
 g=None
 for ring in rs:
  p=Polygon([tuple(map(float,v.split(','))) for v in ring.split('L')])
  assert p.is_valid and p.area>0
  g=p if g is None else g.symmetric_difference(p)
 assert g.is_valid and g.area>0
 return g
def file_hash(f):return hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest()
refs={'assets/map-villages-current-1.json':'d922ab8e54b6354f05b312ef60a10994777ab909d84c92c4fe3e98105c38c377','assets/map-villages-current-5.json':'9d59e5376529562816e882dbb4b84304039d12d74ac371f06effcf9655209801'}
features={}
for f,h in refs.items():
 assert file_hash(f)==h
 for v in json.load(open(f)):
  if v['county'] not in ['台东县','花莲县','高雄市','屏东县']:continue
  assert v['id'] not in features;features[v['id']]=v
r=json.load(open(sys.argv[1])); targets={x['vote']['officialVillageCodes'][0] for b in r for x in b['accepted']}
assert len(targets)==139
good={};bad={}
for k,v in features.items():
 try:good[k]=shape(v['d'])
 except AssertionError:bad[k]=v['box']
keys=list(good);ge=[good[k] for k in keys];index=STRtree(ge)
found=[]
for k in sorted(set(targets)&set(keys)):
 for j in index.query(good[k]):
  y=keys[j]
  if y==k:continue
  a=good[k].intersection(ge[j]).area
  if a>1e-9:found.append([k,y,round(a,12)])
held={c:[] for c in sorted(targets)}
for c in targets:
 if c in bad: held[c].append('invalid_reference_ring')
for c, n, area in sorted(found):
 held[c].append('positive_area_overlap:'+n)
for c in sorted(targets&set(good)):
 for x,b in bad.items():
  if good[c].intersects(box(*b)):held[c].append('adjacent_invalid_reference_bbox:'+x)
for c in targets:
 if features[c]['name'] in ('美农村','北源村'):held[c].append('polling_scope_disputed_no_shading')
plans={}
for b in r:
 allowed={}; skipped={}
 s=json.load(open('assets/village-elections/2026-council-'+b['ballot']+'/10014.json'))
 units={u['id']:u for u in s['units']}
 for x in b['accepted']:
  v=x['vote'];u=units[':'.join([v['electionDate'],v['contestId'],v['town'],v['rawVillageLabel']])];c=v['officialVillageCodes'][0];p=features[c]
  assert (p['county'],p['town'],p['name'],p['townId'])==(u['county'],u['town'],u['name'],u['townCode']) and p['id'].startswith(p['townId'])
  if held[c]:skipped[u['id']]=held[c]
  else:allowed[u['id']]=[c,p['name']]
 plans[b['ballot']]={'allowed':allowed,'held':skipped}
print('positive overlap pairs',len(found),'distinct affected',len({x[0] for x in found}),'invalid polygon sources',bad.keys())
print([(k,len(v['allowed']),len(v['held'])) for k,v in plans.items()])
pathlib.Path(sys.argv[2]).write_text(json.dumps({'kind':'reference_only','geometryVerifiedElectionDay':False,'date':'2026-11-26','sourceSHA256':refs,'overlaps':sorted(found),'invalidReferences':bad,'ballots':plans},ensure_ascii=False,separators=(',',':'))+'\n')
