import csv,json,collections,hashlib,re,sys
from pathlib import Path
root=Path(sys.argv[1]);data=json.loads((root/'assets/history-local-2018.json').read_bytes())
def rows(name):
 return [a for x in csv.reader(open(name+'.csv',encoding='utf-8-sig')) if (a:=[s.lstrip("'") for s in x])[:3]==['10','020','00']]
names={tuple(a[:5]):a[5] for a in rows('elbase')}; D=collections.defaultdict(dict); P={}
for a in rows('elctks'):
 k=tuple(a[:6]);i=int(a[6]);assert i not in D[k];D[k][i]=int(a[7])
for a in rows('elprof'):
 k=tuple(a[:6]);assert k not in P;P[k]=[int(a[i]) for i in (9,8,6,7)]
assert D.keys()==P.keys()
V={k:[*[D[k][i] for i in (1,2,3,4)],*P[k]] for k in P}
official_names=[x[6] for x in sorted(rows('elcand'),key=lambda x:int(x[5]))]
assert all(sum(x[:4])==x[6] and x[6]+x[7]==x[5]<=x[4] for x in V.values())
city=('10','020','00','000','0000','0')
st={int(k[-1]):k for k in P if k[-1]!='0'};assert len(st)==177
for valid,parent in [(lambda k:k[-1]!='0',lambda k:k[:5]+('0',)),(lambda k:k[-1]=='0' and k[-2]!='0000',lambda k:k[:4]+('0000','0')),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:city)]:
 group=collections.defaultdict(list)
 for k,v in V.items():
  if valid(k):group[parent(k)].append(v)
 assert all([sum(i) for i in zip(*v)]==V[k] for k,v in group.items());print('rollup',len(group))
def numbers(s):
 n=[int(v.replace(',','').replace(' ','')) for v in s[:11]]
 assert sum(n[:4])==n[4] and n[4]+n[5]==n[6] and n[6]+n[7]==n[8] and n[8]+n[9]==n[10]
 return [*n[:4],n[10],n[6],n[4],n[5]]
got={}; diffs=[]
for page,raw in enumerate(Path('stations.txt').read_text().split('\f')[:7],1):
 assert '107年嘉義市市長選舉候選人在各投開票所得票數一覽表' in raw
 for line in raw.splitlines():
  w=re.split(r'\s{2,}',line.strip())
  if len(w)!=14 or not re.fullmatch(r'[0-9]{4}',w[1]):continue
  n=int(w[1]);key=st[n];assert n not in got;v=numbers(w[2:]);assert V[key]==v,(key,v,V[key])
  got[n]=v
  if w[0]!=names[key[:5]]:diffs.append([page,n,w[0],names[key[:5]]])
assert got.keys()==st.keys()
lookup={(names[k[:4]+('0000',)],name):k for k,name in names.items() if k[4]!='0000'}
done={};vDiff=[];town=None;parents=set()
for page,raw in enumerate(Path('village.txt').read_text().split('\f')[:3],1):
 assert '107年嘉義市市長選舉候選人在各村里得票數一覽表' in raw
 for line in raw.splitlines():
  w=re.split(r'\s{2,}',line.strip())
  if len(w)!=13 or not re.fullmatch(r'[0-9.,]+',w[1]):continue
  name=w[0];v=numbers(w[1:])
  if name in {'東區','西區','嘉義市','合計'}: 
   k=city if name in {'嘉義市','合計'} else city[:3]+(('010' if name=='東區' else '020'),'0000','0')
   assert V[k]==v;parents.add(k);town=name;continue
  k=lookup.get((town,name))
  if not k:
   cc=[k for (t,n),k in lookup.items() if t==town and V[k+('0',)]==v]
   assert len(cc)==1,(page,line,town)
   k=cc[0];vDiff.append([page,name,names[k],k])
  assert V[k+('0',)]==v and k not in done,(page,name)
  done[k]=v
assert set(done)==set(lookup.values()) and len(done)==84
print('station',len(got), 'station name differences',diffs,'village',len(done),'village name differences',vDiff,'printed parents',len(parents),'city',V[city])
c=next(r for r in data['contests'] if r['contest_id']=='2018-mayor:嘉义市:regional:嘉义市')
ca=sorted((r for r in data['candidacies'] if r['contest_id']==c['contest_id']),key=lambda r:int(r['ballot_number']))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert [r['candidate_name_official'] for r in ca]==official_names
assert [*[r['votes'] for r in ca],*[c[f] for f in fields]]==V[city]
for town,t in [('东区','010'),('西区','020')]:
 tkey=city[:3]+(t,'0000','0')
 p=next(r for r in data['townProfiles'] if r['office']=='mayor' and r['county']=='嘉义市' and r['town']==town)
 rv=sorted([r for r in data['rows'] if r['type']=='mayor' and r['level']=='town' and r['county']=='嘉义市' and r['town']==town],key=lambda r:int(r['number']))
 assert [*[r['votes'] for r in rv],*[p[f] for f in fields]]==V[tkey]
hashes={p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in ['elbase.csv','elcand.csv','elctks.csv','elprof.csv','stations.pdf','village.pdf']}
out=dict(city=V[city],names=official_names,stationSource='https://web.cec.gov.tw/api/file/f438455c-a965-45f9-a4c4-518a98425304.pdf',villageSource='https://web.cec.gov.tw/api/file/aa340977-ee5c-4e43-bfde-b7c6e76883f9.pdf',hashes=hashes,stationNameMismatches=diffs,villageNameMismatches=vDiff,numericParentChecks=24,villages=[[k,names[k],v] for k,v in sorted(done.items())])
Path('verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
