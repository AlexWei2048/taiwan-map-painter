from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='8aee8110c7de703185da53f5f64a4d6dbf8b79e9'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','yilanCounty2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendYilanCounty2020LegislativeSource'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendYilanCounty2020LegislativeSource,')
assert gh(s.encode())=='3841e2514b4579cb121eb6adfb299d116d9867a2'
out.write_bytes(s.encode())
