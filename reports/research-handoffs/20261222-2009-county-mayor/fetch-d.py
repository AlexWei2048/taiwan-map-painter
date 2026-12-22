from urllib.request import urlopen,Request
from pathlib import Path
import json,hashlib,concurrent.futures
codes=[r['prv_code']+r['city_code'] for arr in json.load(open('city-profiles.json')).values() for r in arr]
def get(c):
 u=f'https://db.cec.gov.tw/static/elections/data/profiles/ELC/C2/00/ca9356e2d1cdde43ef4f7115f4898bf5/D/{c[:2]}_{c[2:]}_00_000_0000.json'
 try:
  b=urlopen(Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=35).read();json.loads(b);Path(c+'-town-profiles.json').write_bytes(b);return c,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,u,str(e),0
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(get,codes))
Path('town-source-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r))
