# Isolated deterministic exact-base source change. python patch.py INPUT OUTPUT [helper path].
import hashlib, pathlib, sys
def blobsha(b): return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
p=pathlib.Path(sys.argv[1]); data=p.read_bytes(); assert blobsha(data)=='55e1f54d31cebd3d63b9897fa47679f0240aca0e'
s=data.decode('utf-8')
helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes(); assert blobsha(helper)=='1432858379d5b3f02ef913deb4916806c3fd85fd'
marker=' const mayor2022OfficialCountyPath='; assert s.count(marker)==1; s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}"; add="  if(office==='council'&&Number(snapshot.year)===2014&&services.fetcher&&options.evidence)try{const r=await services.fetcher(lienchiang2014CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendLienchiang2014CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}"; assert s.count(fetch)==1; s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource'); assert i>0; s=s[:i]+'appendLienchiang2014CouncilSource,'+s[i:]
out=s.encode(); assert blobsha(out)=='8f19beb80bb268d31d0b489dfe4e5212c3e7bd4e'; pathlib.Path(sys.argv[2]).write_bytes(out)
