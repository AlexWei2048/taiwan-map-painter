from pathlib import Path
from lxml import html
D={6:[f'{k:02}0' for k in range(1,14)],7:['010','040','050','060','070','110','120'],8:['020','030','080','090','100','130']}
B={6:('T2','03','plains','平地原住民'),7:('T3','02','mountain','山地原住民'),8:('T3','02','mountain','山地原住民')}
def path(k,d,t='000',s='0000'):return f'{k}/10008{d:02d}{t}000{s}.html'
def read(k,d,t='000',s='0000'):
 f=path(k,d,t,s)
 q=(Path('raw')/f.replace('/','_')).read_bytes()
 r=html.fromstring(q.decode('utf-8-sig'))
 title=r.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '南投縣 縣議員選舉' in title and f'第{d}選舉區({B[d][3]})' in title,(f,title)
 assert ('選舉概況' if k=='ST' else '候選人得票數') in title,(f,title)
 return [[x.text_content().strip() for x in tr.xpath('./td')] for tr in r.xpath('//tbody/tr')]
if __name__=='__main__':
 import sys
 for d,ts in D.items():
  bk=B[d][0]
  if sys.argv[1]=='upper': print(path(bk,d))
  for t in ts:
   if sys.argv[1]=='upper':
    print(path('ST',d,t)); print(path(bk,d,t))
   else:
    l=read('ST',d,t)
    assert l[0][0]=='總計' and all(len(s)==6 for s in l)
    for row in l[1:]:
     if int(row[1].replace(',','')):print(path(bk,d,t,row[0]))
