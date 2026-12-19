from zipfile import ZipFile
from lxml import etree
import re
N={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
T='{'+N['t']+'}'
def rows(file):
 with ZipFile(file) as z:doc=etree.fromstring(z.read('content.xml'))
 table,=doc.xpath('//t:table',namespaces=N)
 result=[];current=None;physical=0
 for i, row in enumerate(table.xpath('t:table-row',namespaces=N),1):
  physical+=int(row.get(T+'number-rows-repeated','1'))
  cells=[]
  for cell in row[:12]:
   value='\n'.join(''.join(s.itertext()) for s in cell.xpath('p:p',namespaces=N))
   cells.extend([value]*min(int(cell.get(T+'number-columns-repeated','1')),10))
   if len(cells)>=10:break
  cells=(cells+['']*10)[:10]
  m=re.fullmatch(r'高雄市(.+?區)第(\d{4})投開票所',re.sub(r'\s+','',cells[0]))
  if m:
   current=dict(district=m[1],station=m[2],row=i,expandedRow=physical,columns=cells,subrows=[])
   result.append(current)
  elif current and not any(cells[:5]) and any(cells[5:10]):
   current['subrows'].append(dict(row=i,expandedRow=physical,columns=cells))
 return result
