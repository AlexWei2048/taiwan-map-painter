from pathlib import Path
from lxml import html
T={1:'010',2:'010',3:'020',4:'020',5:'030'}
def path(k,d,t,s='0000'): return f'{k}/10018{d:02d}{t}000{s}.html'
def read(k,d,t,s='0000'):
 f=Path('raw')/path(k,d,t,s).replace('/','_')
 h=html.fromstring(f.read_text(encoding='utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '新竹市 市議員選舉' in title and f'第{d}選舉區' in title,(f,title)
 return f, title, [[x.text_content().strip() for x in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
if __name__=='__main__':
 seen=set()
 for d,t in T.items():
  print(path('T1',d,t))
  print(path('T1',d,'000'))
  fi,title,rs=read('ST',d,t)
  assert rs[0][0]=='總計'
  for r in rs[1:]:
   s=r[0]; assert len(s)==4 and s not in seen;seen.add(s)
   print(path('T1',d,t,s))
 assert seen=={f'{i:04d}' for i in range(1,360)},len(seen)
