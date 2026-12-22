import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,csv
from pathlib import Path
from html.parser import HTMLParser
B='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'
def get(x):
 name,url=x
 try:
  b=U.urlopen(U.Request(url,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=40).read();Path(name).write_bytes(b);return [name,url,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [name,url,str(e),0]
def run(jobs,name):
 with C.ThreadPoolExecutor(max_workers=8) as ex:r=list(ex.map(get,jobs))
 Path(name+'.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(name,sum(bool(x[-1]) for x in r),len(r),[x[:2]+x[-2:] for x in r if not x[-1]],flush=True)
h='0da76d11a1f55dded2bbc358b26cd293';base='https://db.cec.gov.tw/static/elections/data/'
run([(t+'.csv',B+P.quote('2005縣市長/'+t+'.csv')) for t in ['elbase','elcand','elctks','elprof','elpaty']]+[('city-profiles.json',base+f'profiles/ELC/C2/00/{h}/C/00_000_00_000_0000.json'),('city-tickets.json',base+f'tickets/ELC/C2/00/{h}/C/00_000_00_000_0000.json')],'first-pins')
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.links={}
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');n=P.unquote(h)
  if t=='a' and '/data/csv/縣市長_2005_' in n:
   area=n.split('_',2)[-1].split('.csv')[0];self.links[area]=P.urljoin('https://www.taiwanvotes.tw/',P.quote(n,safe=':/?=&%'))
p=Parser();p.feed(Path('tv-download.html').read_text())
j=[]
for rr in json.load(open('city-profiles.json')).values():
 for x in rr:
  c=x['prv_code']+x['city_code'];name=x['area_name']
  for k,l in [('tickets','L'),('profiles','L'),('profiles','D')]:j.append((f'{c}-{k}-{l}.json',base+f'{k}/ELC/C2/00/{h}/{l}/{c[:2]}_{c[2:]}_00_000_0000.json'))
  if name in p.links:j.append((f'{c}-tv.csv',p.links[name]))
  else:print('TV missing',c,name)
run(j,'direct-tv-pins')
