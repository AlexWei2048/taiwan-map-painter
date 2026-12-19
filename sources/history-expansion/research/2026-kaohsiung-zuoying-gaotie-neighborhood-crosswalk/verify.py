from pathlib import Path
from hashlib import sha256
import subprocess,re,json,sys,csv
from collections import defaultdict,Counter
x=sys.argv[1]
label,old,new,source,digest,n,scope_segments,blanks = {
 'gaotie':('左營區','菜公里','高鐵里','zuoying-00DE25134BA025A0-1.pdf','d40730b7259b3cd2362295e4c7b40d3a985c2b4411483199e2c8e901122fb47e',115,[(1,11,21,1),(12,18,38,2),(19,25,22,3),(26,33,23,4),(34,37,36,5),(38,41,25,6),(43,47,24,7),(48,56,37,8),(57,57,23,9),(58,65,37,9),(67,70,27,10),(71,76,35,11),(77,79,26,12),(80,84,28,13),(85,91,29,14),(92,99,33,15),(101,104,34,16),(105,110,31,17),(111,112,62,18),(113,113,29,19),(114,115,30,19)],[42,66,100])
}[x]
p=Path(sys.argv[2] if len(sys.argv)>2 else 'ref')
assert sha256((p/source).read_bytes()).hexdigest()==digest
assert int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(p/source)],text=True),re.M)[1])==n
g=defaultdict(list)
for p1,p2,a,b in scope_segments:g[a,b]+=list(range(p1,p2+1))
assert sorted(i for pages in g.values() for i in pages)==sorted(set(range(1,n+1))-set(blanks))
assert (len(g),len(blanks))==(21,3)
# On the three divider sides, verify that the table/body band has no dark print.
# The gray raster stays in memory and is not included in the research output.
for page in blanks:
 raw=subprocess.check_output(['pdftoppm','-gray','-scale-to','700','-f',str(page),'-l',str(page),str(p/source)])
 magic, size, peak, raster=raw.split(b'\n',3)
 w,h=map(int,size.split())
 assert magic==b'P5' and peak==b'255' and (w,h)==(700,495)
 assert min(raster[90*w:420*w])>=155
dst=Counter(a for a,b in g); src=Counter(b for a,b in g)
rows=[dict(oldTown=label,oldVillage=old,oldNeighborhood=a,newTown=label,newVillage=new,newNeighborhood=b,documents=[dict(file=source,physicalPages=ps)],observedOldNeighborhoodDestinationCount=dst[a],observedNewNeighborhoodOriginCount=src[b],scope='listed_parts_only_no_complete_neighborhood_or_voter_assignment',canTransferHistoricalVotes=False) for (a,b),ps in sorted(g.items())]
metrics=dict(administrativeEvent='kaohsiung-2026-07-01-reorganization',pollDate='2026-11-28',effectiveDate='2026-07-01',sourceSha256={source:digest},explicitRelations=len(g),physicalPages=n,pagesWithoutTranscribableRecords=blanks,oldNeighborhoods=len(dst),newNeighborhoods=len(src),verifiedExactGeometry=False,privateAddressFieldsExported=False,reviewMethod='visually transcribed scanned pre/post neighborhood headings; exact page coverage and relations verified by script')
for name,value in [('crosswalk.json',rows),('metrics.json',metrics)]:
 Path(name).write_text(json.dumps(value,ensure_ascii=False,indent=2,sort_keys=True)+'\n')
print(len(rows),n,blanks)
