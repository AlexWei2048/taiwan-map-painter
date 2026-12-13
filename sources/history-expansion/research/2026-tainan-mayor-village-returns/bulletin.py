from pathlib import Path
import re,pdfplumber
def rows(file):
 result=[]
 with pdfplumber.open(file) as doc:
  for i,p in enumerate(doc.pages,1):
   for tab in p.extract_tables():
    for ri,r in enumerate(tab,1):
     if not r or not r[0]:continue
     k=re.search(r'[臺台]南市(.+?區)第\s*(\d{4})',r[0].replace('\n',''))
     if not k:continue
     assert len(r)==7,(i,ri,r)
     result.append(dict(district=k[1],station=k[2],page=i,row=ri,columns=r))
 return result
if __name__=='__main__':
 import json
 r=rows('notice.pdf');Path('notice-index.json').write_text(json.dumps(r,ensure_ascii=False));print(len(r),len({s['station'] for s in r}))
