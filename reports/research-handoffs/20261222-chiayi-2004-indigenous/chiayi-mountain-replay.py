import fitz,json,re,csv,collections as C
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
d=fitz.open('chiayi-mountain.pdf');rows=[];town='';held=[]
for page,p in enumerate(d,1):
 table=p.find_tables().tables
 assert len(table)==1
 for a in table[0].extract():
  if len(a)!=19 or a[1] is None or not a[1].strip().isdigit():continue
  if a[0]:
   t=a[0].replace('\n','').strip()
   if False:town="新"
   elif False:town="新港鄉"
   else:town=t
  # Exact split label spans page 3 and 4; map preceding printed 新 to the verified next part 港鄉.
  rt={"水":"水上鄉","上鄉":"水上鄉","阿里":"阿里山鄉","山鄉":"阿里山鄉"}.get(town,town)
  vals=[v.strip().replace(',','') if isinstance(v,str) else None for v in a[3:]];reason=None
  if any(v is None or (v and not v.isdigit()) for v in vals):reason='cell unreadable'
  if not reason:
   A,B,Ca,D,E,F,G=vals[9:];v=[int(z) if z else 0 for z in vals[:9]]
   if not all(z and z.isdigit() for z in [A,Ca,E,G]):reason='required printed field blank'
   else:
    av,ca,ev,gv=map(int,[A,Ca,E,G]);fv=gv-ev;bv=ca-av;dv=ev-ca
    if fv<0 or (F and int(F)!=fv) or bv<0 or dv<0 or (B and int(B)!=bv) or (D and int(D)!=dv) or sum(v)!=av or ev+fv!=gv:reason='printed arithmetic conflict'
  row={'page':page,'town':rt,'station':int(a[1]),'label':a[2].replace('\n',''),'raw':vals}
  if reason:held.append({**row,'reason':reason})
  else:rows.append({**row,'votes':v,'stats':[gv,ca,av,bv],'derivedBlankVoteZeros':sum(not z for z in vals[:9]),'derivedBlankInvalid':not B,'derivedBlankIssuedOnly':not D})
print('rows',len(rows),'held',len(held),held[:4],'counties',C.Counter(r['town'] for r in rows),'duplicate',[(k,n) for k,n in C.Counter(r['station'] for r in rows).items() if n>1])
pr={tuple(r[:5]):[int(r[i]) for i in (9,8,6,7)] for r in csv.reader(open('mountain-elprof.csv',encoding='utf-8-sig')) if r[0:2]==['03','010'] and r[5]=='0'}
votes=C.defaultdict(dict)
for r in csv.reader(open('mountain-elctks.csv',encoding='utf-8-sig')):
 if r[0:2]==['03','010'] and r[5]=='0':votes[tuple(r[:5])][r[6]]=int(r[7])
names={tuple(r[:5]):r[5] for r in csv.reader(open('mountain-elbase.csv',encoding='utf-8-sig'))}
parent={norm(names[k]):(pr[k],votes[k]) for k in pr if k[3]!='000'}
groups=C.defaultdict(list)
for r in rows:groups[norm(r['town'])].append(r)
good={};bad={}
for t,rs in groups.items():
 st=[sum(r['stats'][i] for r in rs) for i in range(4)];vv={str(i+1):sum(r['votes'][i] for r in rs) for i in range(9)}
 if (st,vv)==parent.get(t) and not any(norm(h['town'])==t for h in held):good[t]=rs
 else:bad[t]={'actual':[st,vv],'parent':parent.get(t)}
print('good',len(good),'rows',sum(map(len,good.values())),'bad',bad)
json.dump({'rows':rows,'held':held,'good':good,'bad':bad},open('chiayi-mountain-replay.json','w'),ensure_ascii=False,separators=(',',':'))
