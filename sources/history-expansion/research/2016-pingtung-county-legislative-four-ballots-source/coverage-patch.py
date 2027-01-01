from pathlib import Path
import sys,hashlib
gh=lambda t:hashlib.sha1(b'blob '+str(len(t)).encode()+b'\0'+t).hexdigest()
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
assert gh(raw)=='20f238944828bd95d91a2694118513af001bfbda'
s=raw.decode();h=Path(__file__).with_name('coverage-helper.txt').read_text()
anchor=' const islands2024LegislativeSourcePath='
assert s.count(anchor)==1
s=s.replace(anchor,h+anchor)
line=next(l for l in s.splitlines(True) if 'options.evidence=appendIslands2020LegislativeSource' in l)
assert s.count(line)==1
s=s.replace(line,line+line.replace('islands2020LegislativeSourcePath','pingtungCounty2016LegislativeSourcePath').replace('appendIslands2020LegislativeSource','appendPingtungCounty2016LegislativeSource').replace('===2020','===2016'))
token='const api={appendProvincialLegalQuotaOriginal,appendIslands2020LegislativeSource,'
assert s.count(token)==1
s=s.replace(token,token+'appendPingtungCounty2016LegislativeSource,')
assert gh(s.encode())=='5dde06108b5742ebbf832aa242367d2c783d000a'
out.write_bytes(s.encode())
