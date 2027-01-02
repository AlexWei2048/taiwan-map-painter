from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
raw=Path(sys.argv[1]).read_bytes();assert gh(raw)=='d9be9f103b1964a31ae870d487f9c6623ee8fc9d'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='3044bdfaffff7710f4b38c54ca752b40122d2d2a'
a=' const kinmen2018ReplayPath=';assert s.count(a)==1;s=s.replace(a,h+a)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendKinmen2018Replay(' in l);assert s.count(line)==1
extra="  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(kinmen2018CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendKinmen2018CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";s=s.replace(line,line+extra)
token='const api={appendProvincialLegalQuotaOriginal,';assert s.count(token)==1;s=s.replace(token,token+'appendKinmen2018CompleteCouncilSource,')
assert s.replace(h,'').replace(extra,'').replace(token+'appendKinmen2018CompleteCouncilSource,',token)==raw.decode()
assert gh(s.encode())=='7151e415e774a39f15a86ae1c0530047bb30f4b5';Path(sys.argv[2]).write_bytes(s.encode())
