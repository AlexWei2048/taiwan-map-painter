from zipfile import ZipFile
from lxml import etree
import re
def read_scope(path):
 with ZipFile(path) as z:x=etree.fromstring(z.read('content.xml'))
 ns={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
 def attrs(n,k,default=None):return n.get('{'+ns['t']+'}'+k,default)
 out={}
 for tab in x.xpath('//t:table',namespaces=ns):
  sheet=attrs(tab,'name');row=0; station=None; end=0; knownType=None; tyEnd=0
  for tr in tab.xpath('t:table-row',namespaces=ns):
   repeat=int(attrs(tr,'number-rows-repeated',1));row+=repeat; a=[]
   for c in tr[:25]:
    value='\n'.join(''.join(t.itertext()) for t in c.xpath('p:p',namespaces=ns)).strip()
    a.extend([(c,value)]*min(20,int(attrs(c,'number-columns-repeated',1))))
    if len(a)>=7:break
   if len(a)<7:continue
   vals=[v for _,v in a]
   if m:=re.fullmatch(r'彰化縣(.+)第(\d{4})投開票所',vals[0]):
    assert repeat==1 and row>end
    town,station=m.groups();assert station not in out
    end=row+int(attrs(a[0][0],'number-rows-spanned',1))-1
    out[station]={'town':town,'sheet':sheet,'stationAnchorOdsRow':row,'generalVillage':vals[3],'generalNeighbors':vals[4],'special':[]}
    knownType=None;tyEnd=0;knownVillage=None;vEnd=0
   if not station or row>end:continue
   if repeat!=1: assert vals[5] and vals[6] and row<=end
   if vals[6]:
    assert vals[6] in ('平地原住民','山地原住民','無'),(station,vals)
    knownType=vals[6];tyEnd=row+int(attrs(a[6][0],'number-rows-spanned',1))-1
   assert knownType and row<=tyEnd,(station,row,vals)
   if vals[5]:
    knownVillage=vals[5];vEnd=row+int(attrs(a[5][0],'number-rows-spanned',1))-1
   village=knownVillage if row<=vEnd else None
   out[station]['special'].append(dict(ballotNote=knownType,scopeVillage=village,rawVillageCell=vals[5] or None,odsRow=row,odsFirstRow=row-repeat+1,rawBallotCell=vals[6] or None))
 return out
if __name__=='__main__':
 from collections import Counter
 a=read_scope('raw/notice.ods')
 print(len(a),Counter(x['ballotNote'] for y in a.values() for x in y['special']))
 print(a.get('0001')); print(a.get('0011'))
