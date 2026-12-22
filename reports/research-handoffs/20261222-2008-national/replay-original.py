import csv,collections as C,json
from pathlib import Path
def rows(t,f):
 return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
report={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 prof={};dup=[]
 for r in rows(t,'elprof'):
  if r[5]!='0':continue
  k=tuple(r[:5]);v=tuple(int(r[i]) for i in (9,8,6,7))
  if k in prof:dup.append(k)
  prof[k]=v
 votes=C.defaultdict(dict);dups=[]
 for r in rows(t,'elctks'):
  if r[5]!='0':continue
  k=tuple(r[:5]);k=k[:2]+('00',)+k[3:] if t=='party' else k;num=r[6];v=int(r[7])
  if num in votes[k]:dups.append((k,num))
  votes[k][num]=v
 units={k:v for k,v in prof.items() if k[3]!='000' and k[4]!='0000'}
 problems=[]
 for k,v in units.items():
  if (k not in names and k[:2]+('00',)+k[3:] not in names) or v[0]<v[1] or v[1]!=v[2]+v[3] or sum(votes[k].values())!=v[2]:problems.append([k,names.get(k),v,sum(votes[k].values())])
 # Validate village totals against exact election-region+town header.
 ag=C.defaultdict(C.Counter)
 profag=C.defaultdict(lambda:[0]*4)
 for k,v in units.items():
  p=k[:4]+('0000',)
  ag[p].update(votes[k]);profag[p]=[a+b for a,b in zip(profag[p],v)]
 unmatched=[];mismatch=[]
 for k,v in profag.items():
  # national non-regional original town header may use 00 instead of 01
  h=k if k in prof else k[:2]+('00',)+k[3:]
  if h not in prof:unmatched.append([k,names.get(k),v]);continue
  if tuple(v)!=prof[h] or dict(ag[k])!=votes[h]:mismatch.append([k,names.get(h),v,prof[h],dict(ag[k]),votes[h]])
 report[t]=dict(units=len(units),voteCells=sum(len(votes[k]) for k in units),stats=4*len(units),zeroValid=sum(v[2]==0 for v in units.values()),townChecks=len(profag)-len(unmatched)-len(mismatch),unmatched=unmatched,mismatch=mismatch,problems=problems,duplicateProfiles=dup,duplicateVotes=dups,countyCounts=dict(C.Counter(k[:2][0]+k[:2][1] for k in units)))
Path('original-preflight.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
for t,v in report.items():print(t,{k:(len(i) if isinstance(i,list) else i) for k,i in v.items() if k!='countyCounts'})
