"""Fetch the minimal fixed inputs listed in five-mayor-replay.json and rerun."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
from urllib.request import urlopen

here=Path(__file__).resolve().parent
manifest=json.loads((here/'five-mayor-replay.json').read_bytes())
repo='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
root,out=map(Path,sys.argv[1:3])
root.mkdir()
base=manifest['baseline']
heads=manifest['priorResearchHeads']
prefix='sources/history-expansion/research'
dirs={814:'2026-taipei-mayor-remaining-precinct-candidate-returns',
      815:'2026-taoyuan-mayor-precinct-candidate-returns',
      816:'2026-kaohsiung-mayor-precinct-candidate-returns-seven-districts',
      817:'2026-three-municipal-mayor-official-precinct-workbooks'}
tasks=[]
def put(sha,rel,dest):
    tasks.append((repo+sha+'/'+rel,root/dest))
for p in ['assets/history-2026.json','reports/village-precinct-intake.json']:
    put(base,p,'base/'+p)
for name in ['official-page-index.json.gz','station-statistics.json.gz',*(f'bundle-{i:02}.tar.gz' for i in range(8))]:
    p=f'{prefix}/2026-taipei-mayor-village-returns/{name}'
    put(base,p,'base/'+p)
for name,dest in [('reports/2026-taipei-mayor-0929-correction-20261202.json','0929.json'),
                  ('reports/village-2026-precincts.json','precincts.json')]:
    put(base,name,'shards/'+dest)
for co,batch in manifest['cities'].items():
    put(base,f'assets/village-elections/2026-mayor-regional/{co}.json',f'shards/{co}.json')
    for part in batch['researchPackages']:
        pr=part['pr']
        for name in [part['votes'],part['controls']]:
            p=f'{prefix}/{dirs[pr]}/{name}'
            put(heads[str(pr)],p,f'p{pr}/'+p)
tasks.append((manifest['officialZip']['url'],root/'all.zip'))
def fetch(job):
    url,path=job
    with urlopen(url,timeout=90) as response:
        data=response.read()
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(data)
with ThreadPoolExecutor(max_workers=8) as executor:
    list(executor.map(fetch,tasks))
subprocess.run([sys.executable,str(here/'replay-five-mayor.py'),str(root),str(out),base,
                *(heads[p] for p in ('814','815','816','817'))],check=True)
assert (out/'five-mayor-replay.json').read_bytes()==(here/'five-mayor-replay.json').read_bytes()
assert (out/'taipei-zhongshan-canonical.csv.gz').read_bytes()==(here/'taipei-zhongshan-canonical.csv.gz').read_bytes()
