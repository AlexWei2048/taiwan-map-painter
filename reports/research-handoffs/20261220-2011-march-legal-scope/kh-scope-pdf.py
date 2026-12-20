import collections, hashlib, json, pathlib, re, subprocess, sys, xml.etree.ElementTree as ET
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.')
pdf=root/'scope.pdf'; assert hashlib.sha256(pdf.read_bytes()).hexdigest()=='f677ed538f7828f4e8c31e981f3fb39866da8fbb4581329e35171bab03724b9d'
xml=subprocess.check_output(['pdftotext','-bbox-layout',str(pdf),'-'])
pages=ET.fromstring(xml).findall('.//{*}page'); assert len(pages)==14
scope={}
for page,p in enumerate(pages,1):
 if page==1:continue
 ws=[(float(w.get('xMin')),float(w.get('yMin')),w.text or '') for w in p.findall('.//{*}word')]
 a=sorted((y,int(t)) for x,y,t in ws if x<75 and re.fullmatch(r'\d{4}',t))
 b=[(y,re.match(r'([\u3400-\u9fff]{1,5}?里)(?=全里|\d|$)',t)) for x,y,t in ws if 297<=x<307]
 for y,nt in a:
  assert nt not in scope
  scope[nt]={'page':page,'words':[]}
 for y,m in b:
  if not m:continue
  ds=sorted((abs(ya-y),nt) for ya,nt in a)
  assert ds[0][0]<=13 and (len(ds)==1 or ds[1][0]-ds[0][0]>=1), (page,y,m.group(0),ds[:2])
  scope[ds[0][1]]['words'].append(m.group(1))
assert set(scope)==set(range(1,205))
data=json.loads((root/'kh.json').read_text())
official={(u['townNameAsPrinted'],u['villageNameAsPrinted']) for u in data['units']}
records=[]
for nt,x in sorted(scope.items()):
 assert len(x['words'])==1,(nt,x)
 town=next(n for h,n in [(44,'仁武區'),(72,'鳥松區'),(153,'大寮區'),(204,'林園區')] if nt<=h)
 records.append([nt,x['page'],town,x['words'][0]])
out={(x[2],x[3]) for x in records}
assert out==official,(sorted(out-official),sorted(official-out))
print(json.dumps({'stationCount':len(records),'villageKeys':len(out),'mapRenderable':False,'rows':records},ensure_ascii=False,separators=(',',':')))
