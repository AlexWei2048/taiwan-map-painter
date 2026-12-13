from pathlib import Path
from hashlib import sha256
import subprocess,re,json,sys,csv
from collections import defaultdict,Counter
x=sys.argv[1]
label,old,new,source,digest,n,scope_segments,blanks = {
 'qingfeng':('楠梓區','清豐里','清豐里','nanzih-2.pdf','6dfcc708877028ac5a2ed33957971d16d53c86719692cf1c5b9ea165e4c5791b',92,[(1,20,40,23),(21,44,49,24),(45,56,17,25),(57,92,48,26)],[]),
}[x]
p=Path(sys.argv[2] if len(sys.argv)>2 else 'ref')
assert sha256((p/source).read_bytes()).hexdigest()==digest
assert int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(p/source)],text=True),re.M)[1])==n
g=defaultdict(list)
for p1,p2,a,b in scope_segments:g[a,b]+=list(range(p1,p2+1))
assert sorted(i for pages in g.values() for i in pages)==sorted(set(range(1,n+1))-set(blanks))
assert (len(g),len(blanks))==((4,0) if x=='qingfeng' else (21,3))
dst=Counter(a for a,b in g); src=Counter(b for a,b in g)
rows=[dict(oldTown=label,oldVillage=old,oldNeighborhood=a,newTown=label,newVillage=new,newNeighborhood=b,documents=[dict(file=source,physicalPages=ps)],observedOldNeighborhoodDestinationCount=dst[a],observedNewNeighborhoodOriginCount=src[b],scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b),ps in sorted(g.items())]
metrics=dict(administrativeEvent='kaohsiung-2026-07-01-reorganization',pollDate='2026-11-28',effectiveDate='2026-07-01',sourceSha256={source:digest},explicitRelations=len(g),physicalPages=n,pagesWithoutTranscribableRecords=blanks,oldNeighborhoods=len(dst),newNeighborhoods=len(src),verifiedExactGeometry=False,privateAddressFieldsExported=False,reviewMethod='visually transcribed scanned pre/post neighborhood headings; exact page coverage and relations verified by script')
for name,value in [('crosswalk.json',rows),('metrics.json',metrics)]:
 Path(name).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(len(rows),n,blanks)
