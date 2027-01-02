"""Extract the exact archived CEC CSVs for replay from the prevalidated official byte ranges."""
from pathlib import Path
import struct,zlib
central=Path('central.bin').read_bytes();data=Path('fourballots.bin').read_bytes()
assert len(central)==256168 and len(data)==4975568
start=42282718; kinds={'區域':'regional','平地':'plains','山地':'mountain','不分區':'party'}
i=0;n=0
while i<len(central):
 if central[i:i+4]!=b'PK\x01\x02':break
 a=struct.unpack_from('<4s6H3L5H2L',central,i);nl,el,cl=a[10:13];raw=central[i+46:i+46+nl];i+=46+nl+el+cl
 for enc in ('utf-8','cp950','cp437'):
  try:name=raw.decode(enc);break
  except UnicodeDecodeError:pass
 if '20120114-總統及立委/' not in name or '/old/' in name or not name.endswith('.csv'):continue
 k=next((v for x,v in kinds.items() if x in name),None)
 if not k:continue
 j=a[-1]-start
 if j<0 or j>=len(data):continue
 h=struct.unpack_from('<4s5H3L2H',data,j);assert h[0]==b'PK\x03\x04'
 pos=j+30+h[-2]+h[-1];stored=data[pos:pos+a[8]]
 decoded=zlib.decompress(stored,-15) if a[4]==8 else stored
 assert len(decoded)==a[9] and zlib.crc32(decoded)==a[7]
 stem=name.rsplit('/',1)[-1].removesuffix('.csv');stem=next((v for v in ('elbase','elcand','elctks','elprof','elpaty','elrepm','elretks') if v in stem.lower()),None)
 if not stem:continue
 Path(k+'-'+stem+'.csv').write_bytes(decoded);n+=1
assert n==22,n
