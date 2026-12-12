from lxml import etree
from zipfile import ZipFile
import re
towns={'中正區':(1,1,'中正区'),'七堵區':(2,7,'七堵区'),'暖暖區':(3,6,'暖暖区'),'仁愛區':(4,3,'仁爱区'),'中山區':(5,4,'中山区'),'安樂區':(6,5,'安乐区'),'信義區':(7,2,'信义区')}
def roster():
 t=etree.fromstring(ZipFile('scope.ods').read('content.xml'))
 out={}
 for r in t.xpath('//*[local-name()="table-row"]'):
  if not len(r): continue
  m=re.fullmatch(r'基隆市(.+區)第([0-9]{4})投開票所',''.join(r[0].itertext()).strip())
  if m:
   town,num=m.groups()
   assert num not in out
   out[num]=town
 assert set(out)=={f'{i:04d}' for i in range(1,289)}
 return out
def queries():
 for town,(code,district,_) in towns.items():
  for kind,d in [('T1',district),('T2',8),('T3',9)]:
   yield ('ST',d,code,'0000')
   yield (kind,d,code,'0000')
 for kind,d in [(kind,d) for d in range(1,10) for kind in [('T1' if d<8 else 'T2' if d==8 else 'T3')]]:
  yield (kind,d,0,'0000')
 for num,town in roster().items():
  code,district,_=towns[town]
  for kind,d in [('T1',district),('T2',8),('T3',9)]:
   yield (kind,d,code,num)
def path(k,d,t,p):
 return f'{k}/10017{d:02d}{t*10:03d}000{p}.html'
if __name__=='__main__':
 for k,d,t,p in queries():
  print(path(k,d,t,p))
