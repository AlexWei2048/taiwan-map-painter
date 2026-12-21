import collections,csv,hashlib,json,re,subprocess
from pathlib import Path
root=Path('.')
hashes={'hualien-2018-4.pdf': '7fd7478510af1eb4d0997a31fd0071f24204a79c010601466aa5d28965656512', 'elbase.csv': '8a127165bfa331ba84785e55af7e0c6bb7e24ba8bc177ae0b6a9549fa07bd3ba', 'elcand.csv': '3ff2e471a8a9c69465913366787a530c95c7fcc70e66d548e9205c35afd7b28a', 'elctks.csv': '836293dd8cd8e22f2e524047ca6c1bc73960294051c60c20d6d3fe76af773e81', 'elprof.csv': '0c01ef99dde34a0f623640be87fedfb306a77adc136f3db3d9313d3a4cc03bf9'}
for n,sha in hashes.items():
 assert hashlib.sha256((root/n).read_bytes()).hexdigest()==sha,n
def rows(name):
 with (root/(name+'.csv')).open(encoding='utf-8-sig') as f:
  seq=[[x.lstrip("'") for x in r] for r in csv.reader(f)]
 return [r for r in seq if r[:3]==['10','015','00']]
base,votes,profiles,candidates=map(rows,['elbase','elctks','elprof','elcand'])
assert sorted((int(r[5]),r[6]) for r in candidates)==[(1,'徐榛蔚'),(2,'劉曉玫'),(3,'黄師鵬')]
city=('10','015','00','000','0000')
roster={tuple(r[:5]):r[5] for r in base}
assert len(roster)==len(base)==190
statistics={}
for r in profiles:
 if r[5]=='0':
  k=tuple(r[:5]); assert k not in statistics
  statistics[k]=[int(r[i]) for i in [9,8,6,7]]
count=collections.defaultdict(dict)
for r in votes:
 if r[5]=='0':
  k=tuple(r[:5]);j=int(r[6]);assert j not in count[k];count[k][j]=int(r[7])
assert set(roster)==set(statistics)==set(count)
expected={k:[count[k][1],count[k][2],count[k][3],*statistics[k]] for k in roster}
index={(roster[k[:4]+('0000',)],name):k for k,name in roster.items() if k!=city}
assert len(index)==189
towns={n for k,n in roster.items() if k!=city and k[4]=='0000'}
parsed=subprocess.check_output(['pdftotext','-layout','-f','1','-l','4',str(root/'hualien-2018-4.pdf'),'-']).decode()
seen={};town=None
for page,pg in enumerate(parsed.split('\f'),1):
 for line,rec in enumerate(pg.splitlines(),1):
  if not re.search(r'\d+\.\d\d\s*$',rec):continue
  a=[re.sub(r'(?<=\d)\s+(?=[\d,.])','',x) for x in re.split(r'\s{2,}',rec.strip())]
  assert len(a)==12 and all(x.replace(',','').isdigit() for x in a[1:-1]),(page,line,rec)
  name=a[0]
  if name in towns:town=name
  canonical=name
  k=index[town,canonical];v=[int(a[i].replace(',','')) for i in (1,2,3,10,6,4,5)]
  assert k not in seen and v==expected[k],(page,line,k,v,expected[k])
  assert sum(v[:3])==v[5] and v[5]+v[6]==v[4] and v[4]<=v[3]
  seen[k]=(page,line,name,v)
assert seen.keys()==roster.keys()-{city}
villages={k:w for k,w in seen.items() if k[4]!='0000'}
assert len(villages)==176 and len(seen)-len(villages)==13
roll=lambda xs:[sum(x[i] for x in xs) for i in range(7)]
for k,(*_,v) in seen.items():
 if k[4]=='0000':assert roll([r[-1] for kk,r in villages.items() if kk[:4]==k[:4]])==v
assert roll([x[-1] for x in villages.values()])==expected[city]==[121297,43879,4420,268817,174376,169596,4780]
out={'fieldOrder':['candidate_1_votes','candidate_2_votes','candidate_3_votes','registered_voters','ballots_cast','valid_votes','invalid_votes'],'parentTotal':expected[city],'villages':[{'sourceCode':''.join(k),'town':roster[k[:4]+('0000',)],'officialName':roster[k],'printedText':w[2],'page':w[0],'textLine':w[1],'values':w[3]} for k,w in sorted(villages.items())]}
(root/'hualien-verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('176 villages and 13 townships, 7 fields each, county aggregate exact',expected[city])
