"""From repo root: python check.py CSV_DIR [--apply]. Source URLs and hashes in pins.json."""
import csv,json,sys,gzip,hashlib
from pathlib import Path
from urllib.parse import quote
if not __debug__:raise RuntimeError('Do not use -O')
def rows(f):
 return csv.reader(gzip.open(source/(f+'.csv.gz'),'rt',encoding='utf-8-sig'))
def add(d,k,v):
 assert k not in d,k
 d[k]=v
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def verify(p):
 s=json.loads(p.read_text())
 assert s['electionDate']=='2024-01-13' and s['office']=='legislative' and s['ballot']==ballot and s['countyCode']==p.stem
 f=Path(sys.argv[1])/(ballot+'-'+p.stem+'.csv')
 county=s['units'][0]['countyOfficial']
 url='https://www.taiwanvotes.tw/data/csv/'+quote(category+'_2024_'+county+'.csv')
 tv={}
 with f.open(encoding='utf-8-sig') as stream:
  for r in csv.DictReader(stream):
   assert r['屆期']=='2024' and r['選舉名稱']=='2024年'+category+'選舉' and r['縣市']==county
   add(tv,(r['鄉鎮市區'],r['村里'],int(r['號次'])),(r['候選人'],int(r['得票數'])))
 n=len(tv)
 seen=set()
 for u in s['units']:
  uid=u['id']
  assert uid not in seen and uid.replace(':','').startswith(p.stem)
  seen.add(uid)
  stats=[u['statistics'][k] for k in ['valid_votes','invalid_votes','ballots_cast','registered_voters']]
  assert stats==prof[uid] and stats[0]+stats[1]==stats[2]<=stats[3]
  assert len(u['votes'])==len(cec[uid]) and sum(x[1] for x in u['votes'])==stats[0]
  for cid,v in u['votes']:
   number=int(cid.split(':')[-1])
   assert cec[uid][number]==v
   name=u['nameOfficial']
   if county=='臺南市' and u['townOfficial']=='安南區':name={'\ue006南里':'塭南里','公\ue006里':'公塭里'}.get(name,name)
   k=(u['townOfficial'],name,number)
   actual=tv.pop(k)
   assert actual==(names[cid],v),(k,actual,(names[cid],v))
 assert not tv and seen=={k for k in cec if k.replace(':','').startswith(p.stem)}
 evidence=dict(status='record',url=url,sha256=digest(f),matchingCells=n)
 assert s['verification']['taiwanvotes'] in ({'status':'unchecked'},evidence)
 assert s['verification']['cec']['status']=='record' and s['verification']['nccu']['status']=='unchecked'
 s['verification']['taiwanvotes']=evidence
 s['verification']['decision']='中选会原始格式与TaiwanVotes按当届县市、乡镇市区、原统计单元、候选人号次及姓名核票一致。四项统计核对中选会原表，合报不拆分。政大待查，不推定独立来源或当届边界。'
 changes[p]=s
 return dict(**evidence,units=len(seen),combined=sum(u['unitType']=='combined' for u in s['units']))
pins={};changes={}
for ballot,category in [('regional','區域立委'),('mountain','山地原住民立委'),('plains','平地原住民立委')]:
 source=Path('sources/villages/raw/2024')/ballot
 names={};cec={};prof={}
 for r in rows('elcand'):add(names,':'.join(r[:3]+[r[5]]),r[6])
 for r in rows('elctks'):
  if r[4]!='0000' and r[5]=='0000':add(cec.setdefault(':'.join(r[:5]),{}),int(r[6]),int(r[7]))
 for r in rows('elprof'):
  if r[4]!='0000' and r[5]=='0000':add(prof,':'.join(r[:5]),list(map(int,r[6:10])))
 for p in sorted((Path('assets/village-elections')/('2024-legislative-'+ballot)).glob('*.json')):
  if p.stem=='10016':continue
  try:pins[ballot+'-'+p.stem]=verify(p)
  except Exception as e:print(ballot,p.stem,repr(e))
print(len(pins),sum(x['units'] for x in pins.values()),sum(x['matchingCells'] for x in pins.values()))
pinfile=Path(__file__).with_name('pins.json')
assert json.loads(pinfile.read_text())==pins and len(pins)==63
if '--apply' in sys.argv:
 for p,s in changes.items():p.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
