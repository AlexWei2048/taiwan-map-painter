import json,sys,re,subprocess
from pathlib import Path
from hashlib import sha256
from collections import defaultdict,Counter
p=Path(sys.argv[1] if len(sys.argv)>1 else 'ref')
spec=json.loads(Path('transcribed-headings.json').read_text())
all_rel=defaultdict(lambda:defaultdict(list)); pages=0
for doc,ss in spec.items():
 f=p/doc
 assert sha256(f.read_bytes()).hexdigest()==ss['sha256'],doc
 page_count=int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(f)],text=True),re.M)[1])
 assert page_count==ss['physicalPages']
 seen=[]
 for a,b,old,on,new,nn in ss['records']:
  assert 1<=a<=b<=page_count and old.endswith('里') and new.endswith('里') and min(on,nn)>0
  pr=list(range(a,b+1))
  seen+=pr
  all_rel[old,on,new,nn][doc]+=pr
 assert sorted(seen+ss['separatorPages'])==list(range(1,page_count+1))
 pages+=page_count
t='楠梓區'
left=Counter((a,b) for a,b,c,d in all_rel)
right=Counter((c,d) for a,b,c,d in all_rel)
rows=[dict(oldTown=t,oldVillage=a,oldNeighborhood=b,newTown=t,newVillage=c,newNeighborhood=d,documents=[dict(file=f,physicalPages=sorted(ps)) for f,ps in sorted(links.items())],observedOldNeighborhoodDestinationCount=left[a,b],observedNewNeighborhoodOriginCount=right[c,d],scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b,c,d),links in sorted(all_rel.items())]
metrics=dict(administrativeEvent='kaohsiung-2026-07-01-reorganization',pollDate='2026-11-28',effectiveDate='2026-07-01',sourceSha256={k:v['sha256'] for k,v in spec.items()},explicitRelations=len(rows),physicalPages=pages,oldNeighborhoods=len(left),newNeighborhoods=len(right),villagePairs=[dict(old=a,new=c,relations=n) for (a,c),n in sorted(Counter((a,c) for a,b,c,d in all_rel).items())],verifiedExactGeometry=False,privateAddressFieldsExported=False)
for fn,out in [('crosswalk.json',rows),('metrics.json',metrics)]:
 Path(fn).write_text(json.dumps(out,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(pages,len(rows),metrics['villagePairs'])
