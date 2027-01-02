from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
raw=Path(sys.argv[1]).read_bytes();assert gh(raw)=='a0cbe25cb61bad898c3c0ed362e9a41d2b492640'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='d8071594198f96b35200ebcefc7b8932e4339fb3'
a=' const kinmen2018ReplayPath=';assert s.count(a)==1;s=s.replace(a,h+a)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendKinmen2018Replay(' in l);assert s.count(line)==1
extra="  if(office==='council'&&Number(snapshot.year)===2014&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(changhua2014CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendChanghua2014CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";s=s.replace(line,line+extra)
token='const api={appendProvincialLegalQuotaOriginal,';assert s.count(token)==1;s=s.replace(token,token+'appendChanghua2014CompleteCouncilSource,')
assert s.replace(h,'').replace(extra,'').replace(token+'appendChanghua2014CompleteCouncilSource,',token)==raw.decode()
assert gh(s.encode())=='132bafb06605dec0714a6d6055678f0a95bf1095';Path(sys.argv[2]).write_bytes(s.encode())
