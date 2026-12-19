from pathlib import Path
from hashlib import sha256
import subprocess,re,json,sys,csv
from collections import defaultdict,Counter
x=sys.argv[1]
label,old,new,source,digest,n,scope_segments,blanks = {
 'xinchao2':('左營區','新上里','新超里','zuoying-426F521F1F2F2CF2-1.pdf','804a4c16be3b0760ad7b536bb3d9c8ed6953b32a6b2dec1f544c2838aa670c39',102,[(1,11,48,14),(12,18,55,15),(19,25,53,16),(26,32,33,17),(33,39,32,18),(40,45,35,19),(46,54,36,20),(55,64,38,21),(65,68,39,22),(69,75,41,23),(76,83,59,24),(84,91,49,25),(92,96,42,26),(97,102,56,27)],[])
}[x]
p=Path(sys.argv[2] if len(sys.argv)>2 else 'ref')
assert sha256((p/source).read_bytes()).hexdigest()==digest
assert int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(p/source)],text=True),re.M)[1])==n
g=defaultdict(list)
for p1,p2,a,b in scope_segments:g[a,b]+=list(range(p1,p2+1))
assert sorted(i for pages in g.values() for i in pages)==sorted(set(range(1,n+1))-set(blanks))
assert (len(g),len(blanks))==(14,0) and {b for a,b in g}==set(range(14,28))
dst=Counter(a for a,b in g); src=Counter(b for a,b in g)
rows=[dict(oldTown=label,oldVillage=old,oldNeighborhood=a,newTown=label,newVillage=new,newNeighborhood=b,documents=[dict(file=source,physicalPages=ps)],observedOldNeighborhoodDestinationCount=dst[a],observedNewNeighborhoodOriginCount=src[b],scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b),ps in sorted(g.items())]
metrics=dict(administrativeEvent='kaohsiung-2026-07-01-reorganization',pollDate='2026-11-28',effectiveDate='2026-07-01',sourceSha256={source:digest},explicitRelations=len(g),physicalPages=n,pagesWithoutTranscribableRecords=blanks,oldNeighborhoods=len(dst),newNeighborhoods=len(src),verifiedExactGeometry=False,privateAddressFieldsExported=False,reviewMethod='visually transcribed scanned pre/post neighborhood headings; exact page coverage and relations verified by script')
for name,value in [('crosswalk.json',rows),('metrics.json',metrics)]:
 Path(name).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(len(rows),n,blanks)
