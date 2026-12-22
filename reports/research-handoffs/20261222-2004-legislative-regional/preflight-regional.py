import csv,json,collections as C,glob,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s'); norm=lambda x:cc.convert(x).replace('臺','台').strip()
key=lambda r:tuple(r[x] for x in ['prv_code','city_code','area_code','dept_code','li_code'])
rows=lambda f:([v.strip().lstrip("'") for v in x] for x in csv.reader(open('regional-'+f+'.csv',encoding='utf-8-sig')))
names={tuple(x[:5]):x[5] for x in rows('elbase')}
name=lambda k:names.get(k) or names[k[:2]+('00',)+k[3:]]
p={tuple(x[:5]):tuple(int(x[i]) for i in (9,8,6,7)) for x in rows('elprof') if x[5]=='0'}
v=C.defaultdict(dict)
for x in rows('elctks'):
 if x[5]=='0':
  k=tuple(x[:5]);assert x[6] not in v[k];v[k][x[6]]=int(x[7])
units={k:x for k,x in p.items() if k[3]!='000' and k[4]!='0000'}
dp={};dv=C.defaultdict(dict);dt={};dup=[]
for fn in glob.glob('regional-*-profiles-L.json'):
 for rr in json.load(open(fn)).values():
  for x in rr:
   k=key(x)
   if k in dp:dup.append(('profile',k))
   dp[k]=x
for fn in glob.glob('regional-*-tickets-L.json'):
 for rr in json.load(open(fn)).values():
  for x in rr:
   k=key(x);no=str(x['cand_no'])
   if no in dv[k]:dup.append(('vote',k,no))
   dv[k][no]=x
for fn in glob.glob('regional-*-profiles-D.json'):
 for rr in json.load(open(fn)).values():
  for x in rr:dt[key(x)[:4]]=x
ps=lambda x:tuple(x[a] for a in ('votable_population','vote_ticket','valid_ticket','invalid_ticket'))
pd=[(k,ps(x),units.get(k)) for k,x in dp.items() if ps(x)!=units.get(k)]
vd=[(k,{n:x['ticket_num'] for n,x in d.items()},v.get(k)) for k,d in dv.items() if {n:x['ticket_num'] for n,x in d.items()}!=v.get(k)]
label=[(k,x['area_name'],names.get(k)) for k,x in dp.items() if x['area_name']!=names.get(k)]
bad=[(k,names[k],x,sum(v[k].values())) for k,x in units.items() if x[0]<x[1] or x[1]!=x[2]+x[3] or x[2]!=sum(v[k].values())]
print('direct counts',len(dp),len(dv),sum(map(len,dv.values())),'raw',len(units),sum(len(v[k]) for k in units),'diff',len(pd),len(vd),'dup',len(dup),'labels',len(label),'missing direct',len(set(units)-set(dp)),len(set(units)-set(dv)),'bad',len(bad),flush=True)
root=Path('/tmp/islnext/main/assets')
form=json.load(open(root/'history-legislative-2004.json'));turn=json.load(open(root/'history-legislative-turnout-2004.json'))['ballots']['regional']
district=lambda x: (re.search(r'第(\d+)选',x).group(1).zfill(2) if re.search(r'第(\d+)选',x) else '01')
cont={x['contest_id']:x for x in form['contests'] if x['electorate']=='regional'}
roster={(x['county_name'],district(x['district_name']),a['ballot_number']):a for a in form['candidacies'] if (x:=cont.get(a['contest_id']))}
rawc={};party={x[0]:norm(x[1]) for x in rows('elpaty')}
for x in rows('elcand'):
 k=tuple(x[:5]);c=(norm(name(k[:2]+('00','000','0000'))),k[2],x[5])
 rawc[c]=(x[6],('无党籍' if party.get(x[7],x[7])=='无' else party.get(x[7],x[7])),v[k][x[5]],x[14])
good=[];issues=[]
for k,(n,pa,vo,el) in rawc.items():
 a=roster.get(k)
 if not a or norm(n)!=norm(a['candidate_name']) or pa!=norm(a['party_name']) or vo!=a['votes'] or (el=='*')!=a['elected_official']: issues.append([k,[n,pa,vo,el],a])
 else:good.append([k,a['candidacy_id']])
rawtown=C.Counter()
for k,d in v.items():
 if k[3]=='000' or k[4]!='0000':continue
 c=norm(name(k[:2]+('00','000','0000')));town=norm(name(k));rawtown.update((c,town,k[2],n,x) for n,x in d.items())
formal=C.Counter((a['county'],a['town'],district(a['district']),str(a['number']),a['votes']) for a in form['rows'] if a['electorate']=='regional' and a['level']=='town')
countyDiff=[];townDiff=[];distDiff=[]
for k,x in p.items():
 if k[:2]==('00','000'):continue
 c=norm(name(k[:2]+('00','000','0000')))
 if k[2:]==('00','000','0000'):
  if list(x)!=turn['county'].get(c):countyDiff.append([c,x,turn['county'].get(c)])
 elif k[3:]==('000','0000'):
  a=turn['district'].get(c,{}).get(str(int(k[2])))
  if list(x)!=a:distDiff.append([c,k[2],x,a])
 elif k[4]=='0000':
  n=norm(name(k));a=turn['town'].get(c,{}).get(n)
  if list(x)!=a:townDiff.append([c,n,k[2],x,a])
print('roster',len(rawc),len(roster),len(good),'issues',len(issues),[(x[0],x[1],None if x[2] is None else [x[2]['candidate_name'],x[2]['party_name'],x[2]['votes'],x[2]['elected_official']]) for x in issues][:12])
print('formal town',rawtown.total(),formal.total(),(rawtown&formal).total(),'diff',len(rawtown-formal),len(formal-rawtown),'county',len(countyDiff),'district',len(distDiff),'townstats',len(townDiff),townDiff[:3])
Path('regional-preflight.json').write_text(json.dumps(dict(profileDiff=pd,voteDiff=vd,labels=label,dup=dup,missingProfiles=list(set(units)-set(dp)),missingVotes=list(set(units)-set(dv)),unitConflicts=bad,candidateGood=good,candidateIssues=issues,originalTownOnly=list((rawtown-formal).items()),formalTownOnly=list((formal-rawtown).items()),countyStatsDiff=countyDiff,districtStatsDiff=distDiff,townStatsDiff=townDiff),ensure_ascii=False,indent=2))
