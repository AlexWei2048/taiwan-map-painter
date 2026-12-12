"""python verify.py poll.pdf town-summary.pdf history-2026.json OUT_DIRECTORY"""
import csv,json,hashlib,re,subprocess,sys
from pathlib import Path
from collections import defaultdict,Counter
prec,townpdf,main,out=sys.argv[1:];out=Path(out);out.mkdir(exist_ok=True)
for f,h in [(prec,'b8d3792c4ff92231297d29578f4285d50e29cea5290555d7431b582162733c1d'),(townpdf,'ac639672a2d686de94e97e61f376b5432f8cd07fe42b04b3050659e99a979bf1')]:
 assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==h
def pdf(f):return subprocess.check_output(['pdftotext','-layout',f,'-'],text=True)
def vals(xs):return [None if x=='-' else int(x.replace(',','')) for x in xs]
def save(name,rows):
 with (out/name).open('w',encoding='utf-8',newline='') as h:
  w=csv.DictWriter(h,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
rawtown=['苗栗市','苑裡鎮','通霄鎮','竹南鎮','頭份市','後龍鎮','卓蘭鎮','大湖鄉','公館鄉','銅鑼鄉','南庄鄉','頭屋鄉','三義鄉','西湖鄉','造橋鄉','三灣鄉','獅潭鄉','泰安鄉']
maintown=['苗栗市','苑里镇','通霄镇','竹南镇','头份市','后龙镇','卓兰镇','大湖乡','公馆乡','铜锣乡','南庄乡','头屋乡','三义乡','西湖乡','造桥乡','三湾乡','狮潭乡','泰安乡']
labels=['mayor','township','council_regional','council_plains','council_mountain']
offsets=[0,3,9,12,15]
ii=[i+j for i in offsets for j in range(3)]
fields=[x+'_'+k for x in labels for k in ['registered_voters','male','female']]
def verify(a):
 assert len(a)==30 and all(a[k]==a[k+1]+a[k+2] for k in range(0,30,3)),a
 assert [sum(a[k+j] for k in (9,12,15)) for j in range(3)]==a[18:21]
references={}
for l in pdf(townpdf).splitlines():
 x=l.strip().split()
 if len(x)==31 and x[0] in rawtown+['總計']:
  references[x[0]]=vals(x[1:])
assert set(references)==set(rawtown+['總計'])
raw=pdf(prec)
polltotal=next(vals(re.split(r'\s+',l.strip())[2:]) for l in raw.splitlines() if re.match(r'^\s*總\s+計\s+[\d,]+',l))
assert polltotal==references['總計']
sa=defaultdict(lambda:[0]*30);va=defaultdict(lambda:[0]*6);vst=defaultdict(list)
rows=[]
for page,part in enumerate(raw.split('\f'),1):
 lines=part.splitlines()
 for i,l in enumerate(lines):
  m=re.match(r'^\s*第\s*(\d{4})投\s+(\S+)',l)
  if not m:continue
  s,lab=m.groups(); t,v=lab[:3],lab[3:]
  assert t in rawtown and v.endswith(('里','村'))
  a=vals(lines[i+1].split());verify(a)
  n0,neigh=lines[i+2].split()
  assert n0=='開票所' and re.fullmatch(r'(全[村里]|[\d,、\-]+)',neigh)
  rows.append(dict(election_date='2026-11-28',county_code='10005',station=s,historical_town=t,nominal_village_original=v,
     nominal_neighborhoods_original=neigh,**{k:a[j] for k,j in zip(fields,ii,strict=True)},source_pdf_physical_page=page,
     scope='original_station_electorate_not_ballot_return'))
  for j in ii:sa[t][j]+=a[j]
  for j in range(6):va[t,v][j]+=a[j]
  vst[t,v].append(s)
assert [r['station'] for r in rows]==[f'{i:04}' for i in range(1,509)]
for t in rawtown:
 assert all(sa[t][j]==references[t][j] for j in ii),(t,sa[t],references[t])
assert all(sum(sa[t][j] for t in rawtown)==polltotal[j] for j in ii)
d=json.loads(Path(main).read_text())
contests={x['contest_id']:x for x in d['contests'] if x['county_name']=='苗栗县'}
def verify_contest(id,value):
 c=contests[id]
 assert tuple(c[k] for k in ('registered_voters','registered_voters_male','registered_voters_female'))==tuple(value),id
verify_contest('mayor:10005',polltotal[:3])
for i,t in enumerate(rawtown,1):
 verify_contest(f'township:10005:10005{i*10:03}',sa[t][3:6])
for j in range(1,7):
 cid=f'council:10005:{j:02}'
 names=contests[cid]['scope_names'][0].split('、')
 rg=[rawtown[maintown.index(n)] for n in names]
 verify_contest(cid,[sum(sa[t][i] for t in rg) for i in range(9,12)])
verify_contest('council:10005:07',polltotal[12:15])
verify_contest('council:10005:08',polltotal[15:18])
for rt,t in zip(maintown,rawtown,strict=True):
 p=next(p for p in d['townProfiles'] if p['office']=='mayor' and p['county']=='苗栗县' and p['town']==rt)
 assert p['registered_voters']==sa[t][0]
summary=[dict(election_date='2026-11-28',historical_town=t,nominal_village_original=v,
  source_stations=';'.join(vst[t,v]),**dict(zip(fields[:6],a,strict=True)),scope='summed_announced_electorates_not_votes_or_historical_geometry') for (t,v),a in sorted(va.items())]
assert len(summary)==277
save('station-electorates.csv',rows)
save('executive-village-registration-derived.csv',summary)
print('PASS',len(rows),len(rows)*5,len(rows)*15,len(summary),'towns',len(sa),'contests',len(contests))
print('true published zero station denominators:',{k:sum(r[k+'_registered_voters']==0 for r in rows) for k in labels})
