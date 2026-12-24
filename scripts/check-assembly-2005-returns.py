"""Replay CEC N/C/D original returns against site data. Python 3.10+. Pass cache directory and --fetch to populate."""
import argparse, json, hashlib, pathlib, urllib.request, collections
from concurrent.futures import ThreadPoolExecutor
p=argparse.ArgumentParser()
p.add_argument('cache',type=pathlib.Path)
p.add_argument('--fetch',action='store_true')
args=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
a=json.loads((root/'assets/history-national-assembly-2005.json').read_bytes())
assert a['electionDate']=='2005-05-14' and a['year']==2005 and a['office']=='national-assembly' and a['electorate']=='party-list'
base='https://db.cec.gov.tw/static/elections/data/{}/ELC/N0/00/e479e53600167be4d5a9a9ac82948b3b/{}/{}.json'
args.cache.mkdir(parents=True,exist_ok=True)
hashes={}
def read(kind,level,key):
 url=base.format(kind,level,key)
 f=args.cache/(kind+level+key+'.json')
 if not f.exists() and args.fetch:
  with urllib.request.urlopen(url,timeout=45) as stream:f.write_bytes(stream.read())
 b=f.read_bytes()
 hashes[url]=hashlib.sha256(b).hexdigest()
 d=json.loads(b)
 assert list(d)==[key]
 return d[key]
stats=['registered_voters','ballots_cast','valid_votes','invalid_votes']
source=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
parties=[l['name'] for l in sorted(a['lists'],key=lambda l:l['number'])]
def area(r):return tuple(r[k] for k in ('prv_code','city_code','area_code','dept_code','li_code'))
def collect(level,key='00_000_00_000_0000',county=''):
 rows=read('profiles',level,key)
 votes=read('tickets',level,key)
 assert len(rows)==len(set(map(area,rows))) and len(votes)==12*len(rows)
 output=[]
 for r in rows:
  v=sorted([x for x in votes if area(x)==area(r)],key=lambda x:x['cand_no'])
  assert all(x['area_name']==r['area_name'] and x['tbox_no']=='0000' for x in v)
  assert [x['cand_no'] for x in v]==list(range(1,13)) and [x['party_name'] for x in v]==parties
  assert r['li_code']=='0000' and r['tbox_no']=='0000' and (level!='D' or '_'.join(area(r)[:2])==key[:6])
  vals=[r[k] for k in source]+[x['ticket_num'] for x in v]
  assert all(type(n)==int and n>=0 for n in vals)
  assert sum(vals[4:])==vals[2] and vals[1]==vals[2]+vals[3]<=vals[0]
  output.append([county or r['area_name'],r['area_name'] if county else '',*vals])
 return rows,output
_,n=collect('N')
counties,c=collect('C')
with ThreadPoolExecutor(4) as pool:
 t=[row for _,rows in pool.map(lambda r:collect('D','_'.join(area(r)),r['area_name']),counties) for row in rows]
assert (len(n),len(c),len(t),len(hashes))==(1,25,368,54)
for row in c+n:
 kids=c if row in n else [x for x in t if x[0]==row[0]]
 assert kids and row[2:]==[sum(v) for v in zip(*(x[2:] for x in kids))]
def actual(r):
 v=sorted(r['votes'],key=lambda x:x['number'])
 assert [x['number'] for x in v]==list(range(1,13))
 return [r['county'],r['town'],*[r[k] for k in stats],*[x['votes'] for x in v]]
expected=sorted(n+c+t)
assert len({tuple(x[:2]) for x in expected})==394
for i,j in zip(expected,sorted(map(actual,[a['national']]+a['counties']+a['towns'])),strict=True):assert i==j,(i,j)
out=dict(date=a['electionDate'],scope='N0/00',sources=dict(sorted(hashes.items())),labels=parties,columns=['county','town']+stats+list(range(1,13)),rows=expected)
file=root/'sources/history-expansion/national-assembly-2005-direct-returns.json'
file.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print('CEC 54 files, 394 profiles, 4728 vote cells, 1576 statistics',hashlib.sha256(file.read_bytes().rstrip()).hexdigest())
# Independent village files have full original codes. No station inference.
def source_id(row):
 return ':'.join(area(row))
count=0
for shard in sorted((root/'assets/village-elections/2005-national-assembly-party').glob('*.json')):
 s=json.loads(shard.read_bytes())
 assert s['year']==2005 and s['ballot']=='party' and s['electionDate']==a['electionDate']
 def local(kind):
  p=next(p for p in s['provenance'] if '/'+kind+'/' in p['url'] and '/L/' in p['url'])
  url=p['url'];k=url.split('/')[-1].removesuffix('.json')
  assert url==base.format(kind,'L',k)
  f=args.cache/(kind+'L'+k+'.json')
  if not f.exists() and args.fetch:
   with urllib.request.urlopen(url,timeout=45) as stream:f.write_bytes(stream.read())
  b=f.read_bytes()
  assert hashlib.sha256(b).hexdigest()==p['sha256']
  return [r for rows in json.loads(b).values() for r in rows]
 pr=local('profiles');vs=local('tickets')
 prof={source_id(r):r for r in pr};val={(source_id(r),r['cand_no']):r for r in vs}
 assert len(prof)==len(pr)==len(s['units']) and len(val)==len(vs)==12*len(pr)
 assert set(prof)=={u['id'] for u in s['units']}
 bytown=collections.defaultdict(list)
 for u in s['units']:
  uid=u['id'];r=prof[uid];count+=1
  assert r['area_name']==u['nameOfficial']
  assert [u['statistics'][k] for k in stats]==[r[k] for k in source]
  votes={int(cid.split(':')[-1]):n for cid,n in u['votes']}
  assert sorted(votes)==list(range(1,13)) and len(u['votes'])==12
  for i,v in votes.items():
   row=val[uid,i]
   assert row['ticket_num']==v and row['area_name']==u['nameOfficial'] and row['party_name']==parties[i-1]
  bytown[area(r)[:4]].append([r[k] for k in source]+[votes[i] for i in range(1,13)])
 key='_'.join(area(pr[0])[:2])+'_00_000_0000'
 parents,rows=collect('D',key,'county')
 assert set(bytown)=={area(r)[:4] for r in parents}
 for parent,row in zip(parents,rows):
  assert row[2:]==list(map(sum,zip(*bytown[area(parent)[:4]])))
assert count==7785
print('CEC 50 village files,',count,'original units and all parent aggregates verified')
