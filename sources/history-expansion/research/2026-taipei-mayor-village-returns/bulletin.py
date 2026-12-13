import re,json,pdfplumber
from pathlib import Path
def rows(path):
 out=[]
 with pdfplumber.open(path) as doc:
  for i,p in enumerate(doc.pages,1):
   for tab in p.extract_tables():
    for r in tab:
     if not r or not r[0]:continue
     k=re.search(r'[臺台]北市(.+?區)第\s*(\d{4})',r[0].replace('\n',''))
     if not k:continue
     out.append(dict(district=k[1],station=k[2],page=i,columns=r))
 return out
if __name__=='__main__':
 for file in ('notice.pdf','amend1.pdf','amend2.pdf'):
  if not Path(file).exists():continue
  r=rows(file); Path(file+'.json').write_text(json.dumps(r,ensure_ascii=False))
  print(file,len(r),r[:1])
