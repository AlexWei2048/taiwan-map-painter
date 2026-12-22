import json,csv,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
P=json.load(open('preflight.json'));res={}
for c,d in P.items():
 rows=list(csv.DictReader(open(c+'-tv.csv',encoding='utf-8-sig')))
 orig=C.Counter((norm(r['townOfficial']),norm(r['nameOfficial']),n,v,norm(r['names'][n])) for r in d['rows'].values() for n,v in r['votes'].items())
 assert all('縣市長選舉' in r['選舉名稱'] and r['屆期'].startswith('2005') for r in rows)
 tv=C.Counter((norm(r['鄉鎮市區']),norm(r['村里']),str(int(r['號次'])),int(r['得票數']),norm(r['候選人'])) for r in rows)
 a,b=orig-tv,tv-orig
 def aggregate(d):
  z=C.Counter()
  for k,n in d.items():z[k[:3]+k[4:]]+=k[3]*n
  return z
 diff=aggregate(a)-aggregate(b);extra=aggregate(b)-aggregate(a)
 res[c]={'rows':len(rows),'original':orig.total(),'exact':(orig&tv).total(),'originalOnly':list(a.items()),'tvOnly':list(b.items()),'aggregateDiff':list(diff.items()),'aggregateExtra':list(extra.items())}
 print(c,orig.total(),tv.total(),(orig&tv).total(),a.total(),b.total(),'aggregate',len(diff),len(extra),list(diff.items())[:2],list(extra.items())[:2])
Path('tv-verified.json').write_text(json.dumps(res,ensure_ascii=False,indent=2))
