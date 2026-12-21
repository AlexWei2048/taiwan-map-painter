import csv,collections,json,re,hashlib,unicodedata,xml.etree.ElementTree as ET
from pathlib import Path
norm=lambda s:unicodedata.normalize('NFKC',s).strip()
src={
'008':('Nantou','https://web.cec.gov.tw/ntec/article/52386','https://web.cec.gov.tw/api/file/237347d3-8c53-4ca9-92b9-ca26db291fe8.pdf'),
'005':('Miaoli','https://web.cec.gov.tw/mlec/article/25266','https://web.cec.gov.tw/api/file/2320cf8b-a5cc-4600-9a31-9fea75f53a55.pdf')}
h=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def nantou():
 result={}
 for page_num,p in enumerate(ET.parse('Nantou-bbox.xml').getroot().findall('.//{*}page'),1):
  W=[(norm(w.text),float(w.attrib['xMin']),float(w.attrib['xMax']),float(w.attrib['yMin'])) for w in p if w.text]
  starts=sorted((y,t[3:-1]) for t,x,xx,y in W if x<100 and re.fullmatch(r'南投縣[\u3400-\u9fff]{2,4}第',t))
  for j,(y,town) in enumerate(starts):
   end=starts[j+1][0] if j+1<len(starts) else 842
   station=[int(m[1]) for t,x,xx,b in W if x<100 and y<=b<end and (m:=re.fullmatch(r'([0-9]{4})投開票所',t))]
   assert len(station)==1,(page_num,y,station)
   names=[(b,t) for t,x,xx,b in W if 414<x<470 and xx<483 and y-2<=b<end-2 and '所屬村里'!=t]
   assert station[0] not in result
   result[station[0]]=[page_num,town,[t for _,t in sorted(names)]]
 return result
def miaoli():
 result={};town=None
 for page,p in enumerate(Path('Miaoli-roster.txt').read_text().split('\f'),1):
  for line in p.splitlines():
   if (m:=re.search(r'鄉鎮市別[：:]\s*([^\s]+)',line)):town=m[1]
   if (m:=re.match(r'^\s*(\d{1,3})\s+([^\s]+[里村])(?:\s+|$)',norm(line))):
    n=int(m[1]);assert n not in result,(n,page,result.get(n),m[2]); result[n]=[page,town,[m[2]]]
 return result
out={}
for c,(label,notice,pdf) in src.items():
 expected={}
 with open('elbase.csv',encoding='utf-8-sig') as f:
  names={tuple(r[:5]):r[5] for row in csv.reader(f) if (r:=[s.lstrip("'") for s in row])[0:3]==['10',c,'00']}
 with open('elprof.csv',encoding='utf-8-sig') as f:
  for row in csv.reader(f):
   r=[s.lstrip("'") for s in row]
   if r[0:3]!=['10',c,'00'] or r[5]=='0':continue
   n=int(r[5]);assert n not in expected
   expected[n]=(names[tuple(r[:4]+['0000'])],names[tuple(r[:5])])
 R=(nantou if c=='008' else miaoli)()
 exact=[n for n,a in R.items() if (a[1],*a[2])==expected.get(n)]
 changed={n:{'pdf':R[n],'archive':expected[n]} for n in expected.keys()&R.keys() if n not in exact}
 print(c,'expected',len(expected),'parsed',len(R),'exact',len(exact),'missing',sorted(expected.keys()-R.keys()),'additional',sorted(R.keys()-expected.keys()),'different',changed)
 out[c]={'source':notice,'pdf':pdf,'pdfSha256':h(Path(label+'-roster.pdf')),'scopeField':'所屬村里 (not station-address text)','expectedStations':len(expected),'parsedStations':len(R),'exactTownAndVillageStations':len(exact),'verifiedVillages':len(set(expected[n] for n in exact)),'missingParsedStations':sorted(expected.keys()-R.keys()),'additionalParsedStations':sorted(R.keys()-expected.keys()),'differences':changed}
Path('station-roster-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
