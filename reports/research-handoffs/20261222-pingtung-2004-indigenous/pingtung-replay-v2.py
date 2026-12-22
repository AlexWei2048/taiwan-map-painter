import re,json,csv,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
out={}
for ballot in ['plains','mountain']:
 text=Path('pingtung-'+ballot+'.txt').read_text();rows=[];town=None;tot={};issues=[];unparsed=[]
 for page,txt in enumerate(text.split('\f'),1):
  if '投開票所開票結果統計表' not in txt:continue
  for ln in txt.splitlines():
   m=re.match(r'^\s*\.?(\d{1,3})[.．\s]+(\S.*?)\s{2,}((?:[0-9,]+\s+){15}[0-9,]+)\s*$',ln)
   a=re.match(r'^\s*(\S+?)\s*合\s*[計村]\s{2,}((?:[0-9,]+\s+){15}[0-9,]+)\s*$',ln)
   if a:
    town=a[1];p=[int(x.replace(',','')) for x in a[2].split()];tot[town]=p;continue
   if m:
    assert town,(page,ln)
    no=int(m[1]);name=m[2].strip();v=[int(x.replace(',','')) for x in m[3].split()]
    if sum(v[:9])!=v[9] or v[9]+v[10]!=v[11] or v[11]+v[12]!=v[13] or v[13]+v[14]!=v[15]:issues.append([no,town,name,v,page])
    rows.append(dict(station=no,town=town,name=name,raw=v,page=page))
   elif re.match(r'^\s*\d{1,3}[.．\s]+[\u3400-\u9fff.]+',ln):unparsed.append([page,ln])
 nums=C.Counter(r['station'] for r in rows)
 print(ballot,'rows',len(rows),'towns',len(tot),'missing',sorted(set(range(1,616))-set(nums)),'dup',[x for x,n in nums.items() if n!=1],'unparsed',unparsed[:8],'bad row',len(issues),issues[:4])
 # match paper township totals and official archived township rows, keep raw labels and all discrepancies
 names={tuple(r[:5]):r[5] for r in csv.reader(open(ballot+'-elbase.csv',encoding='utf-8-sig'))}
 p={tuple(r[:5]):[int(r[i]) for i in (9,8,6,7)] for r in csv.reader(open(ballot+'-elprof.csv',encoding='utf-8-sig')) if r[5]=='0' and r[0:2]==['03','013']}
 v=C.defaultdict(dict)
 for r in csv.reader(open(ballot+'-elctks.csv',encoding='utf-8-sig')):
  if r[0:2]==['03','013'] and r[5]=='0':v[tuple(r[:5])][r[6]]=int(r[7])
 parent={norm(names[k]):(p[k],v[k],k) for k in p if k[3]!='000'}
 by=C.defaultdict(list)
 for r in rows:by[r['town']].append(r)
 good={};held=[]
 for t,x in by.items():
  vals=[sum(r['raw'][i] for r in x) for i in range(16)];rawtown=tot.get(t);pp=parent.get(norm(t));target=([vals[15],vals[11],vals[9],vals[10]],{str(i+1):vals[i] for i in range(9)})
  if rawtown!=vals or pp is None or target!=(pp[0],pp[1]) or any(r[1]==t for r in issues) or any(nums[r['station']]>1 for r in x):
   held.append({'town':t,'stations':len(x),'totals':vals,'printed':rawtown,'official':pp,'badRows':[r[0] for r in issues if r[1]==t]})
  else:good[t]={'rows':x,'originalTownKey':pp[2]}
 print(ballot,'good towns',len(good),'stations',sum(len(x['rows']) for x in good.values()),'held',len(held),[(a['town'],a['stations'],a['badRows']) for a in held])
 out[ballot]={'rows':rows,'townTotals':tot,'issues':issues,'unparsed':unparsed,'good':good,'held':held}
Path('pingtung-replay.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
