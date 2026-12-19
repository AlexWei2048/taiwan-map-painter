from pathlib import Path
from hashlib import sha256
import json,re,subprocess
from collections import defaultdict,Counter
def read(s):return json.loads(Path('ref',s).read_text())
old=read('2024-president-regional-65000.json'); new=read('2026-mayor-regional-65000.json')
assert [old['electionDate'],new['electionDate']]==['2024-01-13','2026-11-28']
geo=read('assets_village-geography.json')
existing,=[x for x in geo['administrativeEvents'] if x['id']=='ntpc-2026-07-01-borough-reorganization']
assert existing['newVillages']['五股區']=={'芳洲里':['成泰里','成功里']}
assert '1151053490' not in json.dumps(geo)
P=Path('ref/wugu-published-neighbor-address-crosswalk.pdf')
u=subprocess.run(('pdftotext','-layout',str(P),'-'),capture_output=True,check=True).stdout.decode()
pages=[p for p in u.split('\f') if p.strip()];assert len(pages)==346
groups=defaultdict(list)
for i,p in enumerate(pages,1):
 assert re.search(r'調整日期：115\s*年\s*7\s*月\s*1\s*日',p),(i,'date')
 header=re.findall(r'調整([前後]).*?鄉鎮市區[：:]\s*五股區\s+村里[：:]\s*(\S+)\s+鄰[：:]\s*([0-9]+)鄰',p)
 assert len(header)==2 and [h[0] for h in header]==['前','後'],(i,header)
 assert re.search(rf'第\s*{i}\s*頁\s*；共\s*346\s*頁',p),(i,'folio')
 a,b=[(v,int(n)) for _,v,n in header]
 assert a[0] in ('成泰里','成功里') and b[0] in ('成泰里','成功里','芳洲里'),(a,b)
 groups[a,b].append(i)
assert len(groups)==110
byfrom=defaultdict(set);byto=defaultdict(set)
for a,b in groups:byfrom[a].add(b);byto[b].add(a)
rows=[dict(oldVillage=a[0],oldNeighborhood=a[1],newVillage=b[0],newNeighborhood=b[1],physicalPages=ps,observedOldNeighborhoodDestinationCount=len(byfrom[a]),observedNewNeighborhoodOriginCount=len(byto[b]),scope='listed_part_of_old_neighborhood_only',canTransferHistoricalVotes=False) for (a,b),ps in sorted(groups.items())]
o=Path('results-wugu');o.mkdir(exist_ok=True)
def W(n,x):(o/n).write_text(json.dumps(x,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
counts=Counter((a[0],b[0]) for a,b in groups)
prior={a['nameOfficial']:a for a in old['units'] if a['townOfficial']=='五股區'}
current={a['nameOfficial']:a for a in new['units'] if a['townOfficial']=='五股區'}
assert len(prior)==20 and len(current)==21 and set(current)-set(prior)=={'芳洲里'}
for p,num in [(Path('ref/main-order.html'),'1142385216'),(Path('ref/neighbors-order.html'),'1151053490')]:
 assert num in p.read_text() and '芳洲里' in p.read_text()
s=Path('ref/neighbors-order.html').read_text()
for text in ['成泰里：原 34 鄰調整為 32 鄰','成功里：原 34 鄰調整為 33 鄰','芳洲里：新增 20 鄰','原 515 鄰調整後為 532 鄰']:
 assert text in re.sub(r'\s+',' ',s),text
assert {n for v,n in byto if v=='芳洲里'}==set(range(1,21))
def link(a):
 return {k:a.get(k) for k in ['id','nameOfficial','townOfficial','sourceCode','sourceCodeStatus','boundaryStatus','comparability']}
mask=[]
for n in ('成泰里','成功里','芳洲里'):
 mask.append(dict(nameOfficial=n,old2024=link(prior[n]) if n in prior else None,current2026=link(current[n]),exactGeometryVerified=False,comparability='not_directly_comparable_reorganization'))
W('neighborhood-observed-crosswalk.json',rows)
W('village-comparability-evidence.json',mask)
W('metrics.json',dict(effectiveDate='2026-07-01',town='五股區',countyCode='65000',relatedEvent=existing['id'],originalPhysicalPages=len(pages),observedRelations=len(rows),observedOldNeighborhoods=len(byfrom),observedNewNeighborhoods=len(byto),oldNeighborhoodsWithMultipleObservedDestinations=sum(len(b)>1 for b in byfrom.values()),newNeighborhoodsWithMultipleObservedOrigins=sum(len(a)>1 for a in byto.values()),linesFromChengtaiToFangzhou=counts['成泰里','芳洲里'],linesFromChenggongToFangzhou=counts['成功里','芳洲里'],observedAllFangzhouNeighborhoods=True,verifiedExactGeometry=False,filesSha256={p.name:sha256(p.read_bytes()).hexdigest() for p in Path('ref').iterdir() if p.name in ('wugu-published-neighbor-address-crosswalk.pdf','2024-president-regional-65000.json','2026-mayor-regional-65000.json','assets_village-geography.json','main-order.html','neighbors-order.html')}))
print((o/'metrics.json').read_text())
