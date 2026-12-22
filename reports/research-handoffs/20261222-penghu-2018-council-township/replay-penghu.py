import csv,sys,json,collections as C,hashlib
from pathlib import Path
root=Path(sys.argv[1]); out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
county, name=sys.argv[3:5]
assert len(county)==5 and county.isdigit()
read=lambda p:json.loads((root/p).read_text())
P=read('assets/history-local-2018.json')
Q=read('assets/history-council-town-2018.json')
candidates=C.defaultdict(dict)
for u in P['candidacies']:candidates[u['contest_id']][u['ballot_number']]=u
instances={i['contest_id']:i for i in P['contests'] if i['county_name']==name}
formalgeo=read('assets/village-elections/2018-mayor-regional/'+county+'.json')
T={v['townCode']:v['town'] for v in formalgeo['units']}
def csvs(dir,f):
 with (dir/(f+'.csv')).open(encoding='utf-8-sig') as r:
  for x in csv.reader(r):
   if x[0].lstrip("'")==county[:2] and x[1].lstrip("'")==county[2:]:yield [v.lstrip("'") for v in x]
def pad(x,n):return x.zfill(n)
def town(t):return T[county+t]
def conv(row):return tuple(pad(v,w) for v,w in zip(row[:6],(2,3,2,3,4,4)))
def sumv(rows):return [sum(x) for x in zip(*rows)]
summary={}
for file,office,b in [('縣市區域議員','council','regional'),('縣市平原議員','council','plains'),('縣市山原議員','council','mountain'),('縣市鄉鎮市長','township','regional')]:
 if file in ('縣市平原議員','縣市山原議員'):continue
 if len(sys.argv)>5 and office!=sys.argv[5]:continue
 d=Path(file);names={(pad(r[2],2),pad(r[3],3),pad(r[4],4)):r[5] for r in csvs(d,'elbase')}
 archive={conv(r):[int(r[i]) for i in (9,8,6,7)] for r in csvs(d,'elprof')}
 VV=C.defaultdict(dict)
 for r in csvs(d,'elctks'):
  k=conv(r);assert r[6] not in VV[k];VV[k][r[6]]=int(r[7])
 assert set(archive)-{(county[:2],county[2:],"00","000","0000","0000")}==set(VV)-{(county[:2],county[2:],"00","000","0000","0000")},(file,C.Counter((k[2],k[3]=="000",k[4]=="0000",k[5]=="0000") for k in set(archive)-set(VV)),C.Counter((k[2],k[3]=="000",k[4]=="0000",k[5]=="0000") for k in set(VV)-set(archive)))
 def ary(k):
  nums=sorted(VV[k],key=int)
  return [VV[k][i] for i in nums]+archive[k]
 parts=C.defaultdict(list)
 for k in archive:parts[k[:5]].append(k)
 original=[]; checkct=0; sourceScope=set(); reportByTown={}
 for k in sorted(archive):
  _,_,district,t,v,place=k
  if district=="00" and t=="000":continue
  votes=VV[k];p=archive[k]
  if place!='0000':continue
  assert sum(votes.values())==p[2] and p[2]+p[3]==p[1]<=p[0]
  if district=='00' and t=='000':continue  # county-office rollup has mixed candidate dimensions
  if t!='000' and v!='0000':
   loc=names.get((district,t,v)) or names.get(('00',t,v));assert loc,(k,list(names)[:4])
   assert sumv(ary(q) for q in parts[k[:5]] if q[-1]!='0000')==ary(k),(k,loc)
   original.append(dict(id=':'.join(k[:5]),district=district,town=town(t),townCode=county+t,nameOfficial=loc,sourceVillage=v,votes=votes,stats=p,combined='、' in loc))
   continue
  contest=f'2018-{office}:{name}:{b}:'+(f'第{int(district)}选举区' if office=='council' else town(t))
  if t=='000' or office=='township':
   f=instances[contest];cols=('registered_voters','ballots_cast','valid_votes','invalid_votes')
   assert [f[x] for x in cols]==p,(contest,p,[f[x] for x in cols])
   outv={i:r['votes'] for i,r in candidates[contest].items()}
   assert outv==votes
   sourceScope.add(contest);checkct+=len(outv)+4
  if t!='000':
   if office=='council':
    row=next((x for x in Q['contests'] if x['contest_id']==contest),None)
    if row:
     sub={x.get('ballot_number',x['candidacy_id'].split(':')[-1]):x['votes'] for x in row['rows'] if x['town']==town(t)}
     if sub:assert sub==votes,(t,district,sub,votes)
     checkct+=len(sub)
   assert sumv(ary(q) for q in archive if q[:4]==k[:4] and q[-1]=='0000' and q[-2]!='0000')==ary(k),(k,contest)
  else:
   assert sumv(ary(q) for q in archive if q[:3]==k[:3] and q[3]!='000' and q[-2:]==('0000','0000'))==ary(k),k
 assert sourceScope=={i for i in instances if i.startswith(f'2018-{office}:{name}:{b}:')}
 proof=dict(office=office,ballot=b,signedScope=sorted(sourceScope),rows=original,totals=dict(units=len(original),votes=sum(len(x['votes']) for x in original),stats=4*len(original),combined=sum(x['combined'] for x in original),formalChecks=checkct),hashes={f:hashlib.sha256((d/f).read_bytes()).hexdigest() for f in ['elbase.csv','elcand.csv','elctks.csv','elprof.csv']})
 (out/(office+'-'+b+'.json')).write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
 print(office,b,proof['totals'],flush=True)
