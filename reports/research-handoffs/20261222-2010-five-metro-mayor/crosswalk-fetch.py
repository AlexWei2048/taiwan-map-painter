from urllib.request import urlopen,Request
import concurrent.futures, pathlib,hashlib,json
ids={'65000':'7f5f218e-53f0-464c-b648-019a6f7d2018','66000':'e257354b-782e-4981-810d-7256c26e3d80','67000':'8eb1a621-aeaa-43e2-bdcc-d9b902f5fa34','64000':'8968abc9-5dd0-4ed8-95e3-870b5acfd281'}
def fetch(t):
 c,id=t; url=f'https://www.ris.gov.tw/documents/data/8/4/{id}.pdf'
 b=urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
 assert b[:4]==b'%PDF'
 pathlib.Path(f'{c}-merger-crosswalk.pdf').write_bytes(b)
 return (c,{'url':url,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b)})
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as e: out=dict(e.map(fetch,ids.items()))
pathlib.Path('merger-crosswalk-index.json').write_text(json.dumps(out,indent=2))
print(out)
