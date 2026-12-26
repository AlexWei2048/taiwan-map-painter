"""Run from repository root. Without --apply this only verifies."""
from pathlib import Path
import csv,json,hashlib,gzip,sys,io,tarfile
from urllib.parse import quote
from collections import defaultdict,Counter
if not __debug__:raise RuntimeError('run without -O')
def digest(buf):return hashlib.sha256(buf).hexdigest()
def add(table,key,value):
 assert key not in table,key
 table[key]=value
def rows(b):return csv.reader(io.StringIO(b.decode('utf-8-sig')))
src=Path('sources/villages/raw/2022/township/D1')
raw={p.name:gzip.open(p,'rb').read() for p in src.glob('*.gz')}
names={};votes=defaultdict(dict);stats={};changes={}
for r in rows(raw['elcand.csv.gz']):add(names,(':'.join(r[:4]),r[5]),r[6])
for r in rows(raw['elctks.csv.gz']):
 if r[5]=='0000':add(votes[':'.join(r[:5])],r[6],int(r[7]))
for r in rows(raw['elprof.csv.gz']):
 if r[5]=='0000':add(stats,':'.join(r[:5]),list(map(int,r[6:10])))
aliases={('10010110','1','嚴珮\ue040','严珮瑜'):'嚴珮瑜',('10013080','1','藍\ue018信','蓝聪信'):'藍聰信'}
used=Counter();pins={}
manifest=json.load(open('assets/village-elections/manifest.json'))
dataset=next(d for d in manifest['datasets'] if d['id']=='2022-township-regional')
archive=Path(__file__).with_name('town.tar.gz')
assert digest(archive.read_bytes())=='855be510bb7c1c67674218f9a2df7ce4d60b3c83b4721cf74bc41f74931d4c08'
with tarfile.open(archive) as tf:
 for entry in dataset['counties']:
  code=entry['code']
  p=Path(entry['file']);s=json.loads(p.read_text())
  assert s['electionDate']=='2022-11-26' and s['office']=='township' and s['ballot']=='regional' and s['countyCode']==code
  assert all(digest(raw[Path(x['file']).name])==x['sha256'] for x in s['provenance'])
  buf=tf.extractfile('./'+code+'.csv').read()
  county=s['units'][0]['countyOfficial']
  url='https://www.taiwanvotes.tw/data/csv/'+quote('鄉鎮市長_2022_'+county+'.csv')
  tv={};cands={c['id']:c for c in s['candidates']}
  for r in csv.DictReader(io.StringIO(buf.decode('utf-8-sig'))):
   assert r['縣市']==county and r['選舉名稱']=='2022年鄉鎮市長選舉' and r['屆期']=='2022' and r['選區']==r['鄉鎮市區']
   add(tv,(r['鄉鎮市區'],r['村里'],r['號次']),(r['候選人'],int(r['得票數'])))
  count=len(tv);towns=defaultdict(Counter);townstats=defaultdict(lambda:[0]*4)
  for u in s['units']:
   key=u['id'];town=key.rsplit(':',1)[0]
   assert u['sourceGroup']=='D1' and u['countyCode']==code and key.replace(':','').startswith(code)
   actual={}
   for cid,v in u['votes']:
    c=cands[cid];n=c['number']
    assert c['contestId']==u['contestId']
    name=names[town,n];a=(u['townCode'],n,name,c['name'])
    if a in aliases:used[a]+=1
    k=(u['townOfficial'],u['nameOfficial'],n)
    assert tv.pop(k)==(aliases.get(a,name),v),k
    add(actual,n,v)
   values=[u['statistics'][i] for i in ('valid_votes','invalid_votes','ballots_cast','registered_voters')]
   assert actual==votes[key] and stats[key]==values and sum(actual.values())==values[0] and values[0]+values[1]==values[2]<=values[3]
   towns[town].update(actual)
   townstats[town]=[x+y for x,y in zip(townstats[town],values)]
  assert not tv
  for town in towns:
   assert dict(towns[town])==votes[town+':0000'] and townstats[town]==stats[town+':0000'],town
  assert [sum(col) for col in zip(*townstats.values())]==stats[code[:2]+':'+code[2:]+':00:000:0000']
  proof=dict(status='record',url=url,sha256=digest(buf),matchingCells=count,sameSourceFamilyAsCEC=True)
  pins[code]=dict(**proof,towns=len(towns),units=len(s['units']))
  ver=s['verification']
  assert ver['taiwanvotes'] in ({'status':'unchecked'},proof)
  ver['taiwanvotes']=proof
  note=' TaiwanVotes逐原统计单元、号次、姓名和得票核对一致，可能与中选会同源。政大另待查。'
  if note not in ver['decision']:ver['decision']+=note
  changes[p]=s
assert len(changes)==13 and set(used)==set(aliases)
print(len(changes),[sum(p[k] for p in pins.values())for k in ['towns','units','matchingCells']],used)
if '--apply' in sys.argv:
 for p,s in changes.items():p.write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
