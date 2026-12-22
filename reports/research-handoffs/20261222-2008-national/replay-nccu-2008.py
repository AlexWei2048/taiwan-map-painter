import csv,collections as C,json,re,unicodedata
from pathlib import Path
def rows(t,f):return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
norm=lambda s:unicodedata.normalize('NFKC',s).replace('臺','台')
out={}
for t,pdf,page,cols in [('president','A2008005',0,['1','2']),('regional','B2008005',0,['1','16']),('party','B2008005',2,['73','134','95','130','16','74','79','128','106','1'])]:
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 cand={(tuple(r[:3]),r[5]) if t=='regional' else r[5]:r[5] if t=='president' else r[7] for r in rows(t,'elcand')}
 counties={norm(n):k[:2] for k,n in names.items() if k[2:]==('00','000','0000') and k[:2]!=('00','000')}
 vals=C.defaultdict(C.Counter)
 for r in rows(t,'elctks'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=tuple(r[:5]);n=norm(names[k[:2]+('00','000','0000')]);c=cand[(k[:3],r[6]) if t=='regional' else r[6]]
  vals[n][c]+=int(r[7])
 p=Path('nccu-'+pdf+'.txt').read_text().split('\f')[page];count=0;bad=[];layout=[];good=[]
 for l in p.splitlines():
  a=norm(l).split()
  if not a or a[0] not in counties:continue
  n=a[0];expected=[sum(vals[n].values())]+[vals[n][c] for c in cols]
  # Count first value and as many printed ordered vote/per-cent pairs as are unambiguously aligned.
  z=a[1:]
  try:
   valid=int(z[0].replace(',','').replace('.','')) if t=='president' and n=='宜蘭縣' else int(z[0].replace(',',''))
  except Exception:layout.append([n,l]);continue
  printed=[valid]
  for i,c in enumerate(cols):
   try:
    v=int(z[1+2*i].replace(',',''));pct=float(z[2+2*i])
   except Exception:break
   if valid and abs(100*v/valid-pct)>0.012:break
   printed.append(v)
  for i,v in enumerate(printed):
   if v==expected[i]:count+=1;good.append([n,i,v])
   else:bad.append([n,i,v,expected[i],l])
  if len(printed)<len(cols)+1:layout.append([n,l])
 out[t]={'exactNamedFields':count,'matched':good,'differences':bad,'layoutPartial':layout}
 print(t,count,'differences',len(bad),'layout',len(layout),bad[:4])
Path('nccu-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
