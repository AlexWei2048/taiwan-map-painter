import re,collections,json
from pathlib import Path
p=Path('/tmp/round1300')
front=(p/'taipei2001-front.txt').read_text().split('\f');tail=(p/'taipei2001-tail.txt').read_text().split('\f')
# Sequence and district derive from original jurisdiction list, not polling-address proximity.
d=None;rows={};current=None
for i in range(305,373):
 for l in front[i-1].splitlines():
  if re.fullmatch(r'\s*(北投|士林|內湖|南港|松山|信義|中山|大同|中正|萬華|大安|文山)區\s*',l):
   d=l.strip();continue
  m=re.match(r'^\s*(\d{1,4})\s+\S',l)
  if m and int(m[1])==len(rows)+1 and len(rows)<1182:
   current=int(m[1]);rows[current]={'district':d,'page':i,'lines':[l]};continue
  if current:rows[current]['lines'].append(l)
assert len(rows)==1182
vals={};last=None
for i in range(546,590):
 for l in tail[i-380].splitlines():
  z=l.split()
  if len(z)>=22 and all(w.isdigit() for w in z[-22:]):
   n=int(z[-22]);prefix=l[:l.rfind(z[-22],0, l.find(z[-21],l.find(z[-22])+len(z[-22])))] if False else None
   # The station token is the 22nd from end; build prefix from its actual token span.
   tok=list(re.finditer(r'\S+',l));prefix=l[:tok[-22].start()]
   a=list(map(int,z[-21:]))
  elif i==550 and re.match(r'\s*永福\s+110\s+',l):
   tok=list(re.finditer(r'\S+',l));n=110;prefix=l[:tok[1].start()];a=list(map(int,z[2:]));assert len(a)==20
   a.insert(19,None)  # visual p550, 廖國棟 column original blank
  else:continue
  assert n==len(vals)+1, (n,len(vals))
  vt=[m.group() for m in re.finditer(r'\S+',prefix) if m.start()>=5]
  if vt:last=''.join(vt)
  assert last is not None
  vals[n]={'page':i,'district':rows[n]['district'],'namePrinted':last,'votes':a,'line':l}
assert len(vals)==1182
groups=collections.defaultdict(list);mismatch=[]
for n,r in vals.items():
 groups[(r['district'],r['namePrinted'])].append(n)
 # matching printed original names against the region jurisdiction line as a text locator
 raw=''.join(rows[n]['lines'][0].split())
 if r['namePrinted']+'里' not in raw:
  mismatch.append((n,r['district'],r['namePrinted'],rows[n]['lines'][0]))
print('groups',len(groups),'mismatch',len(mismatch));print(*mismatch[:25],sep='\n')
merges=[];weird=[]
for n,r in rows.items():
 span=' '.join(r['lines']);targets=re.findall(r'[併并並]入\s*(\d+)\s*投(?:開)?票所',span)
 if len(targets)>1:weird.append((n,targets))
 if targets:
  j=int(targets[0]);merges.append((n,j,vals[n]['district'],vals[n]['namePrinted'],vals[j]['district'],vals[j]['namePrinted'],sum(x or 0 for x in vals[n]['votes'])))
print('merges',len(merges),'weird',weird[:10]);print('cross merges',len([x for x in merges if x[2:4]!=x[4:6]]),[x for x in merges if x[2:4]!=x[4:6]][:40]);print('nonzero merged',[(x[0],x[1],x[-1])for x in merges if x[-1]][:40])
# Independently printed district candidate totals.
districts={}
for i,columns,ballot in [(389,9,'plains'),(391,12,'mountain')]:
 for line in tail[i-380].splitlines():
  m=re.match(r'^\s*(\S+區)\s+(.+)$',line)
  if m and m[1] in set(r['district']for r in rows.values()):
   nums=m[2].split();assert len(nums)==columns and all(x.isdigit()for x in nums)
   districts.setdefault(m[1],{})[ballot]=list(map(int,nums))
assert len(districts)==12
for d,b in districts.items():
 for ballot,off,nn in [('mountain',0,12),('plains',12,9)]:
  vals2=[r['votes'][off:off+nn]for r in vals.values()if r['district']==d];tot=[sum(r[j]or 0 for r in vals2)for j in range(nn)]
  diff=[b[ballot][j]-tot[j]for j in range(nn)]
  if any(diff)or any(None in r for r in vals2):print('DIFF',d,ballot,diff,'null',sum(sum(x is None for x in r)for r in vals2))
json.dump({'rows':rows,'returns':vals,'printedDistrictVotes':districts,'merges':merges,'mismatches':mismatch},open(p/'taipei2001-parse.json','w'),ensure_ascii=False,separators=(',',':'))
