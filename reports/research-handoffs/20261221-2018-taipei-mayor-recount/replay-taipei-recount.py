"""Replay statutory recount data, independently comparing against original opening count."""
from pathlib import Path
import collections,csv,hashlib,json,re,subprocess
p=Path('.')
hashes={'elcand.csv':'9d5989aa30e6753e54722d42a979d195d8bcac9cf399cf05424b7001860be9e7','elbase.csv':'ec4e06be3807d543b37980019a62124b8d9f14b4e15f5deec1c69f7856bb21d8','elprof.csv':'f6b8739d5d0fa74331ebf1fdff1a877f28e4426f444bf8a8282cf2fd16328715','elctks.csv':'fd8a3b34e4b379daeb3da40cdf45a2df681fc13b556c1b298845f96fefbb1998','taipei-initial-form4.pdf':'fe41cc2d357e6f8dd4184c4b35423e1a3e59823654a1b88615feff579de3aa5c'}
for file,expected in hashes.items():assert hashlib.sha256((p/file).read_bytes()).hexdigest()==expected,file
def rows(n):
 with (p/(n+'.csv')).open(encoding='utf-8-sig') as f:
  return [r for a in csv.reader(f) if (r:=[x.lstrip("'") for x in a])[:3]==['63','000','00']]
ns=rows('elbase');roster={tuple(r[:5]):r[5] for r in ns};assert len(roster)==len(ns)==469
C=sorted((int(r[5]),r[6]) for r in rows('elcand'));assert C==[(1,'吳蕚洋'),(2,'丁守中'),(3,'姚文智'),(4,'柯文哲'),(5,'李錫錕')]
V=collections.defaultdict(dict);S={}
for r in rows('elctks'):
 k=tuple(r[:6]);i=int(r[6]);assert i not in V[k];V[k][i]=int(r[7])
for r in rows('elprof'):
 k=tuple(r[:6]);assert k not in S;S[k]=list(map(int,[r[9],r[8],r[6],r[7]]))
assert S.keys()==V.keys() and all(set(v)==set(range(1,6)) for v in V.values())
E={k:[*[V[k][i] for i in range(1,6)],*s] for k,s in S.items()}
assert all(sum(x[:5])==x[7] and x[7]+x[8]==x[6]<=x[5] for x in E.values())
city=('63','000','00','000','0000');Ckey=city+('0',)
assert E[Ckey]==[5611,577096,244342,580663,6158,2164155,1427225,1413870,13355]
roll=lambda xs:[sum(x[i] for x in xs) for i in range(9)]
for f,parent,card in [(lambda k:k[5]!='0',lambda k:k[:5]+('0',),(1563,456)),(lambda k:k[4]!='0000' and k[5]=='0',lambda k:k[:4]+('0000','0'),(456,12)),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:Ckey,(12,1))]:
 groups=collections.defaultdict(list)
 for k,x in E.items():
  if f(k):groups[parent(k)].append(x)
 assert (sum(map(len,groups.values())),len(groups))==card
 assert all(roll(z)==E[k] for k,z in groups.items())
idx={(roster[k[:4]+('0000',)],n):k for k,n in roster.items()};ds={roster[k] for k in roster if k[4]=='0000'}
t=subprocess.check_output(['pdftotext','-layout','-f','1','-l','17','taipei-initial-form4.pdf','-']).decode()
F={};district=None
for page,pdfpage in enumerate(t.split('\f'),1):
 for line,l in enumerate(pdfpage.splitlines(),1):
  if not re.search(r'\d+\.\d\d\s*$',l):continue
  a=[re.sub(r'(?<=\d)\s+(?=[\d,.])','',x) for x in re.split(r'\s{2,}',l.strip())]
  assert len(a)==14 and all(x.replace(',','').isdigit() for x in a[1:-1]),(page,line,l)
  n=a[0]
  if n in ds:district=n
  k=idx[district,n];assert k not in F;F[k]=(page,line,[int(a[i].replace(',','')) for i in [1,2,3,4,5,12,8,6,7]])
assert F.keys()==roster.keys()-{city}
districts=[];villages=[]
for k,(page,line,old) in sorted(F.items()):
 x=E[k+('0',)];delta=[b-a for a,b in zip(old,x)]
 q={'sourceCode':''.join(k),'town':roster[k[:4]+('0000',)],'officialName':roster[k],'initialWitness':{'page':page,'textLine':line},'initialValues':old,'recountValues':x,'delta':delta}
 (districts if k[4]=='0000' else villages).append(q)
assert len(districts)==12 and len(villages)==456 and sum(any(x['delta']) for x in villages)==422
assert roll([x['delta'] for x in villages])==[-6,-470,-299,-157,-14,0,-418,-946,528]
data={'schemaVersion':1,'electionDate':'2018-11-24','recountCandidateOrder':C,'fieldOrder':['candidate_1_votes','candidate_2_votes','candidate_3_votes','candidate_4_votes','candidate_5_votes','registered_voters','ballots_cast','valid_votes','invalid_votes'],'recordCountAtStationLevel':1563,'recountCity':E[Ckey],'initialCity':roll([x['initialValues'] for x in villages]),'districts':districts,'villages':villages}
p.joinpath('taipei-recount-verified.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print('Verified 1563 stations, 456 villages, 12 districts and city. Changed villages 422 of 456.')
