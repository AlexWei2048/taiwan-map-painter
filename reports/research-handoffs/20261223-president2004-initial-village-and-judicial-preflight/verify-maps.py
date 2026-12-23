import json,hashlib,urllib.request as U,urllib.parse as P,concurrent.futures as C
from pathlib import Path
d=json.load(open('candidate-maps.json'))
b='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3ae16237ad085e0499cb739c56309b6b92c4f67e/'
def get(z):
 c,x=z
 if not x['count']:return [c,0,0]
 r=U.urlopen(U.Request(b+P.quote(x['file'],safe='/'),headers={'User-Agent':'Mozilla/5.0'}),timeout=70).read();h=hashlib.sha256(r).hexdigest();assert h==x['renderSHA256'],(c,h,x['renderSHA256'])
 Path(f'{c}-reference-geo.json').write_bytes(r);g={r['id']:r for r in json.loads(r)};bad=[]
 for k,m in x['refs'].items():
  f=g.get(m['mapId']);expected=(m['name'],m['townOfficial'],m['townCode'])
  if not f or (f['nameOfficial'],f['townOfficial'],f['townId'])!=expected or not f.get('d','').endswith('Z'):bad.append((k,m,{}if not f else [f['nameOfficial'],f['townOfficial'],f['townId']]))
 return [c,x['count'],len(bad),bad]
with C.ThreadPoolExecutor(max_workers=8)as ex:a=list(ex.map(get,d['county'].items()))
print('maps',sum(r[1]for r in a),'failed',sum(r[2]for r in a),[r for r in a if r[2]])
Path('map-verification.json').write_text(json.dumps(a,ensure_ascii=False,separators=(',',':')))
