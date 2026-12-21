import collections,csv,hashlib,json,re,subprocess
from pathlib import Path
root=Path('.')
hashes={'newtaipei-2018-4.pdf':'0e55472ae4879587b80ba25dd6416956eb7247d518ddcba01c5fe6b8335c923a','elcand.csv':'9d5989aa30e6753e54722d42a979d195d8bcac9cf399cf05424b7001860be9e7','elbase.csv':'ec4e06be3807d543b37980019a62124b8d9f14b4e15f5deec1c69f7856bb21d8','elprof.csv':'f6b8739d5d0fa74331ebf1fdff1a877f28e4426f444bf8a8282cf2fd16328715','elctks.csv':'fd8a3b34e4b379daeb3da40cdf45a2df681fc13b556c1b298845f96fefbb1998'}
for n,sha in hashes.items():
 assert hashlib.sha256((root/n).read_bytes()).hexdigest()==sha,n
def rows(name):
 with (root/(name+'.csv')).open(encoding='utf-8-sig') as f:
  seq=[[x.lstrip("'") for x in r] for r in csv.reader(f)]
 return [r for r in seq if r[:3]==['65','000','00']]
base,votes,profiles,candidates=map(rows,['elbase','elctks','elprof','elcand'])
assert sorted((int(r[5]),r[6]) for r in candidates)==[(1,'蘇貞昌'),(2,'侯友宜')]
city=('65','000','00','000','0000')
roster={tuple(r[:5]):r[5] for r in base}
assert len(roster)==len(base)==1062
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
expected={k:[count[k][1],count[k][2],*statistics[k]] for k in roster}
index={(roster[k[:4]+('0000',)],name):k for k,name in roster.items() if k!=city}
assert len(index)==1061
towns={n for k,n in roster.items() if k!=city and k[4]=='0000'}
parsed=subprocess.check_output(['pdftotext','-layout','-f','1','-l','37',str(root/'newtaipei-2018-4.pdf'),'-']).decode()
seen={};town=None
for page,pg in enumerate(parsed.split('\f'),1):
 for line,rec in enumerate(pg.splitlines(),1):
  if not re.search(r'\d+\.\d\d\s*$',rec):continue
  a=[re.sub(r'(?<=\d)\s+(?=[\d,.])','',x) for x in re.split(r'\s{2,}',rec.strip())]
  assert len(a)==11 and all(x.replace(',','').isdigit() for x in a[1:-1]),(page,line,rec)
  name=a[0]
  if name in towns:town=name
  # Only the original CEC PDF extraction encoding for this single exact roster key.
  canonical='石𥕢里' if (town,name)==('坪林區','石╖里') else name
  k=index[town,canonical];v=[int(a[i].replace(',','')) for i in (1,2,9,5,3,4)]
  assert k not in seen and v==expected[k],(page,line,k,v,expected[k])
  assert sum(v[:2])==v[4] and v[4]+v[5]==v[3] and v[3]<=v[2]
  seen[k]=(page,line,name,v)
assert seen.keys()==roster.keys()-{city}
villages={k:w for k,w in seen.items() if k[4]!='0000'}
assert len(villages)==1032 and len(seen)-len(villages)==29
roll=lambda xs:[sum(x[i] for x in xs) for i in range(6)]
for k,(*_,v) in seen.items():
 if k[4]=='0000':assert roll([r[-1] for kk,r in villages.items() if kk[:4]==k[:4]])==v
assert roll([x[-1] for x in villages.values()])==expected[city]==[873692,1165130,3264128,2089127,2038822,50305]
out={'fieldOrder':['candidate_1_votes','candidate_2_votes','registered_voters','ballots_cast','valid_votes','invalid_votes'],'parentTotal':expected[city],'villages':[{'sourceCode':''.join(k),'town':roster[k[:4]+('0000',)],'officialName':roster[k],'printedText':w[2],'page':w[0],'textLine':w[1],'values':w[3]} for k,w in sorted(villages.items())]}
(root/'newtaipei-verified.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('1032 villages and 29 townships, 6 fields each, county aggregate exact',expected[city])
