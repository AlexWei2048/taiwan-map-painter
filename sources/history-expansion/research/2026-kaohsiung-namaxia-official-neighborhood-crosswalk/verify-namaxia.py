from pathlib import Path
from hashlib import sha256
import gzip,json,re,subprocess
p=Path('ref')
f=p/'namaxia-crosswalk.pdf'
h=sha256(f.read_bytes()).hexdigest()
assert h=='e7681921b514396ca78b3e9a45070f2a4f0364ba9849c323845803f6257e60d1'
info=subprocess.run(['pdfinfo',str(f)],capture_output=True,check=True).stdout.decode()
assert re.search(r'^Pages:\s+11\s*$',info,re.M)
def J(n):
 f=p/n;return json.loads(gzip.decompress(f.read_bytes()) if n.endswith('.gz') else f.read_bytes())
fileOld='2024-president-regional-64000.json';fileNew='2026-mayor-research-64000.json.gz'
old=J(fileOld); new=J(fileNew)
assert old['electionDate']=='2024-01-13'
rowOld={u['nameOfficial']:u for u in old['units'] if u['townOfficial']=='那瑪夏區'}
rowNew={u['village']:u for u in new if u['town']=='那瑪夏區'}
assert set(rowNew)-set(rowOld)=={'瑪星哈蘭里'}
oldname='達卡努瓦里'; other='瑪星哈蘭里'
# Visually transcribed exact headers of all 11 pages, bound to the original SHA.
observations=[(3,other,4,[1]),(3,oldname,4,[2,3]),(4,other,1,[4]),(5,other,2,[5,6]),(6,other,3,[7,8]),(7,other,4,[9]),(8,oldname,5,[10,11])]
assert sorted(p for *_,pp in observations for p in pp)==list(range(1,12))
out=Path('results-namaxia');out.mkdir(exist_ok=True)
def W(n,x):(out/n).write_text(json.dumps(x,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
W('neighborhood-observed-crosswalk.json',[dict(oldVillage=oldname,oldNeighborhood=a,newVillage=b,newNeighborhood=n,physicalPages=pp,effectiveDate='2026-07-01',countyCode='64000',town='那瑪夏區',sourceScope='listed_portions_only',observedHistoricalTransferOnly=True,exactBoundaryGeometryVerified=False,canTransferVotes=False) for a,b,n,pp in observations])
W('metrics.json',dict(sourceSha256=h,verifiedScannedHeaders=11,verifiedRelations=len(observations),oldNeighborhoods=len({r[0] for r in observations}),oldsWithMultipleDestinations=1,newNeighborhoods=len({r[1:3] for r in observations}),old2024ReportingUnit=rowOld[oldname]['id'],new2026ResearchMapReferenceIds={n:rowNew[n]['referenceMapId'] for n in (oldname,other)},noStreetAddressesOrCountsExported=True,filesSha256={n:sha256((p/n).read_bytes()).hexdigest() for n in (fileOld,fileNew)}))
