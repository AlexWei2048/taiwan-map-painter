import json,re,unicodedata
from pathlib import Path
official=json.load(open('formal.json'))
def n(s):return unicodedata.normalize('NFKC',s)
pat=re.compile(r'^\s*(\S.*?)\s+((?:[0-9,]+\s+){14})[0-9.]+%\s*$')
def read(file,station):
 out={}; total=None
 for p,page in enumerate(Path(file).read_text().split('\f'),1):
  for l in page.splitlines():
   m=pat.match(n(l))
   if not m:continue
   key,raw=m.groups(); a=[int(x.replace(',','')) for x in raw.split()]
   assert sum(a[:7])==a[7] and a[7]+a[8]==a[9] and a[9]+a[10]==a[11] and a[11]+a[12]==a[13]
   if key.strip()=='總計':
    assert not total
    total=a;continue
   if station:
    v=re.fullmatch(r'(?:大安區\s+)?(\S+里)\s+(\d{3})',key.strip())
    if not v:print('unexpected',p,key);continue
    name,k=v.groups();k=int(k)
   else:
    v=re.fullmatch(r'(?:大安區\s+)?(\S+里)',key.strip())
    if not v:print('unexpected',p,key);continue
    name=v[1];k=name
   assert k not in out
   out[k]=(p,name,a)
 return out,total
v,vt=read('villages.txt',False);s,st=read('form8.txt',True)
assert vt==st and vt[:7]==official['votes'] and [vt[i] for i in [13,9,7,8]]==list(official['turnout'].values())
assert sorted(s)==list(range(1,len(s)+1)), sorted(set(range(1,max(s)+1))-set(s))
assert {name for _,name,_ in s.values()}==set(v)
u=[]
for name,(page,_,x) in v.items():
 ss=[(k,p,b) for k,(p,a,b) in s.items() if a==name]
 assert all(sum(r[2][i] for r in ss)==x[i] for i in range(14)),name
 u.append(dict(townNameAsPrinted='大安區',villageNameAsPrinted=name,ballotVotes=x[:7],turnout=dict(zip(['electorate','ballots','valid','invalid'],[x[i] for i in [13,9,7,8]])),originalVillagePage=page,originalRowReferences=[dict(id=k,pdfPage=p) for k,p,_ in ss]))
assert [sum(x[2][i] for x in v.values()) for i in range(14)]==vt
out=dict(contestId=official['id'],date='2009-03-28',mapRenderable=False,ballotOrder=official['ballotOrder'],counts=dict(villages=len(u),stations=len(s),voteCells=len(u)*7,statisticsFields=len(u)*4),units=u)
Path('candidate.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
print(out['counts'])
