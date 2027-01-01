from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='eae87027bf7e8d954c4736fb4a46e833e77f5e44'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','yunlinCounty2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendYunlinCounty2016LegislativeSource').replace('===2020','===2016'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendYunlinCounty2016LegislativeSource,')
assert gh(s.encode())=='386d2915e622b69e2af323cdfeb920a42f470d25'
out.write_bytes(s.encode())
