"""Replay the exact reviewed 2018 Kinmen county council source onto current production coverage; no raw-data mutation."""
from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
assert len(sys.argv)==5,'usage: replay input output input_git_sha output_git_sha'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve()
raw=src.read_bytes();assert sys.argv[3]=='402956d2adc97b8611ccc4473ccfd9a389253136' and gh(raw)==sys.argv[3]
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='3044bdfaffff7710f4b38c54ca752b40122d2d2a'
assert gh(Path(__file__).with_name('proof.json').read_bytes())=='540881a73351e8f72a80738d78e4c52270d536da'
a=" const kinmen2018ReplayPath=";assert s.count(a)==1;s=s.replace(a,h+a)
line="  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher){try{const [p,q]=await Promise.all([kinmen2018ReplayPath,kinmen2018DirectReplayPath].map(path=>services.fetcher(path,{cache:'no-cache'})));if(p.ok&&q.ok)options.evidence=appendKinmen2018Replay(snapshot,office,options.evidence,options.councilTown,await p.json(),await q.json());}catch{/* missing or contradictory evidence never promotes */}}\n";extra="  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(kinmen2018CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendKinmen2018CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n"
assert s.count(line)==1 and extra not in s;s=s.replace(line,line+extra)
token="const api={appendProvincialLegalQuotaOriginal,";assert s.count(token)==1;s=s.replace(token,token+'appendKinmen2018CompleteCouncilSource,')
assert s.replace(h,'').replace(extra,'').replace(token+'appendKinmen2018CompleteCouncilSource,',token)==raw.decode()
assert sys.argv[4]=='03723b8d48ff7d1b3ffde3e29e1919953be4bdd8' and gh(s.encode())==sys.argv[4], 'output mismatch'
out.write_bytes(s.encode())
