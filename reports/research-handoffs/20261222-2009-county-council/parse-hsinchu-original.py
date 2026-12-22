import re,json,collections
pages=open('hsinchu-original.txt').read().split('\f')
nums=lambda line:[int(k.replace(',','')) for k in re.findall(r'(?<![\w.])\d[\d,]*(?![\w.])',line)]
def numeric_rows(p,n,skip_total=False):
 a=[]
 for l in pages[p-1].splitlines():
  if re.fullmatch(r'\s*[\d,]+(?:\s+[\d,]+){'+str(n-1)+r'}\s*',l):a.append(nums(l))
 if skip_total:a=a[1:]
 return a
left=[]
for pg in (1,2):
 for l in pages[pg-1].splitlines():
  m=re.match(r'\s*(\S+里)\s+(\d+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$',l)
  if m:left.append([m.group(1),int(m.group(2)),*[int(v.replace(',','')) for v in m.groups()[2:]]])
print('left',len(left),left[-1])
b=numeric_rows(3,7)[2:]+numeric_rows(4,7)
c=numeric_rows(5,7,True)+numeric_rows(6,7)
d=[]
for pg in (7,8):
 for l in pages[pg-1].splitlines():
  if re.fullmatch(r'\s*[\d,]+(?:\s+[\d,]+){3}\s+\d+(?:\.\d*)?\s*',l):
   a=l.split();d.append([int(x.replace(',','')) for x in a[:4]])
d=d[1:]
print('other blocks',len(b),len(c),len(d))
assert len(left)==len(b)==len(c)==len(d)
rows=[]
for (name,n,*v),v2,v3,stat in zip(left,b,c,d):
 vs=v+v2+v3[:4];s=[stat[3],v3[6],v3[4],v3[5]]
 assert sum(vs)==s[2] and s[2]+s[3]==s[1] and s[1]==stat[1]-stat[0],(name,n,vs,s,stat)
 rows.append({'village':name,'station':n,'votes':vs,'stat':s})
out=collections.defaultdict(lambda:{'votes':[0]*14,'stat':[0]*4,'stations':[]})
for r in rows:
 x=out[r['village']];x['votes']=[a+b for a,b in zip(x['votes'],r['votes'])];x['stat']=[a+b for a,b in zip(x['stat'],r['stat'])];x['stations'].append(r['station'])
p=json.load(open('preflight.json'))['10004-regional']['rows']
for k,x in p.items():
 if x['townOfficial']!='竹北市':continue
 y=out[x['nameOfficial']]
 if y['votes']!=list(x['votes'].values()) or y['stat']!=x['stats']:
  print(k,x['nameOfficial'],'PDF',sum(y['votes']),y['stat'],y['stations'],'API',sum(x['votes'].values()),x['stats'],'votes exact',y['votes']==list(x['votes'].values()))
json.dump({'stations':rows,'villages':out},open('hsinchu-original-replay.json','w'),ensure_ascii=False,indent=2)
