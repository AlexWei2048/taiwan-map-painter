from pathlib import Path
from hashlib import sha256
from collections import defaultdict,Counter
from lxml import etree as E
import json,zipfile
def read(n):return json.loads(Path('ref',n).read_text())
P=Path('ref/tamsui-effective.ods')
with zipfile.ZipFile(P) as z:root=E.fromstring(z.read('content.xml'))
ns={'table':'urn:oasis:names:tc:opendocument:xmlns:table:1.0'}
table,=root.xpath('//table:table',namespaces=ns)
sheet=table.get('{'+ns['table']+'}name');assert sheet=='115年淡水區里鄰編組調整清冊'
rows=table.xpath('./table:table-row',namespaces=ns)
group=defaultdict(list);serials=[]
for physical,row in enumerate(rows,1):
 # Only official export sequence number and administrative labels, not the address column.
 vals=[' '.join(''.join(c.itertext()).split()) for c in list(row)[:5]]
 if not any(vals):continue
 assert len(vals)==5 and all(vals[i].isdecimal() for i in (0,2,4)),(physical,vals)
 sn,old,oldn,new,newn=vals
 assert old in ('崁頂里','沙崙里') and new in ('崁頂里','新崁里','新市里','油車里','新春里')
 serials.append(int(sn));group[((old,int(oldn)),(new,int(newn)))].append(physical)
assert serials==list(range(1,24017))
byFrom=defaultdict(set);byTo=defaultdict(set)
for a,b in group:byFrom[a].add(b);byTo[b].add(a)
assert {k for name,k in byTo if name=='新崁里'}==set(range(1,22))
assert {k for name,k in byTo if name=='新市里'}==set(range(1,24))
assert len({n for n in byTo if n[0]=='崁頂里'})<=17
assert (('沙崙里',1),('油車里',8)) in group and (('崁頂里',3),('新春里',13)) in group
def ranges(l):
 result=[]
 for n in l:
  if result and result[-1][1]==n-1:result[-1][1]=n
  else:result.append([n,n])
 return result
ds=[dict(oldVillage=a[0],oldNeighborhood=a[1],newVillage=b[0],newNeighborhood=b[1],sourceWorksheet=sheet,worksheetDataRowRanges=ranges(rs),publishedRecordCount=len(rs),oldNeighborhoodDestinationCount=len(byFrom[a]),newNeighborhoodOriginCount=len(byTo[b]),sourceScope='observed_only_not_entire_neighborhood',canTransferHistoricalVotes=False) for (a,b),rs in sorted(group.items())]
assert sum(r['publishedRecordCount'] for r in ds)==24016
prior=read('2024-president-regional-65000.json');cur=read('2026-mayor-regional-65000.json')
assert [prior['electionDate'],cur['electionDate']]==['2024-01-13','2026-11-28']
old={r['nameOfficial']:r['id'] for r in prior['units'] if r['townOfficial']=='淡水區'}
new={r['nameOfficial']:r['id'] for r in cur['units'] if r['townOfficial']=='淡水區'}
assert len(old)==42 and len(new)==44 and set(new)-set(old)=={'新崁里','新市里'}
neighbors=Path('ref/neighbors-order.html').read_text()
assert '1151053490' in neighbors
geo=read('assets_village-geography.json')
base,=[a for a in geo['administrativeEvents'] if a['id']=='ntpc-2026-07-01-borough-reorganization']
assert base['newVillages']['淡水區']=={'新崁里':['崁頂里'],'新市里':['崁頂里']}
out=Path('results-tamsui');out.mkdir(exist_ok=True)
def W(n,data):(out/n).write_text(json.dumps(data,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
W('tamsui-observed-neighborhood-crosswalk.json',ds)
W('election-comparability-evidence.json',[dict(village=i,priorBoothReportingUnit=old.get(i),currentBoothReportingUnit=new.get(i),comparability='not_directly_comparable_without_verified_geometry',verifiedExactGeometry=False) for i in sorted({a[0] for a in byFrom}|{b[0] for b in byTo})])
S=dict(effectiveDate='2026-07-01',countyCode='65000',town='淡水區',oldVillageCount=len(old),newVillageCount=len(new),officialExportRows=len(serials),observedRelations=len(ds),observedOldNeighborhoods=len(byFrom),observedNewNeighborhoods=len(byTo),oldNeighborhoodsWithMultipleDestinations=sum(len(v)>1 for v in byFrom.values()),newNeighborhoodsWithMultipleOrigins=sum(len(v)>1 for v in byTo.values()),worksheet=sheet,filesSha256={p.name:sha256(p.read_bytes()).hexdigest() for p in [P]+[Path('ref',n) for n in ('neighbors-order.html','2024-president-regional-65000.json','2026-mayor-regional-65000.json','assets_village-geography.json')]},privateAddressFieldsExported=False,verifiedExactGeometry=False)
W('metrics.json',S);print({k:v for k,v in S.items() if k!='filesSha256'})
