"""Replay the official Taoyuan 2018 mayor village records, no geographical inference."""
from pathlib import Path
import collections,csv,hashlib,json,re,subprocess
p=Path('.')
hashes={'elcand.csv':'9d5989aa30e6753e54722d42a979d195d8bcac9cf399cf05424b7001860be9e7','elbase.csv':'ec4e06be3807d543b37980019a62124b8d9f14b4e15f5deec1c69f7856bb21d8','elprof.csv':'f6b8739d5d0fa74331ebf1fdff1a877f28e4426f444bf8a8282cf2fd16328715','elctks.csv':'fd8a3b34e4b379daeb3da40cdf45a2df681fc13b556c1b298845f96fefbb1998'}
for file,expected in hashes.items():assert hashlib.sha256((p/file).read_bytes()).hexdigest()==expected,file
def rows(n):
 with (p/(n+'.csv')).open(encoding='utf-8-sig') as f:
  return [r for a in csv.reader(f) if (r:=[x.lstrip("'") for x in a])[:3]==['68','000','00']]
ns=rows('elbase');roster={tuple(r[:5]):r[5] for r in ns};assert len(roster)==len(ns)==518
C=sorted((int(r[5]),r[6]) for r in rows('elcand'));assert C==[(1,'朱梅雪'),(2,'陳學聖'),(3,'楊麗環'),(4,'吳富彤'),(5,'鄭文燦')]
V=collections.defaultdict(dict);S={}
for r in rows('elctks'):
 k=tuple(r[:6]);i=int(r[6]);assert i not in V[k];V[k][i]=int(r[7])
for r in rows('elprof'):
 k=tuple(r[:6]);assert k not in S;S[k]=list(map(int,[r[9],r[8],r[6],r[7]]))
assert S.keys()==V.keys() and all(set(v)==set(range(1,6)) for v in V.values())
E={k:[*[V[k][i] for i in range(1,6)],*s] for k,s in S.items()}
assert all(sum(x[:5])==x[7] and x[7]+x[8]==x[6]<=x[5] for x in E.values())
city=('68','000','00','000','0000');Ckey=city+('0',)
assert E[Ckey]==[18200,407234,51518,3867,552330,1732591,1050527,1033149,17378]
roll=lambda xs:[sum(x[i] for x in xs) for i in range(9)]
for f,parent,card in [(lambda k:k[5]!='0',lambda k:k[:5]+('0',),(1142,504)),(lambda k:k[4]!='0000' and k[5]=='0',lambda k:k[:4]+('0000','0'),(504,13)),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:Ckey,(13,1))]:
 groups=collections.defaultdict(list)
 for k,x in E.items():
  if f(k):groups[parent(k)].append(x)
 assert (sum(map(len,groups.values())),len(groups))==card
 assert all(roll(z)==E[k] for k,z in groups.items())
districts=[];villages=[]
for k in sorted(roster):
 if k==city:continue
 q={'sourceCode':''.join(k),'town':roster[k[:4]+('0000',)],'officialName':roster[k],'values':E[k+('0',)]}
 (districts if k[4]=='0000' else villages).append(q)
assert len(districts)==13 and len(villages)==504
data={'schemaVersion':1,'electionDate':'2018-11-24','candidateOrder':C,'fieldOrder':['candidate_1_votes','candidate_2_votes','candidate_3_votes','candidate_4_votes','candidate_5_votes','registered_voters','ballots_cast','valid_votes','invalid_votes'],'recordCountAtStationLevel':1142,'city':E[Ckey],'districts':districts,'villages':villages}
p.joinpath('taoyuan-verified.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print('1142 stations, 504 villages, 13 districts and city reconcile, all nine fields.')
