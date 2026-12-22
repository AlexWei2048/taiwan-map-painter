import json,csv,collections as C
from pathlib import Path
a=json.load(open('county-archive-initial-review.json'));H=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'));out={}
for c,q in a.items():
 try:tt=json.load(open(c+'-tickets.json'));pp=json.load(open(c+'-profiles.json'));tvfile=open(c+'-tv.csv',encoding='utf-8-sig')
 except Exception as e:print(c,e);continue
 rows=q['rows'];t={};p={};names={};issues=[]
 for arr in tt.values():
  for z in arr:
   if z['li_code']=='0000' or z['tbox_no']!='0000':continue
   k=':'.join([c,z['dept_code'],z['li_code']]);key=(k,str(z['cand_no']));assert key not in t;t[key]=z['ticket_num'];names[k]=z['area_name']
 for arr in pp.values():
  for z in arr:
   if z['li_code']=='0000' or z['tbox_no']!='0000':continue
   k=':'.join([c,z['dept_code'],z['li_code']]);assert k not in p;p[k]=[z[y] for y in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']];assert names[k]==z['area_name']
 archived={(k,n):v for k,r in rows.items() for n,v in r['votes'].items()};astats={k:r['stats'] for k,r in rows.items()}
 vd=[(k,v,t.get(k)) for k,v in archived.items() if t.get(k)!=v];sd=[(k,v,p.get(k)) for k,v in astats.items() if p.get(k)!=v];ld=[(k,r['nameOfficial'],names.get(k)) for k,r in rows.items() if r['nameOfficial']!=names.get(k)]
 tv={}
 for z in csv.DictReader(tvfile):
  key=(z['鄉鎮市區'],z['村里'],z['號次'])
  if key in tv:issues.append(['tv_duplicate',key])
  tv[key]=int(z['得票數'])
 expect={(r['townOfficial'],r['nameOfficial'],n):v for k,r in rows.items() for n,v in r['votes'].items()};tvd=[(k,v,tv.get(k)) for k,v in expect.items() if tv.get(k)!=v]
 out[c]={'units':len(rows),'votes':len(archived),'statsFields':4*len(rows),'directVoteDifferences':vd,'directStatDifferences':sd,'directNameDifferences':ld,'missingDirectVotes':len(set(archived)-set(t)),'extraDirectVotes':len(set(t)-set(archived)),'missingDirectStats':len(set(astats)-set(p)),'extraDirectStats':len(set(p)-set(astats)),'tvDifferences':tvd,'tvExtras':[(k,v) for k,v in tv.items() if k not in expect],'tvIssues':issues}
 print(c,len(rows),len(archived),len(vd),len(sd),len(ld),len(tvd),len(out[c]['tvExtras']),len(issues))
Path('county-direct-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
