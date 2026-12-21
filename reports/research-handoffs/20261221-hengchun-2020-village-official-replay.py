import re,json,hashlib,pathlib,collections
from functools import reduce
P=pathlib.Path('.')
spec={'returns':'309a02a6ec419a87130f31974cd599cf66d6ad446a15421edd04908941af457f','roster':'847fcaeb12ba27dc3dd24054292171c92c0377397734678cea7b61c95547b0fa'}
for n,h in spec.items(): assert hashlib.sha256((P/(n+'.pdf')).read_bytes()).hexdigest()==h
L=[x.strip() for x in (P/'returns.txt').read_text().splitlines() if x.strip()]
p=next(x for x in L if x.startswith('合計'))
nums=lambda s:[int(x.replace(',','')) for x in s.split()]
complete=nums(' '.join(p.split()[1:-1])); totals=complete[:8]+complete[-1:]
rows={}
for i,l in enumerate(L):
 if re.fullmatch(r'\d+\s+\d[\d,]*(?:\s+\d[\d,]*){6}\s+\d+\.\d\d',l):
  b=nums(' '.join(l.split()[:-1])); n,valid,invalid,cast,extra,issued,left,registered=b
  v=nums(L[i+1]); assert len(v)==5 and sum(v)==valid and valid+invalid==cast and cast+extra==issued and issued+left==registered
  assert n not in rows; rows[n]=v+[valid,invalid,cast,registered]
assert set(rows)==set(range(1,30))
assert [sum(c) for c in zip(*rows.values())]==totals,(totals,[sum(c) for c in zip(*rows.values())])
joins={}; groups=collections.defaultdict(list)
for line in (P/'roster.txt').read_text().splitlines():
 f=re.split(r'\s{2,}',line.strip())
 if len(f)==5 and f[0].isdigit():
  id,_,_,v,covered=f
  assert v.endswith('里') and int(id) not in joins
  joins[int(id)]=v;groups[v].append((int(id),covered))
assert set(joins)==set(rows)
out=[]
for village,items in groups.items():
 seen=set()
 for _,s in items:
  if s=='全里':
   assert len(items)==1
   continue
  for segment in s.split(','):
   a,*b=map(int,segment.split('-'))
   wanted=set(range(a,b[0]+1 if b else a+1));assert not seen&wanted
   seen |= wanted
 if seen: assert seen==set(range(1,max(seen)+1))
 sums=[sum(c) for c in zip(*(rows[n] for n,_ in items))]
 out.append({'village':village,'stations':[n for n,_ in items],'votes':sums[:5],'valid':sums[5],'invalid':sums[6],'cast':sums[7],'eligible':sums[8]})
assert len(out)==17,len(out)
print(json.dumps({'sourcesSha256':spec,'registered':totals[-1],'cast':totals[-2],'valid':totals[-4],'invalid':totals[-3],'villages':out},ensure_ascii=False,indent=2))
