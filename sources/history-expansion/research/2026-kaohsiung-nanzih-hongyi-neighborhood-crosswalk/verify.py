import csv, gzip, json, re, subprocess, sys
from hashlib import sha256
from pathlib import Path
from collections import defaultdict, Counter
p=Path(sys.argv[1] if len(sys.argv)>1 else 'ref')
d='nanzih-3.pdf'
fp=sha256((p/d).read_bytes()).hexdigest()
assert fp=='d2fe3a725d009179d940a8429f0b3a9f8a3b66c0f29dbc3f9ffff7acba4db61f'
assert int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(p/d)],text=True),re.M)[1])==17
rows=list(csv.DictReader(Path('transcribed-neighborhoods.tsv').open(),delimiter='\t'))
assert [int(r['page']) for r in rows]==list(range(1,18))
old=json.loads((p/'2024-president-regional-64000.json').read_bytes())['units']
new=json.loads(gzip.decompress((p/'2026-mayor-research-64000.json.gz').read_bytes()))
geo=json.loads((p/'assets_village-geography.json').read_bytes())
event='kaohsiung-2026-07-01-reorganization'
e,=[e for e in geo['administrativeEvents'] if e['id']==event]
assert e['effectiveFrom']=='2026-07-01'
town='楠梓區'
assert sum(r['townOfficial']==town and r['nameOfficial']=='宏南里' for r in old)==1
assert sum(r['town']==town and r['village']=='宏毅里' for r in new)==1
g=defaultdict(list)
for r in rows:
 assert r['oldVillage']=='宏南里' and r['newVillage']=='宏毅里'
 k=int(r['oldNeighborhood']),int(r['newNeighborhood'])
 assert all(v>0 for v in k)
 g[k].append(int(r['page']))
assert len(g)==10 and set(b for a,b in g)==set(range(33,41))
assert sorted(b for a,b in g if a==23)==[34,40]
dst=Counter(a for a,b in g)
src=Counter(b for a,b in g)
result=[dict(oldTown=town,oldVillage='宏南里',oldNeighborhood=a,newTown=town,newVillage='宏毅里',newNeighborhood=b,documents=[dict(file=d,physicalPages=pp)],observedOldNeighborhoodDestinationCount=dst[a],observedNewNeighborhoodOriginCount=src[b],scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b),pp in sorted(g.items())]
metrics=dict(administrativeEvent=event,pollDate='2026-11-28',effectiveDate='2026-07-01',sourceSha256={name:sha256((p/name).read_bytes()).hexdigest() for name in (d,'2024-president-regional-64000.json','2026-mayor-research-64000.json.gz','assets_village-geography.json')},explicitRelations=10,physicalPages=17,oldNeighborhoods=len(dst),newNeighborhoods=len(src),verifiedExactGeometry=False,privateAddressFieldsExported=False,reviewMethod='manual visual transcription of image-only table headings; page coverage and relations verified by script')
for name,value in [('crosswalk.json',result),('metrics.json',metrics)]:
 print(name, len(value))
 Path(name).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
