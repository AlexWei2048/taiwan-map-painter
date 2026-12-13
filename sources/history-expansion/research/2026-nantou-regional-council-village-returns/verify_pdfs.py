"""Rebuild the limited exact-date legal scope and winner evidence from the two original notices."""
import sys,subprocess,re,json
from collections import Counter
from pathlib import Path
from hashlib import sha256
from queries import D
p,w=map(Path,sys.argv[1:3])
places={'010':'南投市','020':'埔里鎮','030':'草屯鎮','040':'竹山鎮','050':'集集鎮','060':'名間鄉','070':'鹿谷鄉','080':'中寮鄉','090':'魚池鄉','100':'國姓鄉','110':'水里鄉','120':'信義鄉','130':'仁愛鄉'}
def extract(f,a,b):
 return subprocess.check_output(['pdftotext','-f',str(a),'-l',str(b),'-layout',str(f),'-']).decode()
l=extract(p,9,9)
start=l.index('第1選舉區   南投市')
stop=l.index('第6選舉區   南投縣',start)
region=l[start:stop]
quota={}
for d,t in D.items():
 lines=region.splitlines()
 i=next(i for i,x in enumerate(lines) if f'第{d}選舉區' in x)
 other=lines[i-1:i+2] if d in (3,5) else lines[i:i+1]
 assert all(any(places[z] in a for a in other) for z in t), (d,other)
 nums=re.search(r'選舉區\s*(?:[^\d]+\s+)?(\d{1,2})\s+(\d{1,2})\s+\d,[\d,]+',lines[i])
 assert nums,lines[i]
 seats,women=map(int,nums.groups())
 quota[str(d)]={'townCecIds':t,'officialTownNames':[places[z] for z in t],'seats':seats,'womenReserved':women}
assert [x['seats'] for x in quota.values()]==[10,9,3,5,7]
winning=[]
for i,txt in enumerate(extract(w,20,22).split('\f'),20):
 if i==20:txt=txt[txt.index('南投縣第 21 屆議員選舉當選人名單'):]
 if i==22:txt=txt.split('第 6 選舉區',1)[0]
 for x in txt.splitlines():
  m=re.match(r'\s*(?:第\s*[1-5]\s*選舉區\s+)?(\S+)\s+([男女])\s+\d{2,3}\.\d{2}\.\d{2}\s+(\S+)\s+([\d,]+)\s*$',x)
  if m:
   name,gender,party,v=m.groups()
   winning.append({'name':name,'gender':gender,'recommendation':party,'votes':int(v.replace(',','')),'physicalPage':i})
assert len(winning)==34,len(winning)
idx=0
for d,x in quota.items():
 for r in winning[idx:idx+x['seats']]: r['district']=int(d)
 idx+=x['seats']
out={'legal':{'url':'https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf','noticeId':'1153150253','date':'2026-08-20','physicalPage':9,'sha256':sha256(p.read_bytes()).hexdigest(),'districts':quota},
 'winners':{'url':'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf','noticeId':'1153150417','date':'2026-12-04','physicalPages':[20,21,22],'sha256':sha256(w.read_bytes()).hexdigest(),'rows':winning}}
print(json.dumps(out,ensure_ascii=False,indent=2))
