import pdfplumber,re
def rows(file):
 matches=[]
 with pdfplumber.open(file) as doc:
  for i,page in enumerate(doc.pages,1):
   for tab in page.extract_tables():
    for j,r in enumerate(tab,1):
     if len(r)==8 and re.fullmatch(r'\d{4}',r[1] or ''):
      matches.append(dict(district=r[0],station=r[1],page=i,row=j,columns=r))
 return matches
def amendments(file):
 matches=[]
 with pdfplumber.open(file) as doc:
  for i,page in enumerate(doc.pages,1):
   for tab in page.extract_tables():
    current=None
    for j,r in enumerate(tab,1):
     if len(r)!=6:continue
     if re.fullmatch(r'\d{4}',r[0] or ''):current=r[0]
     if current and r[1] in ('變更前','變更後'):
      matches.append(dict(file=file,station=current,page=i,row=j,rawChangeType=r[1],name=r[2],address=r[3],generalScope=r[4],specialScope=r[5]))
 return matches
if __name__=='__main__':
 from pathlib import Path
 import json
 allRows=rows('notice.pdf');a=sum([amendments(f'amend{k}.pdf') for k in range(1,4)],[])
 Path('pdf-index.json').write_text(json.dumps([allRows,a],ensure_ascii=False))
 print(len(allRows),len(a),[r for r in a if r['rawChangeType']=='變更後' and r['generalScope']])
