import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json
from pathlib import Path
base='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'+P.quote('2004   11任總統')+'/'
# actual archive directory is 2004 + 3 spaces, from existing formal source.
j=[(f+'-mirror.csv',base+f+'.csv')for f in ['elbase','elcand','elctks','elprof','elpaty']]
j += [('nccu2004.csv','https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/'+P.quote('總統/第11任總統選舉.csv',safe='/')),('formal.json','https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3ae16237ad085e0499cb739c56309b6b92c4f67e/assets/history-president-2004.json')]
for x in json.load(open('city-profiles.json'))['00_000_00_000_0000']:
 c=x['prv_code']+x['city_code'];n=x['area_name'];j.append((f'{c}-tv.csv','https://www.taiwanvotes.tw/data/csv/'+P.quote('總統_2004_'+n+'.csv')))
def get(x):
 k,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=45).read();Path(k).write_bytes(b);return [k,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=10)as ex:r=list(ex.map(get,j))
Path('mirror-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1])for x in r),len(r),'fail',[(x[0],x[2])for x in r if not x[-1]])
