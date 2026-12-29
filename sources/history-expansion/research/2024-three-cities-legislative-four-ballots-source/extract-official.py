"""Run after saving the two HTTP-range responses described in evidence.json.
No external write or network action; extracts only four observed election kinds.
"""
import struct,zlib
from pathlib import Path
central=Path('central.bin').read_bytes(); raw=Path('fourballots.bin').read_bytes()
assert len(central)==256168 and len(raw)==6512809,(len(central),len(raw))
scope={'區域立委':'regional','不分區政黨':'party','平地立委':'plains','山地立委':'mountain'}
i=0; outCount=0
while central[i:i+4]==b'PK\x01\x02':
 a=struct.unpack_from('<4s6H3L5H2L',central,i);nl,el,cl=a[10:13]
 name=central[i+46:i+46+nl]
 for encoding in ('utf8','cp950','cp437'):
  try:p=name.decode(encoding);break
  except UnicodeDecodeError:pass
 i+=46+nl+el+cl
 if '2024總統立委/' not in p or not p.endswith('.csv'):continue
 k,n=p.split('/')[-2:]
 if k not in scope:continue
 j=a[-1]-90860318;l=struct.unpack_from('<4s5H3L2H',raw,j);assert l[0]==b'PK\x03\x04'
 start=j+30+l[-2]+l[-1]
 data=zlib.decompress(raw[start:start+a[8]],-15);assert len(data)==a[9] and zlib.crc32(data)&0xffffffff==a[7]
 Path(scope[k]+'-'+n).write_bytes(data);outCount+=1
assert outCount==22
