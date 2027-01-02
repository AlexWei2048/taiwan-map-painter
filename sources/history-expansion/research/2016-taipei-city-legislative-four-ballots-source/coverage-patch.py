from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='3b1502d21f305aebf6b3dd2ec004a903efe65fc5'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
assert gh(h.encode())=='290bf3e94db1914672de63f2c9c3c71e172979a5'
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','taipeiCity2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaipeiCity2016LegislativeSource').replace('===2020','===2016'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendTaipeiCity2016LegislativeSource,')
assert s.replace(h,'').replace(line.replace('islands2020LegislativeSourcePath','taipeiCity2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendTaipeiCity2016LegislativeSource').replace('===2020','===2016'),'').replace(token+'appendTaipeiCity2016LegislativeSource,',token)==raw.decode();assert gh(s.encode())=='8b680fb6c58b4928a662cdd92561ec849d72094f'
out.write_bytes(s.encode())
