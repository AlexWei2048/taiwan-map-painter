from pathlib import Path
import hashlib,sys
gh=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
src,out=map(Path,sys.argv[1:3]);raw=src.read_bytes();assert gh(raw)=='cbe37b06c84f302a841a2ef0a3c7049a6a434c72'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_bytes();assert gh(h)=='37d4330966c2d3f8512d236ad976b92c71358987'
anchor=' const islands2024LegislativeSourcePath=';line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l);token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert all(s.count(a)==1 for a in [anchor,line,token]);newLine=line.replace('islands2020LegislativeSourcePath','newTaipeiCity2012LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendNewTaipeiCity2012LegislativeSource').replace('===2020','===2012');new=s.replace(anchor,h.decode()+anchor).replace(line,line+newLine).replace(token,token+'appendNewTaipeiCity2012LegislativeSource,');assert new.replace(h.decode(),'').replace(newLine,'').replace(token+'appendNewTaipeiCity2012LegislativeSource,',token)==s;assert gh(new.encode())=='aa923a04a5a950f8d0eb3ed1f390ad156082c62a';out.write_bytes(new.encode())
