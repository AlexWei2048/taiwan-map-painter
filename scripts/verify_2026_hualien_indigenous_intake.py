from pathlib import Path
import json, gzip, tarfile, tempfile, shutil, subprocess, hashlib
from urllib.request import Request, urlopen
root=Path(__file__).resolve().parents[1]
src=root/'sources/history-expansion/research/2026-hualien-indigenous-council-village-reconciliation/'
with tempfile.TemporaryDirectory() as t:
    work=Path(t)
    with tarfile.open(src/'ballot-scope-and-original-rows.tar.gz') as f:
        f.extractall(work,filter='data')
    for n in ('verify.py','sources.json'):
        shutil.copyfile(src/n,work/n)
    for n,x in json.loads((work/'sources.json').read_text()).items():
        p=work/n
        if not p.exists():
            if n=='history-2026.json':
                p.write_bytes(subprocess.check_output(['git','show','6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a:assets/history-2026.json'],cwd=root))
            else:
                assert x['url'].startswith(('https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/','https://info.cec.gov.tw/','https://taiwanvotes.tw/'))
                with urlopen(Request(x['url'],headers={'User-Agent':'IslandPalette original replay/1.0'}),timeout=120) as r:
                    p.write_bytes(r.read())
        assert hashlib.sha256(p.read_bytes()).hexdigest()==x['sha256'],n
    subprocess.run(['python','verify.py','10015'],cwd=work,check=True)
    for n in ('metrics.json','station-scope-evidence.json.gz','village-original-votes-and-evidence.json.gz','differences.json.gz'):
        def load(p):
            return json.loads(gzip.decompress(p.read_bytes()) if n.endswith('.gz') else p.read_bytes())
        assert load(work/'out'/n)==load(src/n),n
