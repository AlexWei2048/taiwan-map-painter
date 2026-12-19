"""Replay parsed page-heading evidence for PRs 851 and 860 without reading personal addresses.
Place the three hashed official PDFs and seven inputs ({851,860}-{headings,crosswalk}.json;
prior0.json to prior2.json) alongside this script; run with Python and pdfinfo installed.
The PDF heading transcription is an independent manual observation, not OCR.
"""
import hashlib,json,re,subprocess
from pathlib import Path
from collections import defaultdict
read=lambda x:json.loads(Path(x).read_bytes())
sha=lambda x:hashlib.sha256(Path(x).read_bytes()).hexdigest()
oldnew=[(34,23,10),(51,24,4),(37,25,5),(57,26,4),(44,27,8),(45,28,6),(54,29,8),(40,30,6),(43,31,7),(58,32,6),(50,33,5)]
source={851:{
 "zizhu.pdf":("1f67660d7b96e1d81af1f0dea118f3022959cd318e3331251a8dc1d3d8804392",[("自助里",22,"自助里",24)]*8,[]),
 "pidong.pdf":("a3cce2ed4886935e24d40ff976bd706657b9cded8362539ad052e1f613905178",[("埤東里",10,"埤東里",12),("埤東里",16,"埤東里",12)],[])},
860:{"xinshang.pdf":("4f740bee72f449f92617df38ef411813de0d3e239c88f454db89f48fc267b7c6",[("新上里",x,"新上里",y) for x,y,n in oldnew for _ in range(n)],[70])}}
key=lambda x:(x['oldVillage'],x['oldNeighborhood'],x['newVillage'],x['newNeighborhood'])
prior=set()
for i in range(3):
 a=read(f'prior{i}.json')
 prior.update(map(key,a if isinstance(a,list) else a['relations']))
out={}
for n,files in source.items():
 rows=read(f'{n}-crosswalk.json'); fixed=read(f'{n}-headings.json')
 measured=defaultdict(list); pages=0; linked=0; sep=[]
 for doc,(fingerprint,expected,separators) in files.items():
  assert sha(doc)==fixed[doc]['sha256']==fingerprint,doc
  top=int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',doc],text=True),re.M)[1])
  assert top==len(expected)+len(separators)==fixed[doc]['physicalPages']
  assert separators==fixed[doc]['separatorPages']
  pages+=top; linked+=len(expected); sep+=separators
  for page,row in enumerate(expected,1):
   hits=[t for t in fixed[doc]['records'] if t[0]<=page<=t[1]]
   assert len(hits)==1 and tuple(hits[0][2:])==row,(doc,page)
   measured[row].append([doc,page])
 expected={key(o):sorted([d['file'],p] for d in o['documents'] for p in d['physicalPages']) for o in rows}
 assert len(expected)==len(rows)
 assert expected=={k:sorted(v) for k,v in measured.items()}  and measured.keys().isdisjoint(prior)
 assert all(x['oldTown']==x['newTown']=='左營區' and x['canTransferHistoricalVotes'] is False for x in rows)
 prior.update(measured)
 out[n]={'physicalPages':pages,'dataPages':linked,'separatorPages':sep,'relations':len(measured),'rows':[
  {'fromVillage':k[0],'fromNeighbor':k[1],'toVillage':k[2],'toNeighbor':k[3],'pages':v} for k,v in sorted(measured.items())]}
assert (out[851]['relations'],out[860]['relations'])==(3,11)
print(json.dumps(out,ensure_ascii=False,indent=2))
