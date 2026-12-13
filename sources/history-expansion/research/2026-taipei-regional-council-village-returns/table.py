from pathlib import Path
from lxml import html
import csv,json,gzip
D={1:['110','120'],2:['090','100'],3:['010','020'],4:['040','060'],5:['050','070'],6:['030','080']}
def j(f):
 b=Path(f).read_bytes()
 return json.loads(gzip.decompress(b) if f.endswith('.gz') else b)
def pname(t):return t.translate(str.maketrans('區義萬內華','区义万内华'))
def num(t):return int(t.replace(',',''))
def file(k,d,t='000',sid='0000'):return f'{k}/63000{d:02}{t}000{sid}.html'
def read(k,d,t='000',sid='0000'):
 p=file(k,d,t,sid).replace('/','_');b=Path('raw',p).read_bytes();h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert f'臺北市 直轄市議員選舉 第{d}選舉區' in title and ('選舉概況' if k=='ST' else '候選人得票數') in title,(p,title)
 return p,title,b,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(a):
 assert all(len(r)==7 for r in a)
 z={r[1]:dict(name=r[2],gender=r[3],votes=num(r[4]),party=r[6],mark=r[0]) for r in a}
 assert len(z)==len(a)
 return z
