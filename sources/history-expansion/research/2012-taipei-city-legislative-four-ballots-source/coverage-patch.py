from pathlib import Path
import hashlib,sys
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
src,out=map(Path,sys.argv[1:3]);raw=src.read_bytes();assert gh(raw)=='cbe37b06c84f302a841a2ef0a3c7049a6a434c72'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_bytes();assert gh(h)=='0db14ed1a0ffb6aeba3f647e2d5dc1cd7acbcccf'
anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert all(s.count(a)==1 for a in [anchor,line,token]);newLine=line.replace('islands2020LegislativeSourcePath','taipeiCity2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaipeiCity2012LegislativeSource').replace('===2020','===2012');new=s.replace(anchor,h.decode()+anchor).replace(line,line+newLine).replace(token,token+'appendTaipeiCity2012LegislativeSource,');assert new.replace(h.decode(),'').replace(newLine,'').replace(token+'appendTaipeiCity2012LegislativeSource,',token)==s;assert gh(new.encode())=='e35d7d7b836bd0ea2ac6702e5581bace4147ccca';out.write_bytes(new.encode())
