from pathlib import Path
import hashlib,sys
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
src,out=map(Path,sys.argv[1:3]);raw=src.read_bytes();assert gh(raw)=='637adf02cf1f0c6a431e5af1473c8272fb047ae7'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_bytes();assert gh(h)=='5f769f63499d2ac4145fcdd9757a3e37c8a4dccb'
anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert all(s.count(a)==1 for a in [anchor,line,token]);newLine=line.replace('islands2020LegislativeSourcePath','tainanCity2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTainanCity2012LegislativeSource').replace('===2020','===2012');new=s.replace(anchor,h.decode()+anchor).replace(line,line+newLine).replace(token,token+'appendTainanCity2012LegislativeSource,');assert new.replace(h.decode(),'').replace(newLine,'').replace(token+'appendTainanCity2012LegislativeSource,',token)==s;assert gh(new.encode())=='30686279e34c1789d275f02c5dc79f9c3b90e5b0';out.write_bytes(new.encode())
