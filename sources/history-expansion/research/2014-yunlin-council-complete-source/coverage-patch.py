from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
raw=Path(sys.argv[1]).read_bytes();assert gh(raw)=='402956d2adc97b8611ccc4473ccfd9a389253136'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='22a0f97161e4069e1b3e14501b2e6011b8ba1dda'
a=' const kinmen2018ReplayPath=';assert s.count(a)==1;s=s.replace(a,h+a)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendKinmen2018Replay(' in l);assert s.count(line)==1
extra="  if(office==='council'&&Number(snapshot.year)===2014&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(yunlin2014CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendYunlin2014CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";s=s.replace(line,line+extra)
token='const api={appendProvincialLegalQuotaOriginal,';assert s.count(token)==1;s=s.replace(token,token+'appendYunlin2014CompleteCouncilSource,')
assert s.replace(h,'').replace(extra,'').replace(token+'appendYunlin2014CompleteCouncilSource,',token)==raw.decode()
assert gh(s.encode())=='334924c75fea7fbd9ac50d3cf8b2321c8b5978e7';Path(sys.argv[2]).write_bytes(s.encode())
