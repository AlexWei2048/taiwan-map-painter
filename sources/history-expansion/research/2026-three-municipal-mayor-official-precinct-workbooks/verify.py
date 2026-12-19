"""Reproduce 2026 municipal mayor precinct supplements; requires xlrd."""
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
from decimal import Decimal
import gzip,json,re,zipfile,xlrd

URL='https://vote.cec.gov.tw/home/assets/all.zip'
ZIP_HASH='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
F=Path('all-home.zip')
assert sha256(F.read_bytes()).hexdigest()==ZIP_HASH
z=zipfile.ZipFile(F)
assert z.testzip() is None
def read(n):
 p=Path(n)
 return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
def digest(p):return sha256(Path(p).read_bytes()).hexdigest()
history=read('history-2026.json')
out=Path('out');out.mkdir(exist_ok=True)
def write(n,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'),sort_keys=True)+'\n').encode()
 (out/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
def add(rows,k):
 c=Counter()
 for r in rows:c.update(r[k])
 return dict(c)
K=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','ballots_issued','unused_ballots','registered_voters']
def integer(s):
 assert re.fullmatch(r'[0-9][0-9,]*',s),s
 return int(s.replace(',',''))
def stat(values):
 s=dict(zip(K,map(integer,values[:7]),strict=True))
 v,i,c,d,e,f,g=s.values()
 assert v+i==c and c+d==e and e+f==g,(values,s)
 if g:assert abs(Decimal(values[7])-Decimal(100*c)/g)<=Decimal('0.00501')
 return s

metrics={};manifest={}
for code,city,expected,expectedVill in [('64000','高雄市',2089,893),('66000','臺中市',1980,625),('67000','臺南市',1563,650)]:
 prefix=f'縣表3-1-{code}'
 path,= [n for n in z.namelist() if n.split('/')[-1].startswith(prefix)]
 raw=z.read(path); sh=xlrd.open_workbook(file_contents=raw).sheet_by_name(city)
 title=sh.cell_value(0,0);assert title==f'115年{city}市長選舉候選人在各投開票所得票數一覽表'
 assert sh.row_values(1)[:3]==['行政區別','村里別','投開票所別']
 firstA,=[i for i,v in enumerate(sh.row_values(1)) if '有效票數' in v]
 baseline={str(r['number']):r for r in history['rows'] if r['candidateId'].startswith(f'mayor:{code}:') and r['level']=='county'}
 candidates={}
 for cell in sh.row_values(2)[3:firstA]:
  no,name,party=cell.split('\n')
  candidates[no]=dict(nameOriginal=name,partyOriginal=party,candidateId=baseline[no]['candidateId'],ballotNumber=no)
 assert candidates.keys()==baseline.keys()
 byStation={r['station']:r for r in read(f'{code}-station-statistics.json.gz')}
 refVill=read(f'{code}-village-returns.json.gz')
 excl=read('excluded-64000.json')['completedNewAdministrativeDistricts'] if code=='64000' else []
 oldfiles=sorted(str(f) for f in Path('.').glob('precinct-votes-*.json.gz')) if code=='64000' else []
 old={r['station']:r['candidateVotes'] for f in oldfiles for r in read(f)}
 assert len(old)==(682 if code=='64000' else 0)
 town=None; stations={}; towns=defaultdict(list); villages=defaultdict(list); sums={}; aliases=[]
 for i in range(5,sh.nrows):
  a,b,sid,*v=sh.row_values(i)
  if not any([a,b,sid,*v]): continue
  votes={c['candidateId']:integer(x) for c,x in zip(candidates.values(),v[:firstA-3],strict=True)}
  stats=stat(v[firstA-3:]); assert sum(votes.values())==stats['valid_votes'],(i+1,a,b,sid)
  if a:
   assert not (b or sid) and a not in sums,(i,a,b,sid)
   town=a;sums[town]={'candidateVotes':votes,'statistics':stats};continue
  assert town and b and sid.isdecimal() and sid.zfill(4) not in stations,(i,town,b,sid)
  k=sid.zfill(4);r=byStation[k];assert r['town']==town,(i,town,r)
  if r['village']!=b:aliases.append(dict(row=i+1,station=k,town=town,originalVillage=b,priorVillage=r['village']))
  assert r['statistics']=={key:stats[key] for key in r['statistics']},(i,r,stats)
  row={'electionDate':'2026-11-28','countyCode':code,'office':'mayor','electorate':'regional','contestId':f'mayor:{code}','unit':'precinct','station':k,'town':town,'village':r['village'],'villageOriginal':b,'townCecId':r['townCecId'],'villageCecId':r.get('villageCecId'),'referenceMapId':r.get('referenceMapId'),'candidateVotes':votes,'statistics':r['statistics'],'originalRow':i+1,'originalExtraBallotStats':{key:stats[key] for key in K if key not in r['statistics']}}
  stations[k]=row;towns[town].append({**row,'statistics':stats});villages[town,r['village']].append(row)
  if town in excl:assert old[k]==votes,(town,k)
 assert len(stations)==len(byStation)==expected and stations.keys()==byStation.keys()
 for t,rows in towns.items():
  for field in ['candidateVotes','statistics']: assert add(rows,field)==sums[t][field],(city,t,field)
 assert len(villages)==len(refVill)==expectedVill
 for ref in refVill:
  key=(ref['town'],ref['village']); rows=villages[key]
  assert set(ref['stationNumbers'])=={r['station'] for r in rows},(city,key)
  for field in ['candidateVotes','statistics']: assert add(rows,field)==ref[field],(city,key,field,add(rows,field),ref[field])
 totals=add(stations.values(),'candidateVotes')
 assert totals=={r['candidateId']:r['votes'] for r in baseline.values()}
 new=[v for k,v in sorted(stations.items()) if k not in old]
 assert len(new)==expected-len(old)
 inv=sum(1 for v in new if not v['statistics']['registered_voters'])
 for off in range(0,len(new),650):
  write(f'{code}-precinct-{off//650+1:02}.json.gz',new[off:off+650])
 write(f'{code}-village-label-variants.json',aliases)
 manifest[code]={'member':path,'memberSha256':sha256(raw).hexdigest(),'sheet':city,'title':title,'candidateHeaderExcelRow':3,'candidates':candidates,'baselineFiles':{n:digest(n) for n in [f'{code}-station-statistics.json.gz',f'{code}-village-returns.json.gz',*oldfiles]}}
 metrics[code]=dict(city=city,stationsWorkbook=expected,prior682StationsCompared=len(old),newPrecincts=len(new),candidateCellsNew=len(new)*len(candidates),villagesReconciled=expectedVill,townTotalsVerified=len(towns),newZeroRegisteredStations=inv,cityStatistics=add(stations.values(),'statistics'),cityCandidateTotals=totals,originalVillageLabelVariants=len(aliases),exactElectionDayBoundariesConfirmed=False)
write('sources.json',dict(url=URL,zipSha256=ZIP_HASH,zipMemberCount=len(z.namelist()),historyMainHash=digest('history-2026.json'),cities=manifest))
write('metrics.json',metrics)
print(json.dumps(metrics,ensure_ascii=False,indent=2))
