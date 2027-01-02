from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='cbe37b06c84f302a841a2ef0a3c7049a6a434c72'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
assert gh(h.encode())=='61a2dd716d63662cf08fff8ecee07d6a64dea991'
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','taipeiCity2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaipeiCity2020LegislativeSource'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendTaipeiCity2020LegislativeSource,')
assert s.replace(h,'').replace(line.replace('islands2020LegislativeSourcePath','taipeiCity2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaipeiCity2020LegislativeSource'),'').replace(token+'appendTaipeiCity2020LegislativeSource,',token)==raw.decode();assert gh(s.encode())=='1e39ed37d2c00862a7776470f8d69a0528d20b8f'
out.write_bytes(s.encode())
