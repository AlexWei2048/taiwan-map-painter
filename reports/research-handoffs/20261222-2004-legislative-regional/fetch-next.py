from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,csv
from html.parser import HTMLParser
B='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'
def get(x):
 k,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=40).read();Path(k).write_bytes(b);return [k,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,u,str(e),0]
def run(jobs,name):
 with C.ThreadPoolExecutor(max_workers=8) as ex:r=list(ex.map(get,jobs))
 Path(name+'.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(name,sum(bool(x[-1]) for x in r),len(r),[x[:2]+x[-2:] for x in r if not x[-1]],flush=True)
run([(k+'-'+t+'.csv',B+P.quote('2004第6屆立法委員/'+s+'/'+t+'.csv')) for k,s in [('regional','區域'),('plains','平原'),('mountain','山原')] for t in ['elbase','elcand','elctks','elprof','elpaty']],'legislative-csv-pins')
cs=[(r[0].lstrip("'"),r[1].lstrip("'")) for r in csv.reader(open('president-elbase.csv',encoding='utf-8-sig')) if [x.lstrip("'") for x in r[2:5]]==['00','000','0000'] and r[0].lstrip("'")!='00']
jobs=[]
for k,sub,t,h,levels in [('president','P0','00','38b0ef91b5866696f58891ecf69cb3c7',[('tickets','L'),('profiles','L'),('profiles','D')]),('regional','L0','L1','d36526e5df9fd2ca60c91b0efba2cbf9',[('tickets','L'),('profiles','L'),('profiles','D')]),('plains','L0','L2','0785302f1e375c47d4ddbd62bd1d831e',[('tickets','D'),('profiles','D')]),('mountain','L0','L3','ed7721ed86500ebd96e617590cfb738e',[('tickets','D'),('profiles','D')])]:
 for p,c in cs:
  for kind,l in levels:jobs.append((f'{k}-{p+c}-{kind}-{l}.json',f'https://db.cec.gov.tw/static/elections/data/{kind}/ELC/{sub}/{t}/{h}/{l}/{p}_{c}_00_000_0000.json'))
run(jobs,'direct-pins')
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.links=[]
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');n=P.unquote(h)
  if t=='a' and '/data/csv/' in n and '_2004_' in n:
   typ,_,area=n.split('/data/csv/')[-1].split('_',2);area=area.split('.csv')[0]
   typ={'總統':'president','區域立委':'regional','平地原住民立委':'plains','山地原住民立委':'mountain'}.get(typ)
   if typ:self.links.append((typ+'-tv-'+area+'.csv',P.urljoin('https://www.taiwanvotes.tw/',P.quote(n,safe=':/?=&%'))))
p=Parser();p.feed(Path('tv-download.html').read_text());run(p.links,'tv-pins')
