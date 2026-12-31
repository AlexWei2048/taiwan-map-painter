import hashlib,pathlib,sys
def blobsha(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
data=pathlib.Path(sys.argv[1]).read_bytes();assert blobsha(data)=='3a5b47d6dc2b085f23984ccff52fe213c1deb938'
s=data.decode();helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes();assert blobsha(helper)=='c946392659f0704a2f8a76d91c3ca1442aec25fc'
marker=' const mayor2022OfficialCountyPath=';assert s.count(marker)==1;s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}";add="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(hsinchuCity2022CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendHsinchuCity2022CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}";assert s.count(fetch)==1;s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource');assert i>0;s=s[:i]+'appendHsinchuCity2022CouncilSource,'+s[i:]
out=s.encode();assert blobsha(out)=='c5e3521a69c7e9f749a47d0adc7f93fac0ce4086';pathlib.Path(sys.argv[2]).write_bytes(out)
