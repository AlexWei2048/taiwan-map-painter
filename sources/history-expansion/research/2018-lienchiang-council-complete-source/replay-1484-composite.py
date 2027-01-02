"""Replay the exact reviewed 2018 Lienchiang county council source after the independently verified Kinmen coverage replay."""
from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
assert len(sys.argv)==5,'usage: replay input output input_git_sha output_git_sha'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve()
raw=src.read_bytes();assert sys.argv[3]=='03723b8d48ff7d1b3ffde3e29e1919953be4bdd8' and gh(raw)==sys.argv[3]
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text();assert gh(h.encode())=='de5d1dbd79212dcbed6facd1bdf83d3d1268bd28'
assert gh(Path(__file__).with_name('proof.json').read_bytes())=='e2b94665527bcc9d3c24dde15c09b32875d8a2a1'
a=" const kinmen2018ReplayPath=";assert s.count(a)==1;s=s.replace(a,h+a)
line="  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(kinmen2018CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendKinmen2018CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";extra="  if(office==='council'&&Number(snapshot.year)===2018&&options.councilTown&&services.fetcher&&options.evidence){try{const r=await services.fetcher(lienchiang2018CompleteCouncilSourcePath,{cache:'no-cache'});if(r.ok)options.evidence=appendLienchiang2018CompleteCouncilSource(snapshot,office,options.evidence,options.councilTown,await r.json());}catch{/* preserve prior actual evidence on unavailable source */}}\n";assert s.count(line)==1 and extra not in s;s=s.replace(line,line+extra)
token="const api={appendProvincialLegalQuotaOriginal,appendKinmen2018CompleteCouncilSource,";api="appendLienchiang2018CompleteCouncilSource,";assert s.count(token)==1;s=s.replace(token,token+api)
assert s.replace(h,'').replace(extra,'').replace(token+api,token)==raw.decode()
assert sys.argv[4]=='a0cbe25cb61bad898c3c0ed362e9a41d2b492640' and gh(s.encode())==sys.argv[4], 'output mismatch'
out.write_bytes(s.encode())
