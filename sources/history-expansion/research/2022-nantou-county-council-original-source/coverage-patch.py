import hashlib,pathlib,sys
def blobsha(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
data=pathlib.Path(sys.argv[1]).read_bytes();assert blobsha(data)=='6d9bed9ff5cf7fbac9db8403cc73c17ec4bc9d9b'
s=data.decode();helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes();assert blobsha(helper)=='2b05a37745ef2d25a7d4fbffaedd169e8e9d870f'
marker=' const mayor2022OfficialCountyPath=';assert s.count(marker)==1;s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}";add="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(nantouCounty2022CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendNantouCounty2022CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}";assert s.count(fetch)==1;s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource');assert i>0;s=s[:i]+'appendNantouCounty2022CouncilSource,'+s[i:]
out=s.encode();assert blobsha(out)=='3be08e8d08bb28222cfeb30dcf3e19b303ec0222';pathlib.Path(sys.argv[2]).write_bytes(out)
