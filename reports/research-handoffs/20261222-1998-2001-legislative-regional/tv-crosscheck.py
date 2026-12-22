import json,csv,collections as C,re,glob
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
def district(s):
 s=norm(s);s=re.sub(r'第([一二三四五])选区',lambda m:'第'+str('一二三四五'.index(m[1])+1)+'选区',s).replace('选举区','选区');return s if s.endswith('选区') else s+'选区'
for y in [1998,2001]:
 a=json.load(open(f'{y}-preflight.json'));tv=C.defaultdict(dict);dups=set()
 for f in glob.glob(f'區域立委_{y}_*.csv'):
  for r in csv.DictReader(open(f,encoding='utf-8-sig')):
   k=(norm(r['縣市']),district(r['選區']),norm(r['鄉鎮市區']),norm(r['村里'])); n=str(int(r['號次']))
   if n in tv[k]:dups.add(k)
   tv[k][n]=int(r['得票數']) if r['得票數'].isdigit() else None
 passed={};bad={}
 for id,r in a['good'].items():
  hold=[]
  for n,v in r['votes'].items():
   k=(r['county'],r['district'],r['town'],norm(n));q=tv.get(k)
   if q!=v or k in dups:hold.append([n,v,q,k in dups])
  expected={(r['county'],r['district'],r['town'],norm(n)) for n in r['votes']}
  actual={k for k in tv if k[:3]==(r['county'],r['district'],r['town'])}
  if expected!=actual:hold.append(['scope_difference',list(expected-actual)[:4],list(actual-expected)[:4]])
  if hold:bad[id]=hold
  else:passed[id]=r
 print(y,'tv verified',len(passed),sum(len(r['stats']) for r in passed.values()),sum(sum(len(v) for v in r['votes'].values()) for r in passed.values()),'held',len(bad),str(list(bad.items())[:2])[:1000],flush=True)
 json.dump({'good':passed,'held':bad,'sourceHeld':a['bad']},open(f'{y}-tv-crosscheck.json','w'),ensure_ascii=False,separators=(',',':'))
