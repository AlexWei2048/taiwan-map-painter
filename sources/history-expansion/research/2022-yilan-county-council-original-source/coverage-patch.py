import hashlib,pathlib,sys
def blobsha(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
data=pathlib.Path(sys.argv[1]).read_bytes();assert blobsha(data)=='3a5b47d6dc2b085f23984ccff52fe213c1deb938'
s=data.decode();helper=pathlib.Path(sys.argv[3] if len(sys.argv)>3 else pathlib.Path(__file__).with_name('coverage-helper.txt')).read_bytes();assert blobsha(helper)=='68aeff82e95cbd8d45775b4938427a454ed696ce'
marker=' const mayor2022OfficialCountyPath=';assert s.count(marker)==1;s=s.replace(marker,helper.decode()+marker)
fetch="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(council2022PenghuSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendCouncil2022PenghuSource(snapshot,office,options.evidence,await r.json());}catch{}";add="  if(office==='council'&&Number(snapshot.year)===2022&&services.fetcher&&options.evidence)try{const r=await services.fetcher(yilanCounty2022CouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendYilanCounty2022CouncilSource(snapshot,office,options.evidence,await r.json());}catch{}";assert s.count(fetch)==1;s=s.replace(fetch,fetch+'\n'+add)
i=s.rfind('appendCouncil2022PenghuSource');assert i>0;s=s[:i]+'appendYilanCounty2022CouncilSource,'+s[i:]
out=s.encode();assert blobsha(out)=='1f464aeb4432e3619824e363aa1f3331ee2d5eaf';pathlib.Path(sys.argv[2]).write_bytes(out)
