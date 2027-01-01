from pathlib import Path
import sys,hashlib
# Deterministic independent expected base; strict scope anchors and exact output.
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]); out=Path(sys.argv[2])
raw=src.read_bytes()
assert gh(raw)=='8b56f64fd4032739ed14b71324e8510309509c1f'
s=raw.decode(); h=Path(__file__).with_name('coverage-helper.txt').read_text()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','chiayiCity2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendChiayiCity2020LegislativeSource'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendChiayiCity2020LegislativeSource,')
assert gh(s.encode())=='0d2bb4335b4b9a6768d88d0e4756b65996760db3'
out.write_bytes(s.encode())
