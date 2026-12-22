import csv,zipfile,xml.etree.ElementTree as E,re,json,hashlib,collections as C
from pathlib import Path
N={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','p':'urn:oasis:names:tc:opendocument:xmlns:text:1.0','o':'urn:oasis:names:tc:opendocument:xmlns:office:1.0'}
def tab_rows(tab):
 for row in tab.findall('t:table-row',N):
  r=[]
  for a in row:
   text=''.join(a.itertext()).strip();v=a.attrib.get('{'+N['o']+'}value',text);rep=int(a.attrib.get('{'+N['t']+'}number-columns-repeated',1));r +=[v]*min(rep,60)
  yield r
def csvrows(folder,f):
 return [[v.lstrip("'") for v in r] for r in csv.reader(open('../'+folder+'/'+f+'.csv',encoding='utf-8-sig')) if r[0].strip("'")=='10' and r[1].strip("'")=='009']
results={}
for office,folder in [('council','縣市區域議員'),('township','縣市鄉鎮市長')]:
 names={(r[2],r[3],r[4]):r[5] for r in csvrows(folder,'elbase')}
 expected={}
 V=C.defaultdict(dict)
 for r in csvrows(folder,'elctks'):
  if int(r[5]): V[tuple(r[:6])][int(r[6])]=int(r[7])
 for r in csvrows(folder,'elprof'):
  k=tuple(r[:6]);s=int(r[5])
  if s: 
   assert s not in expected
   expected[s]=(names[(r[2],r[3],r[4])], [V[k][i] for i in sorted(V[k])]+[int(r[i]) for i in (9,8,6,7)])
 found={};diff=[]
 root=E.fromstring(zipfile.ZipFile(office+'.ods').read('content.xml'))
 for tab in root.findall('.//t:table',N):
  rows=list(tab_rows(tab));head=rows[2];n=0
  while 3+n<len(head) and re.match(r'\d+',head[3+n]):n+=1
  assert n and [int(re.match(r'\d+',head[3+i])[0]) for i in range(n)]==list(range(1,n+1))
  for row in rows:
   if len(row)<n+10 or not row[2].isdigit():continue
   station=int(row[2]);name=row[1]
   values=[int(float(x)) for x in row[3:3+n]]+[int(float(row[3+n+i])) for i in (6,2,0,1)]
   assert station not in found
   found[station]=(name,values)
   if expected.get(station)!=(name,values):diff.append([station,expected.get(station),[name,values]])
 report=dict(source='county ODS direct official station evidence',sha256=hashlib.sha256(Path(office+'.ods').read_bytes()).hexdigest(),expected=len(expected),found=len(found),exact=sum(found[k]==v for k,v in expected.items() if k in found),missing=sorted(set(expected)-set(found)),extra=sorted(set(found)-set(expected)),differences=diff)
 print(office,report['expected'],report['found'],report['exact'],'missing',report['missing'],'extra',report['extra'],'diff',diff[:4],flush=True)
 results[office]=report
Path('ods-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
