import csv,collections as C,json,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
def rows(t,f):return ([v.strip().lstrip("'") for v in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
root=Path('../../main/assets');leg=json.load(open(root/'history-legislative-2008.json'));pre=json.load(open(root/'history-president-2008.json'))
records=json.load(open('candidate-preflight.json'));out={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 v=C.Counter();vcounty=C.Counter();vp=C.defaultdict(lambda:[0]*4)
 for r in rows(t,'elctks'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=tuple(r[:5]);c=norm(names[k[:2]+('00','000','0000')]);key=(c,k[2],r[6]) if t=='regional' else ((c,'',r[6]) if t=='president' else ('','',r[6]))
  v[key]+=int(r[7]);vcounty[c,r[6]]+=int(r[7])
 form=pre if t=='president' else leg
 byid={x['candidacy_id']:x for x in form['candidacies']}
 bad=[];check=0
 # exact candidate match registry proof supplies real ballot number; president formal records are county scoped
 for key,cid,_ in records[t]['good']:
  x=byid[cid]
  if t=='president':
   county=next(c['county_name'] for c in form['contests'] if c['contest_id']==x['contest_id'])
   key=(norm(county),'',key[2])
  else:key=tuple(key)
  if v[key]!=x['votes']:bad.append([key,v[key],x['votes']])
  else:check+=1
 # CEC county sum profiles (regional county has aggregated row with district 00)
 rawprof={tuple(r[:5]):tuple(int(r[i]) for i in (9,8,6,7)) for r in rows(t,'elprof') if r[5]=='0'}
 for k,p in rawprof.items():
  if k[3]=='000' or k[4]=='0000':continue
  q=(k[:2]+('00','000','0000'));vp[q]=[a+b for a,b in zip(vp[q],p)]
 missing=[];cdiff=[]
 for k,p in vp.items():
  if k not in rawprof:missing.append(k)
  elif tuple(p)!=rawprof[k]:cdiff.append([k,p,rawprof[k]])
 out[t]={'formalCandidacyVotesExact':check,'formalCandidacyDifferences':bad,'countyProfilesExact':len(vp)-len(missing)-len(cdiff),'missingCountyProfile':missing,'countyProfileDifferences':cdiff}
 print(t,check,len(bad),out[t]['countyProfilesExact'],len(missing),len(cdiff),bad[:2],cdiff[:1])
Path('parent-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
