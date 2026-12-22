"""Independent #864 scope replay, using the fixed local notice and actual formal precinct files."""
import argparse,collections as C,hashlib,json,re,zipfile,xml.etree.ElementTree as E
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('ods',type=Path);p.add_argument('repo',type=Path);a=p.parse_args()
assert hashlib.sha256(a.ods.read_bytes()).hexdigest()=='88da18ae2d5d8dc8294f5f7a6a3ba0a78f8dff675d731ea208f97f10e69d55fc'
T='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}';xml=E.fromstring(zipfile.ZipFile(a.ods).read('content.xml'))
tab=next(t for t in xml.iter(T+'table') if t.attrib.get(T+'name')=='高雄市')
notice={}
for row in tab.iter(T+'table-row'):
 cells=[]
 for cell in row:
  v=' '.join(''.join(p.itertext()) for p in cell if p.tag.endswith('}p')).strip()
  cells.extend([v]*min(6,int(cell.attrib.get(T+'number-columns-repeated',1))))
  if len(cells)>=6:break
 if len(cells)<6 or not re.fullmatch(r'\d{4}',cells[1]):continue
 assert cells[1] not in notice
 notice[cells[1]]=('那瑪夏區' if cells[0]=='那瑪夏' else cells[0],[int(x.replace(',','')) for x in cells[2:6]])
assert len(notice)==2089
formal=json.load(open(a.repo/'assets/history-2026.json'))
parents={c['contest_id']:c['registered_voters'] for c in formal['contests']}
for i,(b,name) in enumerate([('mayor','2026-mayor-five-city-regional.json'),('regional','2026-council-regional.json'),('plains','2026-council-plains.json'),('mountain','2026-council-mountain.json')]):
 d=json.load(open(a.repo/'assets/village-precincts'/name));rows={r['station']:r for r in d['stations'] if r['countyCode']=='64000'};assert set(rows)==set(notice)
 g=C.Counter();towns=set()
 for station,(t,counts) in notice.items():
  row=rows[station];v=row['statistics']['registered_voters'];rt=row['townOfficial'];rt='那瑪夏區' if rt=='那瑪夏' else rt
  assert (v,rt)==(counts[i],t),(b,station)
  g[row['contestId']]+=v;towns.add(t)
 assert len(towns)==38 and all(parents[k]==v for k,v in g.items())
 print(b,len(rows),sum(g.values()),len(g),'formal contests / 38 towns matched')
