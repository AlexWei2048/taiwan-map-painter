from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
raw=Path(sys.argv[1]).read_bytes();assert gh(raw)=='a0cbe25cb61bad898c3c0ed362e9a41d2b492640'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='b64d522647efa0219358aed42925f5583415b3fe'
a=' const kinmen2018ReplayPath=';assert s.count(a)==1;s=s.replace(a,h+a)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendKinmen2018Replay(' in l);assert s.count(line)==1
extra="  if(office==='council'&&Number(snapshot.year)===2014&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(nantou2014CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendNantou2014CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";s=s.replace(line,line+extra)
token='const api={appendProvincialLegalQuotaOriginal,';assert s.count(token)==1;s=s.replace(token,token+'appendNantou2014CompleteCouncilSource,')
assert s.replace(h,'').replace(extra,'').replace(token+'appendNantou2014CompleteCouncilSource,',token)==raw.decode()
assert gh(s.encode())=='81628cd8cc810b088ef18d67358df1b095cdabee';Path(sys.argv[2]).write_bytes(s.encode())
