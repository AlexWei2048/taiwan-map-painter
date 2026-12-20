import csv,gzip,hashlib,io,json,tarfile,collections
from pathlib import Path
import xlrd
read=lambda p:Path(p).read_bytes()
sha=lambda b:hashlib.sha256(b).hexdigest()
z=tarfile.open('intake-csv.tar.gz')
rows=lambda n:csv.DictReader(io.StringIO(z.extractfile(n).read().decode('utf-8-sig')))
assert sha(read('intake-csv.tar.gz'))=='a58d230167c538b1de282874cbfecdbf24c92afecf25b103a8623e2d20dc73a7'
o=gzip.decompress(read('cec-66000-council.xls.gz'))
assert sha(o)=='d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'
w=xlrd.open_workbook(file_contents=o)
m=json.loads(read('2026-council-intake.json')); by={};public={}
for f in ['2026-council-intake.json']+[Path(x['file']).name for x in m['files']]:
 b=read(f);assert b==read('public-'+f)
 public[f]=sha(b)
for j in m['files']:
 f=Path(j['file']).name
 assert j['sha256']==public[f]
 for a in json.loads(read(f))['stations']:
  if a['countyCode']!='66000':continue
  k=(j['ballot'],a['contestId'],a['station'])
  assert k not in by
  by[k]=a
def key(r):return (r['ballot'],r['district_id'],r['station'])
def cell(r):
 s=w.sheet_by_name(r['source_sheet'])
 c=0
 for l in r['source_excel_column']:c=26*c+ord(l)-64
 v=s.cell_value(int(r['source_excel_row'])-1,c-1)
 return int(str(v).replace(',','')) if isinstance(v,str) else int(v)
cnt=collections.Counter();seen=collections.defaultdict(list);hc=0
for r in rows('station-candidate-votes.csv'):
 k=key(r); v=int(r['votes']); assert cell(r)==v
 a=by[k]
 assert (a['townOfficial'],a['sourceSheet'],a['sourceRow'])==(r['town_name'],r['source_sheet'],int(r['source_excel_row'])),k
 seen[k].append([r['candidate_id'],int(r['ballot_number']),v,r['source_excel_column']])
 cnt[k[0]]+=1
assert seen.keys()==by.keys()
for k,a in by.items():assert sorted(seen[k])==sorted(a['votes']),k
for r in rows('station-voting-statistics.csv'):
 k=key(r);a=by[k]
 assert all(a['statistics'][f]==int(r[f]) for f in a['statistics']),k
 assert a['unitId']==(r['unit_id'] or None),k
for r in rows('held-d4-opening-only/station-candidate-votes.csv'):
 assert key(r) not in by and r['district_id']=='council:66000:04' and cell(r)==int(r['votes']);hc+=1
assert cnt=={'regional':13058,'plains':3960,'mountain':6740} and hc==1440 and len(by)==5780
print(json.dumps(dict(counts=cnt,stationRows=len(by),statistics=4*len(by),heldOpeningCells=hc,workbookSha256=sha(o),packageSha256=sha(read('intake-csv.tar.gz')),publicAssets=public),ensure_ascii=False))
