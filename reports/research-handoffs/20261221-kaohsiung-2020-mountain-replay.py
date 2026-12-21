import re,json,sys
pages=open('report.txt').read().split('\f')
r=re.compile(r'^\s*(.*?)\s+(\d{4})\s+((?:[\d,]+\s+){10})(\d{1,3}\.\d{2}|-)\s*$')
q=re.compile(r'^\s*([\u3400-\u9fff]+區)\s+((?:[\d,]+\s+){10})(\d{1,3}\.\d{2}|-)\s*$')
records={};district={};town=None;errs=[]
for page in range(406,471):
 for line in pages[page-1].splitlines():
  if m:=q.fullmatch(line):
   town=m[1];district[town]=[int(x.replace(',','')) for x in m[2].split()]
  elif m:=r.fullmatch(line):
   label,n,fields=m[1],int(m[2]),[int(x.replace(',','')) for x in m[3].split()]
   if n in records or not town:errs.append((page,n,'duplicate_or_missing_town'))
   x,y,z,valid,invalid,cast,unvoted,issued,unused,eligible=fields
   if x+y+z!=valid or valid+invalid!=cast or cast+unvoted!=issued or eligible!=issued+unused:errs.append((page,n,'balance'))
   records[n]=(page,town,label,[x,y,z,valid,invalid,cast,eligible])
print('records',len(records),'missing',sorted(set(range(1,1824))-records.keys())[:35],'err',errs[:10],'districts',len(district))
print('totals',[sum(u[3][k] for u in records.values()) for k in range(7)])
print('towns not closed', [(k,[sum(u[3][i] for u in records.values() if u[1]==k) for i in range(7)], [t[i] for i in [0,1,2,3,4,5,9]]) for k,t in district.items() if any(sum(u[3][i] for u in records.values() if u[1]==k)!=t[j] for i,j in enumerate([0,1,2,3,4,5,9]))][:8])
pick={'茂林區':(55,range(127,130)),'桃源區':(45,range(1,9)),'那瑪夏區':(45,range(9,13))}
result=[]
for town,(scope,stations) in pick.items():
 for n in stations:
  p,k,v,r=records[n]; assert k==town and v.endswith('里')
  result.append(dict(station=n,returnsPage=p,scopePage=scope,district=k,village=v,values=r))
print('show',[(x['station'],x['returnsPage'],x['scopePage'],x['village']) for x in result])
json.dump(result,open('mountain.json','w'),ensure_ascii=False,indent=2)
