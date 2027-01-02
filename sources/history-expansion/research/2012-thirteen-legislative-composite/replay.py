"""Compose exactly reviewed 2012 source helpers; caller must pin actual base and reviewed output."""
from pathlib import Path
import hashlib,sys,json
root=Path(__file__).resolve().parents[4]
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
assert len(sys.argv)==5,'usage: replay.py input output exact_input_git_blob exact_output_git_blob'
src,out=map(Path,sys.argv[1:3]);assert src.resolve()!=out.resolve(),'use an independent output file';raw=src.read_bytes();assert gh(raw)==sys.argv[3]
groups=[('islands','Islands','islands','d3511019f46a730218a7ef294b51478f10d2b64e','58f5bdfa65b09134f59c2fd1e7dad91e89676647'),('seven','Seven','seven','fbaaffa74909557fb36c793b764929bcabf05261','f58435c230fad446034d16232357f5e848b75927'),('central-three','CentralThree','centralThree','911949e690994f620f149e58311ea5097b18367b','a27deb834687fb9019597df6d42125251d6a18d8')]
s=raw.decode();anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,';assert all(s.count(x)==1 for x in [anchor,line,token]);helpers=[];lines=[];exports=[];counties=set()
for directory,upper,lower,hsha,esha in groups:
 p=root/f'sources/history-expansion/research/2012-{directory}-legislative-four-ballots-source';h=(p/'coverage-helper.txt').read_bytes();e=(p/'evidence.json').read_bytes();assert gh(h)==hsha and gh(e)==esha and h.count(e)==1
 parsed=json.loads(e);assert parsed['year']==2012 and parsed['office']=='legislative' and not counties&set(parsed['counties']);counties.update(parsed['counties'])
 assert 'append'+upper+'2012LegislativeSource' not in s
 helpers.append(h.decode());lines.append(line.replace('islands2020LegislativeSourcePath',lower+'2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','append'+upper+'2012LegislativeSource').replace('===2020','===2012'));exports.append('append'+upper+'2012LegislativeSource,')
assert len(counties)==13
new=s.replace(anchor,''.join(helpers)+anchor,1).replace(line,line+''.join(lines),1).replace(token,token+''.join(exports),1)
assert new.replace(''.join(helpers),'',1).replace(''.join(lines),'',1).replace(token+''.join(exports),token,1)==s
result=gh(new.encode());print('input',gh(raw),'output',result,'counties',len(counties));assert result==sys.argv[4],'unexpected output; no write';out.write_bytes(new.encode())
