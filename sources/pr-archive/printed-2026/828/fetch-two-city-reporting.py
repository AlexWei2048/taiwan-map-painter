"""Reproduce the two reporting-unit packs from frozen public inputs."""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
from urllib.request import urlopen

HERE=Path(__file__).resolve().parent
ROOT, OUTPUT=map(lambda p:Path(p).resolve(),sys.argv[1:3])
MAIN='45cc1b825c298e40649c4dead1d0473e5d9d07f0'
GITHUB='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
PREFIX='sources/history-expansion/research'
BATCHES={
    '67000':(828,'tainan','695d413d21bcd8086a84c5c716a75fb091441f72'),
    '68000':(830,'taoyuan','2f55d0e357e59ee14527bb44f00189d031a30bb2'),
}
ROOT.mkdir()
OUTPUT.mkdir()
tasks=[(ROOT/'all-home.zip','https://vote.cec.gov.tw/home/assets/all.zip')]
for f in ('assets/history-2026.json','assets/village-elections/manifest.json',
          'assets/village-precincts/2026-council-intake.json','assets/village-precincts/2026-council-plains.json',
          'assets/village-precincts/2026-council-mountain.json','reports/village-backfill-queue.json'):
    tasks.append((ROOT/'base'/f,GITHUB+MAIN+'/'+f))
for code,(pr,slug,head) in BATCHES.items():
    for f in ('verify-county.py','reconcile-cities.py','reference-inputs.tsv','metrics-and-sources.json',
              'new-original-report-unit-statistics.json.gz','scope-and-reporting-differences.json.gz'):
        tasks.append((ROOT/code/f,GITHUB+head+'/'+f'{PREFIX}/2026-{slug}-indigenous-official-report-unit-statistics/{f}'))
def fetch(t):
    file,url=t
    with urlopen(url,timeout=60) as r: blob=r.read()
    file.parent.mkdir(parents=True,exist_ok=True)
    file.write_bytes(blob)
with ThreadPoolExecutor(6) as ex: list(ex.map(fetch,tasks))
for code in BATCHES:
    wd=ROOT/code
    (wd/'all-home.zip').symlink_to(ROOT/'all-home.zip')
    (wd/'history-2026.json').symlink_to(ROOT/'base/assets/history-2026.json')
    for line in (wd/'reference-inputs.tsv').read_text().splitlines():
        name,url=line.split('\t')
        assert (name.startswith(('798-','790-')) and name.endswith('.json.gz') and '/' not in name
                and url.startswith(GITHUB))
        fetch((wd/'ref'/name,url))
    for f in ('verify-county.py','reconcile-cities.py'):
        subprocess.run([sys.executable,f,code],cwd=wd,check=True)
    out=OUTPUT/code
    subprocess.run([sys.executable,str(HERE/'two-city-reporting-replay.py'),str(ROOT/'base'),str(wd),
                    str(wd),str(out),MAIN,code],check=True)
    for f in ('reporting-units-v2.json','candidate-original-reporting-units-v2.json.gz'):
        assert (out/f).read_bytes()==(HERE/f'{code}-{f}').read_bytes(),(code,f)
