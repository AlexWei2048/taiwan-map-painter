import csv,collections as C,json,re
from pathlib import Path
def rows(t,f):return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
# Headers transcribed in printed order from each PDF page.
pdefs=[('president','A2012005',0, ['1','2','3'],True),('regional','B2012005',0,['1','16','74','90','106','189','187','195','79'],True),('regional','B2012005',1,['199','188','153','166','133','999'],False),('plains','B2012005',2,['1','90','195','166','999'],True),('mountain','B2012005',3,['1','16','90','106','999'],True),('party','B2012005',4,['133','153','16','95','1','74','189','79'],True),('party','B2012005',5,['90','195','166'],False)]
# Page 2 regional header exact read below. 
def norm(s):return s.replace('臺','台')
out={}
for t,pdf,pg,cols,hasvalid in pdefs:
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 cand={}
 for r in rows(t,'elcand'):
  cand[(tuple(r[:3]),r[5]) if t=='regional' else r[5]]=r[5] if t=='president' else r[7]
 counties={norm(n):k[:2] for k,n in names.items() if k[2:]==('00','000','0000') and k[:2]!=('00','000')}
 actual=C.defaultdict(C.Counter)
 for r in rows(t,'elctks'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=tuple(r[:5]);n=norm(names[k[:2]+('00','000','0000')]);c=cand[(k[:3],r[6]) if t=='regional' else r[6]]
  actual[n][c]+=int(r[7])
 p=Path('nccu-'+pdf+'.txt').read_text().split('\f')[pg];count=0;no=[];bad=[]
 for l in p.splitlines():
  a=l.split()
  if not a or norm(a[0]) not in counties:continue
  n=norm(a[0]);values=[int(x.replace(',','')) for x in a[1:] if re.fullmatch(r'[\d,]+',x)]
  if len(values)!=len(cols)+int(hasvalid):no.append([n,values]);continue
  expected=([sum(actual[n].values())] if hasvalid else [])+[actual[n][c] for c in cols]
  if values!=expected:bad.append([n,values,expected]);continue
  count+=len(values)
 out[t+':'+str(pg+1)]={'exactNamedFields':count,'unmatchedPrintLayout':no,'differences':bad}
 print(t,pg+1,count,'layout',len(no),'differences',len(bad),bad[:1])
Path('nccu-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
