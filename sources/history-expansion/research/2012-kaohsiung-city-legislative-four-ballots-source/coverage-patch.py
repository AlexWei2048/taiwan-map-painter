from pathlib import Path
import hashlib,sys
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
src,out=map(Path,sys.argv[1:3]);raw=src.read_bytes();assert gh(raw)=='cbe37b06c84f302a841a2ef0a3c7049a6a434c72'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_bytes();assert gh(h)=='b268c6afc39d50f062af7949728a0e97616d55be'
anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert all(s.count(a)==1 for a in [anchor,line,token]);newLine=line.replace('islands2020LegislativeSourcePath','kaohsiungCity2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendKaohsiungCity2012LegislativeSource').replace('===2020','===2012');new=s.replace(anchor,h.decode()+anchor).replace(line,line+newLine).replace(token,token+'appendKaohsiungCity2012LegislativeSource,');assert new.replace(h.decode(),'').replace(newLine,'').replace(token+'appendKaohsiungCity2012LegislativeSource,',token)==s;assert gh(new.encode())=='1c82ca915fb9c5ba977f55ee88e338ee5ab83f36';out.write_bytes(new.encode())
