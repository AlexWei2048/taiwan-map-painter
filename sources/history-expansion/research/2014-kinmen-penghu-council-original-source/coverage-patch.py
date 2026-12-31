import hashlib,pathlib,sys
def blobsha(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
data=pathlib.Path(sys.argv[1]).read_bytes();assert blobsha(data)=='55e1f54d31cebd3d63b9897fa47679f0240aca0e'
s=data.decode();helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes();assert blobsha(helper)=='cd513bf76164e397f1b0465831a5513f2b26f2c7'
marker=' const mayor2022OfficialCountyPath=';assert s.count(marker)==1;s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}";add="  if(office==='council'&&Number(snapshot.year)===2014&&services.fetcher&&options.evidence)try{const r=await services.fetcher(kinmenPenghu2014CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendKinmenPenghu2014CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}";assert s.count(fetch)==1;s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource');assert i>0;s=s[:i]+'appendKinmenPenghu2014CouncilSource,'+s[i:]
out=s.encode();assert blobsha(out)=='87bc5efbc1db955fb31e87aa63ad59b94a219911';pathlib.Path(sys.argv[2]).write_bytes(out)
