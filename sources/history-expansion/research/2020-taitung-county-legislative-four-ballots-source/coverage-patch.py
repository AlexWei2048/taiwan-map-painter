from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]); out=Path(sys.argv[2]); raw=src.read_bytes()
assert gh(raw)=='c0f38fb394b4ed3fc99d9fdaabe670c84e9459fe'
s=raw.decode(); h=Path(__file__).with_name('coverage-helper.txt').read_text()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','taitungCounty2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaitungCounty2020LegislativeSource'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendTaitungCounty2020LegislativeSource,')
assert gh(s.encode())=='ee7e60d8a13bd9131eacb82ef6148cd747daa18b'
out.write_bytes(s.encode())
