import csv,collections,json,hashlib,re,sys
from pathlib import Path
root=Path(sys.argv[1]);data=json.loads((root/'assets/history-local-2018.json').read_bytes())
sheets=Path('nccu.txt').read_text().split('\f')
assert hashlib.sha256(Path('nccu.pdf').read_bytes()).hexdigest()=='fc24c5ef5b80c4e28b0c55e5f7164cf1264c3d8019cf90da5e432144ff80a375'
F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
out={}
for code,ch,display in [('009','雲林縣','云林县'),('010','嘉義縣','嘉义县'),('014','臺東縣','台东县'),('017','基隆市','基隆市')]:
 p=('10',code,'00')
 def rows(n):
  return [a for x in csv.reader(open(n+'.csv',encoding='utf-8-sig')) if tuple((a:=[z.lstrip("'") for z in x])[:3])==p]
 names={tuple(a[:5]):a[5] for a in rows('elbase')}
 cs=sorted(rows('elcand'),key=lambda r:int(r[5]));party=[r[7] for r in cs];N=len(cs)
 D=collections.defaultdict(dict);S={}
 for a in rows('elctks'):
  key=tuple(a[:6]);i=int(a[6]);assert i not in D[key];D[key][i]=int(a[7])
 for a in rows('elprof'):
  key=tuple(a[:6]);assert key not in S;S[key]=[int(a[i]) for i in (9,8,6,7)]
 assert D.keys()==S.keys()
 v={k:[*[D[k][i+1] for i in range(N)],*S[k]] for k in S}
 assert all(sum(a[:N])==a[-2] and a[-2]+a[-1]==a[-3]<=a[-4] for a in v.values())
 city=p+('000','0000','0')
 rr=[]
 for sel,pp in [(lambda k:k[-1]!='0',lambda k:k[:5]+('0',)),(lambda k:k[-1]=='0' and k[-2]!='0000',lambda k:k[:4]+('0000','0')),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:city)]:
  group=collections.defaultdict(list)
  for k,x in v.items():
   if sel(k):group[pp(k)].append(x)
  mismatches=[(k,[sum(a) for a in zip(*x)],v.get(k)) for k,x in group.items() if [sum(a) for a in zip(*x)]!=v.get(k)]
  rr.append((len(group),mismatches))
 parents={ch+(names[k[:5]] if k!=city else ''):k for k in v if k[4:]==('0000','0')}
 seen=set();nccu=[];checks=0;section=False
 for index,page in enumerate(sheets,1):
  h=re.search(r'2018 ([^\s]+)長選舉政黨得票',page)
  if h:section=h[1]==ch
  if not section:continue
  for line in page.splitlines():
   vv=line.split()
   if len(vv)!=16 or vv[0] not in parents:continue
   k=parents[vv[0]];assert k not in seen
   vals=[int(vv[1]),*[int(x) for x in vv[2::2]]]
   expect=[v[k][-2]]+[sum(x for j,x in enumerate(v[k][:N]) if party[j]==pid) for pid in ('1','16','196','259','268','302','999')]
   if vals!=expect:nccu.append((index,vv[0],vals,expect))
   seen.add(k);checks+=len(vals)
 c0=next(c for c in data['contests'] if c['contest_id']==f'2018-mayor:{display}:regional:{display}')
 ra=sorted((c for c in data['candidacies'] if c['contest_id']==c0['contest_id']),key=lambda r:int(r['ballot_number']))
 assert [r['candidate_name_official'] for r in ra]==[r[6] for r in cs]
 project=[];parentChecks=0;towns={t['id']:t['name'] for t in json.loads((root/'assets/map-base.json').read_bytes())['towns'] if t['county']==display}
 for k,x in v.items():
  if k[-2:]!=('0000','0'):continue
  if k==city:c=c0;rr0=ra
  else:
   t=towns['10'+code+k[3]]
   c=next(c for c in data['townProfiles'] if c['office']=='mayor' and c['county']==display and c['town']==t)
   rr0=sorted((r for r in data['rows'] if r['type']=='mayor' and r['level']=='town' and r['county']==display and r['town']==t),key=lambda r:int(r['number']))
  expect=[*[r['votes'] for r in rr0],*[c[f] for f in F]]
  if x!=expect:project.append((k,x,expect))
  parentChecks+=len(x)
 villages=[[k,names[k[:5]],val] for k,val in sorted(v.items()) if k[-1]=='0' and k[-2]!='0000']
 out[code]=dict(county=ch,nccuUsed=len(seen),nccuFields=checks,nccuMissing=[k for k in parents.values() if k not in seen],nccuDiff=nccu,rollups=rr,projectParents=parentChecks,projectDiff=project,city=v[city],villages=villages,stationCount=sum(k[-1]!='0' for k in v))
 print(ch,len(villages),'stations',out[code]['stationCount'],'project',parentChecks,project,'NCCU',len(seen),nccu,'rollups',[(c,len(e)) for c,e in rr])
Path('last-four-candidates.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
