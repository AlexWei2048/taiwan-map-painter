import csv,re,json,collections as C
from pathlib import Path
rawroot=Path('/tmp/isl1200/hualien');p=Path('form3.txt').read_text().split('\f')
nums=lambda s:int(s.replace(',',''))
results={}
for office,orig,lo,hi in [('council','縣市區域議員',4,12),('township','縣市鄉鎮市長',13,18)]:
 data=json.load(open('/tmp/isl1200/out-09020/'+office+'-regional.json'))
 villages={(u['district'],u['townCode'],u['sourceVillage']):u for u in data['rows']}
 raw=C.defaultdict(dict);stats={}
 for r in csv.reader((rawroot/orig/'elctks.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['09','020'] and int(r[5]):raw[(r[2].zfill(2),r[5].zfill(4))][r[6]]=int(r[7])
 for r in csv.reader((rawroot/orig/'elprof.csv').open(encoding='utf-8-sig')):
  r=[v.lstrip("'") for v in r]
  if r[:2]==['09','020'] and int(r[5]):stats[(r[2].zfill(2),r[5].zfill(4))]=(r[0]+r[1]+r[3].zfill(3),r[4].zfill(4),[int(r[j]) for j in (9,8,6,7)])
 seen={};bad=[];diff=[]
 for page in range(lo,hi+1):
  district=re.search(r'第\s*(\d+)\s*選舉區',' '.join(p[page-1].splitlines()[:3]))[1].zfill(2) if office=='council' else '00'
  for li,line in enumerate(p[page-1].splitlines(),1):
   a=line.split()
   if len(a)<3 or not a[0].endswith(('里','村')) or not re.fullmatch(r'\d{4}',a[1]) or not all(re.fullmatch(r'[\d,]+|[\d]*\.\d+',n) for n in a[2:]):continue
   k=(district,a[1])
   if k not in raw:bad.append([page,li,k]);continue
   v=seen.setdefault(k,{'name':a[0],'votes':[],'stats':None,'pages':[]})
   assert v['name']==a[0]
   v['pages'].append(page); cells=a[2:]
   if '.' in cells[-1]:
    A,B,Cc,D,E,F,G=map(nums,cells[-8:-1]);assert A+B==Cc and Cc+D==E and E+F==G
    assert v['stats'] is None;v['stats']=[G,Cc,A,B];cells=cells[:-8]
   v['votes']+=list(map(nums,cells))
 a={}
 for k,v in seen.items():
  town,code,stat=stats[k];u=villages[k[0],town,code];r=raw[k];want=[r[n] for n in sorted(r,key=int)]
  if v['name']!=u['nameOfficial'] or v['stats']!=stat or v['votes']!=want:diff.append([k,v,want,stat,u['nameOfficial']])
  a.setdefault(u['id'],[]).append(v['votes']+v['stats'])
 villageDiff=[]
 for u in data['rows']:
  got=[sum(q) for q in zip(*a.get(u['id'],[]))];want=[u['votes'][n] for n in sorted(u['votes'],key=int)]+u['stats']
  if got!=want:villageDiff.append([u['id'],got,want])
 print(office,len(seen),len(raw),len(diff),diff[:3],len(villageDiff),villageDiff[:3],bad)
 results[office]=dict(printedStations=len(seen),expectedStations=len(raw),missing=sorted(set(raw)-set(seen)),differences=diff,villageDifferences=villageDiff,unknownPrinted=bad)
Path('kinmen-printed-crosscheck.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
