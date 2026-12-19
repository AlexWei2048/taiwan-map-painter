from pathlib import Path
from hashlib import sha256
import subprocess,sys,json,gzip,re
from collections import defaultdict,Counter
P=Path('ref')
role=sys.argv[1] if len(sys.argv)>1 else 'renwu'
label,expectedPages,expectedRelations={'renwu':('仁武區',347,107),'gushan':('鼓山區',465,52),'yancheng':('鹽埕區',15,13)}[role]
def J(name):
 p=P/name;return json.loads(gzip.decompress(p.read_bytes()) if name.endswith('.gz') else p.read_bytes())
oldfile='2024-president-regional-64000.json';newfile='2026-mayor-research-64000.json.gz';geo='assets_village-geography.json'
old={(r['townOfficial'],r['nameOfficial']):r for r in J(oldfile)['units']}
new={(r['town'],r['village']):r for r in J(newfile)}
base,=[r for r in J(geo)['administrativeEvents'] if r['id']=='kaohsiung-2026-07-01-reorganization']
assert base['effectiveFrom']=='2026-07-01'
f=P/f'{role}-crosswalk.pdf'
text=subprocess.run(['pdftotext','-layout',str(f),'-'],capture_output=True,check=True).stdout.decode()
pgs=[p for p in text.split('\f') if p.strip()];assert len(pgs)==expectedPages
groups=defaultdict(list); byFrom=defaultdict(set);byTo=defaultdict(set)
for i,p in enumerate(pgs,1):
 assert re.search(r'調整日期[：:]\s*115\s*年\s*7\s*月\s*1\s*日',p),(role,i,'date')
 folio=re.findall(r'第\s*(\d+)\s*頁\s*[；;，,]\s*共\s*(\d+)\s*頁',p)
 assert folio==[(str(i),str(expectedPages))],(role,i,folio)
 r=re.findall(r'調整([前後]).*?鄉鎮市區[：:]\s*([\u2E80-\u9FFF]+區)\s+村里[：:]\s*(\S+)\s+鄰[：:]\s*([0-9]+)鄰',p)
 assert len(r)==2 and [x[0] for x in r]==['前','後'],(role,i,r)
 a,b=[(t,v,int(n)) for _,t,v,n in r]
 assert b[0]==label
 byFrom[a].add(b);byTo[b].add(a);groups[a,b].append(i)
assert len(groups)==expectedRelations
rows=[dict(oldTown=a[0],oldVillage=a[1],oldNeighborhood=a[2],newTown=b[0],newVillage=b[1],newNeighborhood=b[2],officialDocument=f.name,physicalPages=ps,observedOldNeighborhoodDestinationCount=len(byFrom[a]),observedNewNeighborhoodOriginCount=len(byTo[b]),scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b),ps in sorted(groups.items())]
priorVillages={a[:2] for a in byFrom};newVillages={b[:2] for b in byTo}
units=set(priorVillages)|set(newVillages)
def oldref(k):
 a=old.get(k)
 return a['id'] if a else None
def newref(k):
 a=new.get(k)
 return {'countyCode':'64000','town':a['town'],'village':a['village'],'referenceMapId':a.get('referenceMapId')} if a else None
o=Path('results-'+role);o.mkdir(exist_ok=True)
def W(n,data):(o/n).write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
W('observed-neighborhood-crosswalk.json',rows)
W('village-comparability-evidence.json',[dict(town=k[0],village=k[1],old2024ReportingUnit=oldref(k),new2026CandidateReportingUnit=newref(k),verifiedExactGeometry=False,comparability='official_transfer_evidence_do_not_compare_unchanged_units') for k in sorted(units)])
s=dict(relatedEvent=base['id'],scopeTown=label,effectiveDate='2026-07-01',originalPhysicalPages=len(pgs),observedRelations=len(rows),observedOldNeighborhoods=len(byFrom),observedNewNeighborhoods=len(byTo),oldNeighborhoodsWithMultipleDestinations=sum(len(x)>1 for x in byFrom.values()),newNeighborhoodsWithMultipleOrigins=sum(len(x)>1 for x in byTo.values()),observedVillagePairs=[dict(oldTown=a[0],oldVillage=a[1],newTown=b[0],newVillage=b[1],neighborRelations=n) for (a,b),n in sorted(Counter((a[:2],b[:2]) for a,b in groups).items())],verifiedExactGeometry=False,privateAddressFieldsExported=False,sourceSha256={p.name:sha256(p.read_bytes()).hexdigest() for p in [f,P/oldfile,P/newfile,P/geo]})
W('metrics.json',s);print({k:v for k,v in s.items() if k!='sourceSha256'})
