from pathlib import Path
from lxml import html
import gzip,json,hashlib,collections,sys
W=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.')
def z(p):return json.load(gzip.open(W/p,'rt'))
idx=z('official-page-index.json.gz')
a=z('original-village-units.json.gz')
s=z('station-ballot-statistics.json.gz')
main=json.load(open(sys.argv[2] if len(sys.argv)>2 else '/tmp/island0300/assets/history-2026.json'))
def lines(f):
 k='raw/'+f; b=(W/k).read_bytes()
 rec=idx.get(f) or idx.get(k)
 assert rec and hashlib.sha256(b).hexdigest()==rec['sha256'],f
 e=html.fromstring(b.decode('utf-8-sig'))
 return [[c.text_content().strip() for c in t.xpath('td')] for t in e.xpath('//tbody/tr')]
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
i=lambda x:int(x.replace(',',''))
for d,e,n in [(12,'plains','T2'),(13,'mountain','T3')]:
 cid=f'council:67000:{d}'
 st=[r for r in s if r['contestId']==cid]; v=[r for r in a if r['contestId']==cid]
 fixed={r['number']:r['candidateId'] for r in main['rows'] if r['level']=='district' and r['candidateId'].startswith(cid+':')}
 csv_by_town=collections.defaultdict(collections.Counter)
 node_by_town=collections.defaultdict(list)
 for r in v:csv_by_town[r['town']].update(r['candidateVotes'])
 for x in st:node_by_town[(x['townCecId'],x['town'])].append(x)
 assert len(node_by_town)==37
 cmp={}
 byid={}
 for (t,town),records in node_by_town.items():
  cv=lines(f'{n}_67000{d:02}{t}0000000.html')
  stats=lines(f'ST_67000{d:02}{t}0000000.html')
  tup=dict((r[0],list(map(i,r[1:5]))) for r in stats)
  assert len(tup)==len(stats)
  for r in records:
   sid=r['station']; assert sid not in byid and tuple(r['statistics'][k] for k in K)==tuple(tup.pop(sid)),(t,sid)
   byid[sid]=r
  assert list(tup)==['總計']
  assert {fixed[r[1]]:i(r[4]) for r in cv}==dict(csv_by_town[town]),town
  assert sum(csv_by_town[town].values())==tup['總計'][2],town
  cmp[town]={'votes':dict(csv_by_town[town]),'statistics':dict(zip(K,tup['總計']))}
 taken=set(); full=[]
 for x in v:
  f=x.get('fullyMappedStatistics')
  if f is None:continue
  ids=x['mappedStationNumbers']
  assert len(set(ids))==len(ids) and not taken.intersection(ids)
  rows=[byid[i] for i in ids]
  assert all(q['town']==x['town'] and q['originalUnitLabel']==x['rawVillageLabel'] for q in rows)
  assert {k:sum(q['statistics'][k] for q in rows) for k in K}==f
  taken.update(ids);full.append(x)
 print(e,len(cmp),len(st),len(full),sum(x['unit']=='village' for x in full),sum(len(x['candidateVotes']) for x in full))
 print('scope withheld station 0423:',[x for x in st if x['station']=='0423'][0]['scopeStatus'])
