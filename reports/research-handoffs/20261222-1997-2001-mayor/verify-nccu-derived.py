import json,csv,collections as C,glob,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda v:cc.convert(v).replace('臺','台').strip()
P=json.load(open('verified.json'));out={};fields=['選舉人數','投票數','有效票數','無效票數']
for y in (1997,2001):
 H=json.load(open(f'/tmp/islnext/main/assets/history-local-{y}.json'))
 votes=C.defaultdict(dict);stats={};derived=set();dup=set();bad=[]
 for r in csv.DictReader(open(f'{y}-nccu-votes.csv',encoding='utf-8-sig')):
  c=r['地區'];t=r['鄉鎮區'];n=r['里'];no=str(int(r['號次']));v=r['里_得票數']
  if not t.startswith(c) or not n.startswith(t) or not v.isdigit():bad.append((c,t,n,no,v));continue
  k=(norm(c),norm(t[len(c):]),norm(n[len(t):]))
  if no in votes[k]:dup.add(k)
  votes[k][no]=int(v)
 for r in csv.DictReader(open(f'{y}-nccu-stats.csv',encoding='utf-8-sig')):
  c=r['地區別'];t=r['鄉鎮'];n=r['里'];raw=[r['里_'+k] for k in fields]
  if not t.startswith(c) or not n.startswith(t):bad.append((c,t,n,raw));continue
  if raw[3]=='--' and all(v.isdigit() for v in raw[:3]) and raw[1]==raw[2]:
   derived.add((norm(c),norm(t[len(c):]),norm(n[len(t):])));raw[3]='0'
  if not all(v.isdigit() for v in raw):bad.append((c,t,n,raw));continue
  k=(norm(c),norm(t[len(c):]),norm(n[len(t):]))
  if k in stats:dup.add(k)
  stats[k]=[int(x) for x in raw]
 out[y]={}
 for c,d in P[str(y)].items():
  if d['mismatch'] or d['issues']:continue
  typ=norm(c);acc=[];held=[]
  for u in d['units']:
   t=norm(u['townOfficial']);n=norm(u['nameOfficial']);k=(typ,t,n)
   st=stats.get(k);v=votes.get(k)
   if not st or v!=u['votes'] or k in dup or u['partial'] or u['split'] or st[2]!=sum(u['votes'].values()) or st[1]!=st[2]+st[3] or st[1]>st[0]:
    held.append([u['townOfficial'],u['nameOfficial'],u['votes'],v,st,'dup' if k in dup else '']);continue
   acc.append({**u,'stats':st,'invalidVotesBasis':'derived_from_printed_cast_minus_valid' if k in derived else 'printed'})
  # Compare full source town and county to formal four stats; preserve all mismatched towns as held.
  groups=C.defaultdict(list)
  for u in acc:groups[norm(u['townOfficial'])].append(u)
  parent={norm(r['town']):[r[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']] for r in H['townProfiles'] if r['county']==typ and r['office']=='mayor'}
  mismatch=[]
  for t,us in groups.items():
   st=[sum(u['stats'][i] for u in us) for i in range(4)]
   if st!=parent.get(t):mismatch.append([t,st,parent.get(t)])
  accepted=[u for u in acc if norm(u['townOfficial']) not in {x[0] for x in mismatch}]
  out[y][c]={'accepted':accepted,'held':held,'parentDiffs':mismatch,'totalUnits':len(d['units'])}
  print(y,c,len(accepted),'held row',len(held),'parent diffs',len(mismatch),str(held[:1])[:350],str(mismatch[:1])[:250])
 print(y,'invalid/duplicate raw',len(bad),len(dup),'accepted',sum(len(a['accepted']) for a in out[y].values()),'counties complete',sum(len(a['accepted'])==a['totalUnits'] for a in out[y].values()))
Path('verified-nccu-derived.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
