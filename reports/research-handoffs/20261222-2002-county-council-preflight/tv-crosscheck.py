import csv,glob,json,collections as C,re
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
a=json.load(open('preflight.json'));tv=C.defaultdict(dict);dups=[]
for f in glob.glob('縣市議員_2001-02_*.csv'):
 for r in csv.DictReader(open(f,encoding='utf-8-sig')):
  if r['選舉名稱']!='2002年縣市議員選舉' or not r['村里']:continue
  m=re.search(r'第(.+?)选区',norm(r['選區']));numtxt=m.group(1)if m else '1';cn={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10};d=int(numtxt)if numtxt.isdigit()else cn.get(numtxt)if len(numtxt)==1 else (cn.get(numtxt.split('十')[0],1)*10+cn.get(numtxt.split('十')[1],0)if '十'in numtxt else None);k=(norm(r['縣市']),d,norm(r['鄉鎮市區']));n=r['村里'].strip(),str(int(r['號次']))
  if n in tv[k]:dups.append((k,n))
  tv[k][n]=int(r['得票數'])
counts=C.Counter();detail=[];bad=[];good=[];aliases=[]
for t in a['good']:
 k=(t['county'],t['districtCode'],t['town']);v=tv.get(k,{})
 if not v:counts[t['ballot'],'unavailable']+=len(t['units']);good.append(t);continue
 x={(u['nameOfficial'],no):vote for u in t['units']for no,vote in u['votes'].items()}
 # Normalize only original text encodings; different labels remain separately reported.
 diff=[[list(n),x.get(n),v.get(n)]for n in set(x)&set(v)if x[n]!=v[n]]
 missing=[n for n in set(x)-set(v)if x[n]!=0];extra=[n for n in set(v)-set(x)if v[n]!=0]
 if diff or missing or extra:
  xx=C.defaultdict(dict);vv=C.defaultdict(dict)
  for (n,no),vote in x.items():xx[n][no]=vote
  for (n,no),vote in v.items():vv[n][no]=vote
  left=set(xx)-set(vv);right=set(vv)-set(xx);pairs=[]
  for n in sorted(left):
   candidates=[m for m in right if xx[n]==vv[m]and sum(xx[n].values())>0]
   if len(candidates)!=1:break
   m=candidates[0]
   if sum(xx[k]==vv[m]for k in left)!=1:break
   pairs.append((n,m));right.remove(m)
  if not diff and len(pairs)==len(left)and not right:
   aliases.extend(dict(county=t['county'],town=t['town'],districtCode=t['districtCode'],nameOriginal=n,tvName=m,basis='exact complete candidate vector in same town and constituency; no legal name or boundary claim')for n,m in pairs)
   counts[t['ballot'],'variantMatched']+=len(t['units']);counts[t['ballot'],'voteCells']+=len(x);good.append(t)
  else:bad.append(dict(county=t['county'],ballot=t['ballot'],town=t['town'],districtCode=t['districtCode'],diff=diff[:10],missing=[list(n)for n in missing[:10]],extra=[list(n)for n in extra[:10]],groups=len(t['units'])))
 else:
  good.append(t);counts[t['ballot'],'matched']+=len(t['units']);counts[t['ballot'],'voteCells']+=len(set(x)&set(v))
 print('',end='')
print('counts',counts,'bad',len(bad),'duplicates',len(dups),'bad sample',bad[:3])
json.dump({'counts':{':'.join(k):v for k,v in counts.items()},'bad':bad,'duplicateRows':dups,'nameVariants':aliases},open('tv-reconciliation.json','w'),ensure_ascii=False)

if bad:
 a['good']=good
 for x in bad:a['bad'].append(dict(county=x['county'],ballot=x['ballot'],town=x['town'],district='第'+str(x['districtCode'])+'选举区',code=None,n=x['groups'],reason=[['tv_layer_conflict',x]]))
json.dump(a,open('preflight-tv.json','w'),ensure_ascii=False,separators=(',',':'))
