import csv,collections as C,json,glob
from pathlib import Path
def rows(t,f):return ([v.strip().lstrip("'") for v in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
out={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 def norm(k):return k if t=='regional' else k[:2]+('00',)+k[3:]
 def nm(k):return names[norm(k)]
 rawp={norm(tuple(r[:5])):(int(r[9]),int(r[8]),int(r[6]),int(r[7])) for r in rows(t,'elprof') if r[5]=='0' and r[3]!='000' and r[4]!='0000'}
 rawv={(norm(tuple(r[:5])),int(r[6])):int(r[7]) for r in rows(t,'elctks') if r[5]=='0' and r[3]!='000' and r[4]!='0000'}
 def key(r):return tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code'])
 directp={};directv={};dup=[];labels=[]
 for f in glob.glob(t+'-*-profiles-L.json'):
  for rr in json.load(open(f)).values():
   for r in rr:
    k=key(r);v=tuple(r[x] for x in ['votable_population','vote_ticket','valid_ticket','invalid_ticket'])
    if k in directp:dup.append(('profile',k))
    directp[k]=v
    if nm(k)!=r['area_name']:labels.append((k,nm(k),r['area_name']))
 for f in glob.glob(t+'-*-tickets-L.json'):
  for rr in json.load(open(f)).values():
   for r in rr:
    if t=='president' and r.get('is_vice')=='Y':continue
    k=key(r),r['cand_no'];v=r['ticket_num']
    if k in directv:dup.append(('vote',k))
    directv[k]=v
 pd=[(k,v,rawp.get(k)) for k,v in directp.items() if rawp.get(k)!=v]
 vd=[(k,v,rawv.get(k)) for k,v in directv.items() if rawv.get(k)!=v]
 pct={p[:5]:0 for p in rawp}
 out[t]={'directProfileUnits':len(directp),'directVoteCells':len(directv),'expectedProfileUnits':len(rawp),'expectedVoteCells':len(rawv),'profileDifferences':pd,'voteDifferences':vd,'duplicates':dup,'rawLabelDifferences':labels}
 print(t,len(directp),len(rawp),len(directv),len(rawv),'profile/vote/duplicate/label',len(pd),len(vd),len(dup),len(labels))
Path('direct-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
