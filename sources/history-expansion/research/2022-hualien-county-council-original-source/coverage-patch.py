import hashlib,pathlib,sys
def blobsha(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
data=pathlib.Path(sys.argv[1]).read_bytes();assert blobsha(data)=='6d9bed9ff5cf7fbac9db8403cc73c17ec4bc9d9b'
s=data.decode();helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes();assert blobsha(helper)=='5686bf79db1dfe0a01448501d4b5209a47b24511'
marker=' const mayor2022OfficialCountyPath=';assert s.count(marker)==1;s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}";add="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(hualienCounty2022CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendHualienCounty2022CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}";assert s.count(fetch)==1;s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource');assert i>0;s=s[:i]+'appendHualienCounty2022CouncilSource,'+s[i:]
guard=pathlib.Path(__file__).with_name('coverage-guard.txt').read_bytes();assert blobsha(guard)=='d0e8b6442d07002170dbe85aa992a0bd87155a49'
anchor="     if(year===2024&&office==='legislative'&&c.candidacy_id==='legislative:2024:regional:台南市:台南市第01选区:1:魏耀乾'){";assert s.count(anchor)==1;s=s.replace(anchor,guard.decode()+anchor)
out=s.encode();assert blobsha(out)=='0b68f717bbd27b0051abde826dd257b48af421d0';pathlib.Path(sys.argv[2]).write_bytes(out)
