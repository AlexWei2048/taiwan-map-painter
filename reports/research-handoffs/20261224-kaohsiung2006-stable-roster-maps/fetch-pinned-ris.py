import json,urllib.request,pathlib,concurrent.futures,hashlib
p=pathlib.Path('reports/research-handoffs/20261222-2004-legislative-regional/20261224-raw-roster-proof.json')
r=json.load(p.open());pathlib.Path('ris').mkdir(exist_ok=True)
def fetch(row):
 label,url,name,sha,*_=row
 b=urllib.request.urlopen(url,timeout=60).read();assert hashlib.sha256(b).hexdigest()==sha,(label,len(b));pathlib.Path('ris',name).write_bytes(b);return label,len(b)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
 for x in pool.map(fetch,r['sourcePins']):print(x,flush=True)
