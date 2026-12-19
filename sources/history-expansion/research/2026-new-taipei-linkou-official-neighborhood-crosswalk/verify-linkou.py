from pathlib import Path
from hashlib import sha256
from collections import defaultdict, Counter
import json,pdfplumber,re
def read(n):return json.loads(Path('ref',n).read_text())
fsets={'nanshi':('南勢里','南勢里',16,3),'lixing':('南勢里','力行里',25,2),'xinlin':('南勢里','新林里',23,3),'hunan':('湖南里','湖南里',22,2),'touhu':('湖南里','頭湖里',13,1),'wenhu':('湖南里','文湖里',27,2)}
groups=defaultdict(list);byFrom=defaultdict(set);byTo=defaultdict(set);files=[]
for tag,(oldVillage,newVillage,expected,np) in sorted(fsets.items()):
 f=Path('ref',f'linkou-{tag}.pdf');files.append(f);observed=set()
 with pdfplumber.open(f) as pdf:
  assert len(pdf.pages)==np
  for i,page in enumerate(pdf.pages,1):
   extracted=page.extract_tables();assert len(extracted)==1,(tag,i)
   tbl=extracted[0];assert tbl[:2][0][:4]==['調整前',None,'調整後',None] and tbl[1][:4]==['里別','鄰別','里別','鄰別']
   prev=None;prevRow=None
   for r, raw in enumerate(tbl[2:],3):
    assert len(raw)==5
    a,n,b,m=raw[:4]
    assert b==newVillage and m and m.isdecimal(),(tag,i,r,raw[:4])
    if a is not None or n is not None:
     assert a==oldVillage and n and n.isdecimal(),(tag,i,r,raw[:4])
     prev=(a,int(n));prevRow=r
    assert prev is not None,(tag,i,r,'merged cell crosses page')
    newkey=(b,int(m));observed.add(int(m))
    byFrom[prev].add(newkey);byTo[newkey].add(prev)
    groups[prev,newkey].append(dict(file=f.name,physicalPage=i,tableRowIncludingHeaders=r,oldCellAnchorRow=prevRow))
 assert observed==set(range(1,expected+1)),(tag,observed,expected)
old=read('2024-president-regional-65000.json');new=read('2026-mayor-regional-65000.json')
oldUnits={x['nameOfficial']:x['id'] for x in old['units'] if x['townOfficial']=='林口區'}
newUnits={x['nameOfficial']:x['id'] for x in new['units'] if x['townOfficial']=='林口區'}
assert len(oldUnits)==17 and len(newUnits)==21 and set(newUnits)-set(oldUnits)=={'力行里','新林里','頭湖里','文湖里'}
geo=read('assets_village-geography.json')
ev,=[x for x in geo['administrativeEvents'] if x['id']=='ntpc-2026-07-01-borough-reorganization']
assert ev['newVillages']['林口區']=={'新林里':['南勢里'],'力行里':['南勢里'],'頭湖里':['湖南里'],'文湖里':['湖南里']}
law=Path('ref/neighbors-order.html');text=re.sub(r'\s+',' ',law.read_text())
for src in ['1151053490','南勢里：原 40 鄰調整為 16 鄰','湖南里：原 48 鄰調整為 22 鄰','新林里：新增 23 鄰','力行里：新增 25 鄰','頭湖里：新增 13 鄰','文湖里：新增 27 鄰']:
 assert src in text,src
O=Path('results-linkou');O.mkdir(exist_ok=True)
def W(n,d):(O/n).write_text(json.dumps(d,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
W('linkou-observed-neighborhood-crosswalk.json',[dict(oldVillage=a[0],oldNeighborhood=a[1],newVillage=b[0],newNeighborhood=b[1],officialTableLocations=g,oldNeighborhoodDestinationCount=len(byFrom[a]),newNeighborhoodOriginCount=len(byTo[b]),sourceScope='listed_table_portion_not_assumed_entire_neighborhood',canTransferHistoricalVotes=False) for (a,b),g in sorted(groups.items())])
W('election-comparability-evidence.json',[dict(village=n,oldReportingUnit=oldUnits.get(n),newReportingUnit=newUnits.get(n),comparability='not_directly_comparable_without_verified_geometry',verifiedExactGeometry=False) for n in sorted({x[1] for x in fsets.values()})])
s=dict(countyCode='65000',town='林口區',effectiveDate='2026-07-01',originalTables=len(fsets),physicalPages=sum(x[3] for x in fsets.values()),originalRelationRows=sum(map(len,groups.values())),uniqueObservedRelations=len(groups),observedOldNeighborhoods=len(byFrom),observedNewNeighborhoods=len(byTo),oldNeighborhoodsWithMultipleDestinations=sum(len(x)>1 for x in byFrom.values()),newNeighborhoodsWithMultipleOrigins=sum(len(x)>1 for x in byTo.values()),verifiedExactGeometry=False,privateAddressFieldsExported=False,oldMunicipalVillageCount=len(oldUnits),newMunicipalVillageCount=len(newUnits),filesSha256={p.name:sha256(p.read_bytes()).hexdigest() for p in files+[law]+[Path('ref',n) for n in ('2024-president-regional-65000.json','2026-mayor-regional-65000.json','assets_village-geography.json')]})
W('metrics.json',s);print({k:v for k,v in s.items() if k!='filesSha256'})
