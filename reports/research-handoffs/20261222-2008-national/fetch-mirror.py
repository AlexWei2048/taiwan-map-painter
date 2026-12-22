from pathlib import Path
import urllib.request as U,urllib.parse as P,hashlib,json,concurrent.futures as C
BASE='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'
jobs=[(k,s,t) for k,s in [('president','2008 12任總統'),('regional','2008立委/區域'),('plains','2008立委/平原'),('mountain','2008立委/山原'),('party','2008立委/不分區政黨')] for t in ['elbase','elcand','elctks','elprof','elpaty']]
def get(x):
 k,s,t=x;u=BASE+P.quote(s+'/'+t+'.csv')
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Island Palette official archive audit'}),timeout=35).read();Path(k+'-'+t+'.csv').write_bytes(b);return [k,t,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,t,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,jobs))
Path('mirror-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('Fetched',sum(bool(i[-1]) for i in r),'/',len(r));print([i[:2]+i[-2:] for i in r if not i[-1]])
