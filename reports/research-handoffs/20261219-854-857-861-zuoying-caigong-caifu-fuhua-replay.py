"""Verify the three original PDFs' hashes and match independently read village/neighborhood
heading blocks to the pinned research transcription, crosswalk and earlier published keys.
Download only the pinned official originals; no private address columns are used or exported.
Provide files as described in the accompanying JSON report. Requires Python and pdfinfo.
"""
import hashlib,json,re,subprocess
from pathlib import Path
from collections import defaultdict
read=lambda x:json.loads(Path(x).read_bytes())
sha=lambda x:hashlib.sha256(Path(x).read_bytes()).hexdigest()
# Page blocks independently read from freshly obtained official PDF headings.
# a,b,oldVillage,oldNeighbor,newVillage,newNeighbor; pages are 1-based.
caifu=[(1,5,1,1),(6,12,2,2),(13,18,43,3),(19,21,53,4),(22,27,42,5),(28,33,3,6),(34,38,64,7),(39,39,4,8),(40,43,54,8),(44,49,44,9),(50,50,3,10),(51,51,19,10),(52,59,49,10),(60,63,59,11),(64,70,4,12),(71,74,9,13),(75,79,8,14),(80,82,57,15),(83,88,7,16),(89,93,55,17),(94,100,5,18),(101,106,45,19),(108,112,61,20),(114,121,6,21)]
caigong=[(1,6,11,1),(7,11,10,2),(12,17,50,3),(18,20,51,4),(21,25,58,5),(26,31,56,6),(32,40,46,7),(41,44,60,8),(45,48,47,9),(49,54,52,10),(56,63,12,11),(64,70,13,12),(71,72,14,13),(73,78,15,14),(79,79,4,15),(80,83,48,15),(84,84,14,16),(85,90,32,20),(91,97,32,21),(98,103,39,22),(104,106,63,23),(107,114,41,24),(115,121,65,25),(122,128,20,26),(129,137,40,27)]
fuhua=[(1,1,"福山里",37,1),(2,6,"福山里",69,1),(7,15,"福山里",37,2),(16,20,"福山里",55,3),(21,27,"福山里",10,4),(28,28,"菜公里",29,5),(29,35,"福山里",11,5),(36,43,"福山里",9,6),(44,50,"福山里",80,7),(52,56,"福山里",54,8)]
source={
 854:("caifu.pdf","f22e44c6e9977f4850b63e1fb910cfeac14dfff201c91a2e02fdcad507507c87",121,[107,113],[(a,b,"菜公里",x,"菜福里",y) for a,b,x,y in caifu]),
 857:("fuhua.pdf","f27a52e425464f8ac1bbcbf85a2781ccef137bc525591b75aa1c0af0d0cb46d1",56,[51],[(a,b,v,x,"福華里",y) for a,b,v,x,y in fuhua]),
 861:("caigong.pdf","6e6ca56f8f0ed605bca2a8b8bd8097a29574790a34c31e188aa4e5f1768f513c",137,[55],[(a,b,"菜公里",x,"菜公里",y) for a,b,x,y in caigong]),
}
def key(x):
 return x['oldVillage'],x['oldNeighborhood'],x['newVillage'],x['newNeighborhood']
prior=set()
for file in read('prior.json'):
 prior.update(map(key,file if isinstance(file,list) else file['relations']))
assert len(prior)==91
new=set()
out={}
for n,(doc,digest,count,separators,observed) in source.items():
 fixed=read(f'{n}-transcribed-headings.json')[doc]
 assert sha(doc)==digest==fixed['sha256'],doc
 assert int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',doc],text=True),re.M)[1])==count==fixed['physicalPages']
 assert sorted(separators)==sorted(fixed['separatorPages'])
 assert sorted(observed)==sorted(map(tuple,fixed['records']))
 pages=[p for a,b,*_ in observed for p in range(a,b+1)]
 assert sorted(pages+separators)==list(range(1,count+1))
 measured=defaultdict(list)
 for a,b,*t in observed:
  measured[tuple(t)].extend(range(a,b+1))
 rows=read(f'{n}-crosswalk.json')
 assert len(rows)==len({key(x) for x in rows})==len(measured)
 assert all(x['oldTown']==x['newTown']=='左營區' and x['canTransferHistoricalVotes'] is False for x in rows)
 assert {key(x):sorted((d['file'],p) for d in x['documents'] for p in d['physicalPages']) for x in rows}=={k:[(doc,p) for p in sorted(v)] for k,v in measured.items()}
 assert not (measured.keys() & (prior|new))
 new.update(measured)
 out[n]={'physicalPages':count,'dataPages':len(pages),'separatorPages':separators,'relations':len(measured),'rows':[
   {'oldVillage':k[0],'oldNeighborhood':k[1],'newVillage':k[2],'newNeighborhood':k[3],'file':doc,'physicalPages':sorted(v)} for k,v in sorted(measured.items())]}
assert sum(x['physicalPages'] for x in out.values())==314
assert len(new)==59 and sum(x['dataPages'] for x in out.values())==310
print(json.dumps(out,ensure_ascii=False,indent=2))
