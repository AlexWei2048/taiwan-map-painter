from pathlib import Path
from collections import defaultdict
import json,re,pdfplumber
def cleaned(s):return re.sub(r'\s+','',s or '')
def parse_pdf(file):
 a=defaultdict(list); orphans=[]
 with pdfplumber.open(file) as doc:
  for i,p in enumerate(doc.pages,1):
   for tab in p.extract_tables():
    current=None; tag=None
    for ri,z in enumerate(tab,1):
     if len(z)!=8:continue
     cell=[cleaned(v) for v in z]
     m=re.search(r'[臺台]北市(.+?區)第(\d{4})投開票所',cell[0])
     if m: current=m[2]; tag=None;town=m[1]
     if cell[5] in ('平地/山地原住民','平地原住民','山地原住民'):tag=cell[5]
     if cell[6].endswith('里') and cell[6]!='原住民所屬村里' and cell[7]:
      if not current or not tag:orphans.append(dict(page=i,row=ri,raw=z));continue
      a[current].append(dict(page=i,tableRow=ri,town=town,ballotTag=tag,villageRaw=z[6],neighborRaw=z[7]))
 return dict(a),orphans
if __name__=='__main__':
 a,o=parse_pdf('amendment.pdf');print(len(a),sum(map(len,a.values())),len(o));print(o[:4]);print({s:a.get(s) for s in ('0350','0357','0360','0364','0048')});Path('amendment-index.json').write_text(json.dumps({'stations':a,'orphans':o},ensure_ascii=False))
