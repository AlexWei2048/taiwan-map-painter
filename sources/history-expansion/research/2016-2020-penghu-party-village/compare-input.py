from pathlib import Path
import re,csv,collections,json
towns={'馬公市':'010','湖西鄉':'020','白沙鄉':'030','西嶼鄉':'040','望安鄉':'050','七美鄉':'060'}
for y in (2016,2020):
 def read(n): return csv.reader(open(f'{y}-{n}.csv',encoding='utf-8-sig'))
 def grab(n):
  d={}
  for r in read(n):
   if r[:2]!=['10','016']: continue
   k=tuple(r[:7 if n=='elctks' else 6]); assert k not in d
   d[k]=r
  return d
 p=grab('elprof');v=grab('elctks')
 print(y,len(p),len(v),'station',sum(k[-1] not in ('0','0000') for k in p),'settlement',sum(k[4]!='0000' and k[-1] in ('0','0000') for k in p),'parents',[k for k in p if k[4]=='0000' and k[-1] in ('0','0000')]);print(next(x for x in p.values() if x[3]=='000'))
 print('cand',len(list(read('elcand'))))
 if y==2016:
  cur=None; stations={}; parents={}; print_diff=[]
  for page,txt in enumerate(open('party.txt').read().split('\f'),1):
   for line in txt.splitlines():
    m=re.match(r'^\s*(\S+)\s+(0\d{3})\s+((?:[\d,]+\s+){25}\d+\.\d+)\s*$',line)
    if m:
     name,num,raw=m.groups(); vals=list(map(int,raw.replace(',','').split()[:-1]))
     cand=[x for k,x in p.items() if k[-1]==str(int(num))]
     assert len(cand)==1,(num,cand)
     r=cand[0]; k=tuple(r[:6]); digital=[int(v[k+(str(n),)][7]) for n in range(1,19)]+list(map(int,r[6:9]))+[int(r[9])]
     paper=vals[:21]+[vals[24]]
     if digital!=paper: print_diff.append([num,name,paper,digital])
     stations[num]=[page,cur,name,k,paper]
     continue
    m=re.match(r'^\s*(總\s*計|馬公市|湖西鄉|白沙鄉|西嶼鄉|望安鄉|七美鄉)\s+((?:[\d,]+\s+){25}\d+\.\d+)\s*$',line)
    if m:
     nm,rs=m.groups();cur=towns.get(nm); vals=list(map(int,rs.replace(',','').split()[:-1]));parents[cur or '000']=vals[:21]+[vals[24]]
  print('pdf',len(stations), 'parents',list(parents),'diff',print_diff[:10],len(print_diff));
  json.dump([stations,parents,print_diff],open('pdfproof.json','w'),ensure_ascii=False)
