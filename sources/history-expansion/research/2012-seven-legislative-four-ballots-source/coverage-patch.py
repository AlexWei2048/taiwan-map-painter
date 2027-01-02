from pathlib import Path
import sys,hashlib
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
src,out=map(Path,sys.argv[1:3]);raw=src.read_bytes();assert gh(raw)=='637adf02cf1f0c6a431e5af1473c8272fb047ae7'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_bytes();assert gh(h)=='fbaaffa74909557fb36c793b764929bcabf05261'
anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert all(s.count(a)==1 for a in [anchor,line,token]);newLine=line.replace('islands2020LegislativeSourcePath','seven2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendSeven2012LegislativeSource').replace('===2020','===2012');new=s.replace(anchor,h.decode()+anchor).replace(line,line+newLine).replace(token,token+'appendSeven2012LegislativeSource,');assert new.replace(h.decode(),'').replace(newLine,'').replace(token+'appendSeven2012LegislativeSource,',token)==s;assert gh(new.encode())=='cdb589bd25d07cb355a2db677ae438cd8c50fc75';out.write_bytes(new.encode())
