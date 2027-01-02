from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='3b1502d21f305aebf6b3dd2ec004a903efe65fc5'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
assert gh(h.encode())=='ce57e7b7cd30a47afbf808d1d24641fb41b273d6'
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','kaohsiungCity2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendKaohsiungCity2020LegislativeSource'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendKaohsiungCity2020LegislativeSource,')
assert s.replace(h,'').replace(line.replace('islands2020LegislativeSourcePath','kaohsiungCity2020LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendKaohsiungCity2020LegislativeSource'),'').replace(token+'appendKaohsiungCity2020LegislativeSource,',token)==raw.decode();assert gh(s.encode())=='5a2881cbaffe3baf2b853d953cc55c2b9a6399fc'
out.write_bytes(s.encode())
