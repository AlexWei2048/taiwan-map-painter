from pathlib import Path
from lxml import html
import csv,json,gzip
D={1:['010'],2:['070'],3:['080'],4:['050'],5:['060'],6:['030','130'],7:['020'],8:['100'],9:['040'],10:['090'],11:['110'],12:['120']}
def j(f):
 b=Path(f).read_bytes()
 return json.loads(gzip.decompress(b) if f.endswith('.gz') else b)
def pname(t):return t.translate(str.maketrans('區園壢楊蘆龜龍鎮觀復興','区园坜杨芦龟龙镇观复兴'))
def num(t):return int(t.replace(',',''))
def file(k,d,t='000',sid='0000'):return f'{k}/68000{d:02}{t}000{sid}.html'
def read(k,d,t='000',sid='0000'):
 p=file(k,d,t,sid).replace('/','_');b=Path('raw',p).read_bytes();h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert f'桃園市 直轄市議員選舉 第{d}選舉區' in title and ('選舉概況' if k=='ST' else '候選人得票數') in title,(p,title)
 return p,title,b,[[c.text_content().strip() for c in r.xpath('./td')] for r in h.xpath('//tbody/tr')]
def votes(a):
 assert all(len(r)==7 for r in a)
 z={r[1]:dict(name=r[2],gender=r[3],votes=num(r[4]),party=r[6],mark=r[0]) for r in a}
 assert len(z)==len(a)
 return z
