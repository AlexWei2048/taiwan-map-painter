import csv,collections as C,re,unicodedata as U,json
norm=lambda x:re.sub(r'\s+','',U.normalize('NFKC',x or '')).replace('臺','台')
result={}
for y,cycle in [(1994,'1994'),(1998,'1997-98'),(2002,'2001-02'),(2006,'2005-06')]:
 f=lambda k:list(csv.reader(open(f'{y}-區域-{k}.csv',encoding='utf-8-sig')))
 base={tuple(x[:5]):x[5]for x in f('elbase')};votes=C.defaultdict(dict)
 for x in f('elctks'):
  if x[5]=='0' and x[4]!='0000': votes[tuple(x[:5])][int(x[6])]=int(x[7])
 for city,tc,p in [('台北','臺北','01'),('高雄','高雄','02')]:
  tv=C.defaultdict(dict);ch=C.Counter();bad=[]
  for x in csv.DictReader(open(f'縣市議員_{cycle}_{tc}市.csv',encoding='utf-8-sig')):
   if not x['村里'].strip() or not x['得票數'].strip().isdigit():continue
   m=re.search(r'第(\d+)選區',x['選區']);
   if not m:continue
   k=(int(m[1]),norm(x['鄉鎮市區']),norm(x['村里']));n=int(x['號次']);val=int(x['得票數']);
   if n in tv[k] and tv[k][n]!=val: ch['duplicates']+=1
   tv[k][n]=val
  used=set()
  for k,vs in votes.items():
   if k[0]!=p:continue
   nk=(int(k[2]),norm(base[k[:4]+('0000',)]),norm(base[k]));used.add(nk);ch['groups']+=1
   if tv.get(nk)==vs:ch['exact']+=1;ch['voteCells']+=len(vs)
   elif nk not in tv:ch['missing']+=1;bad.append([nk,'missing'])
   else:ch['conflict']+=1;bad.append([nk,[(i,vs.get(i),tv[nk].get(i))for i in set(vs)|set(tv[nk])if vs.get(i)!=tv[nk].get(i)][:6]])
  ch['unmatched']=len(set(tv)-used);result[f'{y}-{city}']={'counts':dict(ch),'mismatch':bad[:100]};print(y,city,dict(ch),flush=True)
json.dump(result,open('tv-crosscheck.json','w'),ensure_ascii=False,indent=2)
