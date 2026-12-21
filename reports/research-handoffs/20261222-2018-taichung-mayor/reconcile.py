import sys,csv,collections,fitz,re,json,hashlib
from pathlib import Path
base=['66','000','00']
W=Path(sys.argv[1]).resolve()
def data(f):return json.loads((W/'assets'/f).read_bytes())
def rows(n):
 return [a for x in csv.reader(open(n+'.csv',encoding='utf-8-sig')) if (a:=[i.lstrip("'") for i in x])[:3]==base]
names={tuple(r[:5]):r[5] for r in rows('elbase')}
C=collections.defaultdict(dict);S={}
for r in rows('elctks'):
 k=tuple(r[:6]);n=int(r[6]);assert n not in C[k];C[k][n]=int(r[7])
for r in rows('elprof'):
 k=tuple(r[:6]);assert k not in S;S[k]=[int(r[i]) for i in (9,8,6,7)]
assert S.keys()==C.keys()
V={k:[*[C[k][n] for n in (1,2,3)],*S[k]] for k in S}
assert all(sum(v[:3])==v[5] and v[5]+v[6]==v[4]<=v[3] for v in V.values())
city=tuple(base+['000','0000','0'])
for select,parent in [(lambda k:k[-1]!='0',lambda k:k[:5]+('0',)),(lambda k:k[-1]=='0' and k[-2]!='0000',lambda k:k[:4]+('0000','0')),(lambda k:k[3]!='000' and k[4:]==('0000','0'),lambda k:city)]:
 q=collections.defaultdict(list)
 for k,v in V.items():
  if select(k):q[parent(k)].append(v)
 assert all([sum(c) for c in zip(*v)]==V[k] for k,v in q.items());print('rollup',len(q))
station={int(k[-1]):k for k in V if k[-1]!='0'};assert len(station)==1601
pdoc=fitz.open('map.pdf');seen={};mis=[]
for i,p in enumerate(pdoc,1):
 if i==1:continue
 words=p.get_text('words')
 refs=sorted([w for w in words if w[2]<144 and re.fullmatch(r'[0-9]{4}投開票所',w[4])],key=lambda x:x[1])
 town=[w for w in words if w[2]<144 and re.fullmatch(r'臺中市.*區第',w[4])]
 vs=[w for w in words if 366.8<w[0]<425 and w[2]<431 and w[4]!='所屬里別']
 for j,w in enumerate(refs):
  n=int(w[4][:4]);assert n not in seen,(i,n)
  t=[a for a in town if 0<w[1]-a[1]<15]
  a=[a for a in vs if (refs[j-1][1]+1 if j else w[1]-30)<a[1]<w[1]+4]
  k=station.get(n); got=[''.join(t[0][4][3:-1]) if len(t)==1 else '', ''.join(a[4] for a in sorted(a,key=lambda w:(w[1],w[0])))]
  expected=[names[k[:4]+('0000',)],names[k[:5]]] if k else None
  seen[n]=[i,got,expected]
  if got!=expected:mis.append([n,i,got,expected])
print('notice',len(seen),'matched',len(seen)-len(mis),'missing',sorted(station.keys()-seen.keys()),'mismatch',len(mis),*mis[:40],sep='\n')
T=data('history-local-2018.json')
F=('registered_voters','ballots_cast','valid_votes','invalid_votes')
county='台中市';cid='2018-mayor:台中市:regional:台中市'
c=next(r for r in T['contests'] if r['contest_id']==cid)
ca=sorted((r for r in T['candidacies'] if r['contest_id']==cid),key=lambda a:int(a['ballot_number']))
assert [r['candidate_name_official'] for r in ca]==[r[6] for r in sorted(rows('elcand'),key=lambda x:int(x[5]))]
assert [*[r['votes'] for r in ca],*[c[f] for f in F]]==V[city]
towns={r['id']:r['name'] for r in data('map-base.json')['towns'] if r['county']==county}
for k in V:
 if k[3]!='000' and k[4:]==('0000','0'):
  label=towns['66000'+k[3]]
  c=next(r for r in T['townProfiles'] if r['office']=='mayor' and r['county']==county and r['town']==label)
  rv=sorted((r for r in T['rows'] if r['type']=='mayor' and r['level']=='town' and r['county']==county and r['town']==label),key=lambda a:int(a['number']))
  assert [*[r['votes'] for r in rv],*[c[f] for f in F]]==V[k]
print('parent published',7*(len(towns)+1),'city',V[city])
print('source hashes', {p:hashlib.sha256(Path(p).read_bytes()).hexdigest() for p in ['elbase.csv','elcand.csv','elctks.csv','elprof.csv','map.pdf']})
Path('review.json').write_text(json.dumps({'notice_diff':mis,'notice_missing':sorted(station.keys()-seen.keys()),'officialMatches':len(seen)-len(mis),'allNotice':seen,'villages':[[k,names[k[:5]],v] for k,v in V.items() if k[-1]=='0' and k[-2]!='0000']},ensure_ascii=False,indent=2)+'\n')
