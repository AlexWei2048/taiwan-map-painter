"""CEC Table 3-2: preserve exact printed precinct and geography per ballot."""
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
from decimal import Decimal
import gzip,json,re,zipfile,xlrd,sys

URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_HASH='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
F=Path('all-home.zip')
assert sha256(F.read_bytes()).hexdigest()==ZIP_HASH
z=zipfile.ZipFile(F)
assert z.testzip() is None
m=json.loads(Path('history-2026.json').read_bytes())
out=Path('out-council');out.mkdir(exist_ok=True)
def write(n,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n').encode()
 (out/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
def add(rows,k):
 c=Counter()
 for r in rows:c.update(r[k])
 return dict(c)
K=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','ballots_issued','unused_ballots','registered_voters']
def integer(s):
 assert isinstance(s,str) and re.fullmatch(r'[0-9][0-9,]*',s),s
 return int(s.replace(',',''))
def stat(values):
 s=dict(zip(K,map(integer,values[:7]),strict=True))
 v,i,c,d,e,f,g=s.values()
 assert v+i==c and c+d==e and e+f==g,(values,s)
 if g:assert abs(Decimal(values[7])-Decimal(100*c)/g)<=Decimal('0.00501')
 return s
expectedCities={'63000':('臺北市',1790,8),'68000':('桃園市',1479,14),'66000':('臺中市',1980,17),'67000':('臺南市',1563,13),'64000':('高雄市',2089,15),'10007':('彰化縣',1087,10),'10005':('苗栗縣',508,8),'10004':('新竹縣',492,14),'10008':('南投縣',496,8),'10010':('嘉義縣',540,7),'10017':('基隆市',288,9),'10018':('新竹市',359,7),'10014':('臺東縣',236,16),'10002':('宜蘭縣',436,13)}
cities=sys.argv[1:] or ['10007']
for code in cities:
 city,expAll,expSheets=expectedCities[code]
 path,=[n for n in z.namelist() if n.split('/')[-1].startswith(f'縣表3-2-{code}')]
 raw=z.read(path);w=xlrd.open_workbook(file_contents=raw)
 assert len(w.sheets())==expSheets
 refs={r['candidateId']:r for r in m['rows'] if r['candidateId'].startswith(f'council:{code}:') and r['level']=='district'}
 meta={};coverage=[];metrics=Counter();stationScopes=defaultdict(set);regionalStation=[]
 for d,sh in enumerate(w.sheets(),1):
  assert sh.name==f'第{d}選舉區'
  title=sh.cell_value(0,0); assert title==f'115年{city}議會議員選舉第{d}選舉區候選人在各投開票所得票數一覽表',(sh.name,title)
  assert sh.row_values(1)[:3]==['行政區別','村里別','投開票所別']
  firstA,=[i for i,v in enumerate(sh.row_values(1)) if '有效票數' in v]
  baseline={str(r['number']):r for k,r in refs.items() if k.split(':')[2]==f'{d:02}'}
  ballot,={r['electorate'] for r in baseline.values()}
  cand={}
  for cell in sh.row_values(2)[3:firstA]:
   no,name,party=cell.split('\n')
   cand[no]=dict(nameOriginal=name,partyOriginal=party,candidateId=baseline[no]['candidateId'],ballotNumber=no)
  assert cand.keys()==baseline.keys()
  assert [q['ballotNumber'] for q in cand.values()]==[str(i) for i in range(1,len(cand)+1)]
  town=None; records=[]; towns=defaultdict(list); sums={}; continuations=0
  for i in range(5,sh.nrows):
   a,b,sid,*v=sh.row_values(i)
   if not any([a,b,sid,*v]):continue
   if b and not (a or sid or any(v)):
    assert records and records[-1]['townOriginal']==town,(code,d,i,b)
    records[-1]['villageOriginalLines'].append(b);records[-1]['originalExcelRows'].append(i+1);continuations+=1
    continue
   if not any(v):
    raise ValueError((code,d,i+1,a,b,sid,v))
   votes={c['candidateId']:integer(x) for c,x in zip(cand.values(),v[:firstA-3],strict=True)}
   stats=stat(v[firstA-3:]); assert sum(votes.values())==stats['valid_votes'],(i+1,a,b,sid)
   if a:
    assert not (b or sid) and a not in sums,(code,d,i,a,b,sid)
    town=a;sums[town]={'candidateVotes':votes,'statistics':stats};continue
   assert town and b and sid.isdecimal(),(code,d,i,town,b,sid)
   k=sid.zfill(4)
   assert k not in stationScopes[d],(code,d,k)
   stationScopes[d].add(k)
   if ballot=='regional':regionalStation.append(k)
   record=dict(electionDate='2026-11-28',countyCode=code,office='council',electorate=ballot,contestId=f'council:{code}:{d:02}',unit='precinct',station=k,townOriginal=town,villageOriginalLines=[b],originalExcelRows=[i+1],originalSheet=sh.name,candidateVotes=votes,statistics=stats)
   records.append(record);towns[town].append(record)
  assert records and towns.keys()==sums.keys()
  for t,rows in towns.items():
   for field in ('candidateVotes','statistics'):assert add(rows,field)==sums[t][field],(code,d,t,field)
  totals=add(records,'candidateVotes')
  assert totals=={r['candidateId']:r['votes'] for r in baseline.values()},(code,d,totals,baseline)
  coverage.append(dict(district=d,ballot=ballot,stations=len(records),candidateCells=len(records)*len(cand),originalCompositeOrWrappedRowCount=continuations,townSubtotals=len(towns),totals=add(records,'statistics'),candidateTotals=totals))
  meta[sh.name]=dict(title=title,candidateHeaderExcelRow=3,candidates=cand)
  for key,q in [('stationBallotRows',len(records)),('candidateCells',len(records)*len(cand)),('townSubtotals',len(towns)),('continuationLines',continuations),('candidates',len(cand))]:metrics[key]+=q
  # Each sheet is one legal ballot and evolves independently. Do not assign precinct rows to a village here.
  write(f'{code}-{d:02}-precinct.json.gz',records)
 assert len(regionalStation)==len(set(regionalStation))==expAll,(code,len(regionalStation),len(set(regionalStation)),expAll)
 assert all(1<=int(k)<=expAll for keys in stationScopes.values() for k in keys)
 assert all(len(b)==expAll for d,b in [('city',set.union(*stationScopes.values()))])
 write(f'{code}-reconciliation.json',dict(city=city,councilDistricts=expSheets,physicalStations=expAll,metrics=metrics,workbook=URL,zipSha256=ZIP_HASH,member=path,memberSha256=sha256(raw).hexdigest(),ballotSheets=meta,coverage=coverage,priorMainSHA256=sha256(Path('history-2026.json').read_bytes()).hexdigest(),verifiedElectionDayBoundary=False))
 print(code,dict(metrics))
