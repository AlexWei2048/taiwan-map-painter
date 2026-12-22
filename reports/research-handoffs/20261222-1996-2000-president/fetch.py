import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
from pathlib import Path
from html.parser import HTMLParser
B='https://db.cec.gov.tw/static/elections/data/'
def get(x):
 k,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=35).read();Path(k).write_bytes(b);return [k,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,u,str(e),0]
def run(jobs,name):
 with C.ThreadPoolExecutor(max_workers=8) as ex:r=list(ex.map(get,jobs))
 Path(name+'.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(name,sum(bool(x[-1]) for x in r),len(r),[x[:2]+x[-2:] for x in r if not x[-1]],flush=True)
themes={'2000':'bc69efc4ab84479137e749aac2078116','1996':'c818e628012243a0ea7eb3c3c3b81565'}
run([(y+'-city-'+k+'.json',B+f'{k}/ELC/P0/00/{h}/C/00_000_00_000_0000.json') for y,h in themes.items() for k in ['profiles','tickets']]+[(f'A{y}00{n}.PDF',f'https://vote.nccu.edu.tw/cec/A{y}00{n}.PDF') for y in themes for n in ['3','5']],'first')
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.links=[]
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');n=P.unquote(h)
  if t=='a' and '/data/csv/總統_' in n:
   typ,y,area=n.split('/data/csv/')[-1].split('_',2);area=area.split('.csv')[0]
   if y in themes:self.links.append((y+'-tv-'+area+'.csv',P.urljoin('https://www.taiwanvotes.tw/',P.quote(n,safe=':/?=&%'))))
p=Parser();p.feed(Path('tv-download.html').read_text())
j=[]
for y,h in themes.items():
 for rr in json.load(open(y+'-city-profiles.json')).values():
  for x in rr:
   c=x['prv_code']+x['city_code'];name=x['area_name']
   for k,l in [('tickets','L'),('profiles','L'),('profiles','D')]:j.append((f'{y}-{c}-{k}-{l}.json',B+f'{k}/ELC/P0/00/{h}/{l}/{c[:2]}_{c[2:]}_00_000_0000.json'))
run(j+p.links,'direct-tv-pins')
