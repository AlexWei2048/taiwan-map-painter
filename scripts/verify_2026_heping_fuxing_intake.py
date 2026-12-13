"""Replay the archived ballot-specific original sources; fail closed on any mismatch."""
from pathlib import Path
import json, tarfile, tempfile, shutil, subprocess, hashlib
from urllib.request import Request, urlopen
root=Path(__file__).resolve().parents[1]
specs=json.loads('''[{"pr":795,"head":"59f25962f85fcd9e742851956ed2928cbdccd75c","code":"66000","folder":"2026-taichung-heping-district-executive-village-returns","archive":"returns-originals.tar.gz","scopePR":792,"units":8,"stations":17,"cells":40,"parts":[1]},{"pr":791,"head":"19303ed2780c264b71b325ae5839944b920ba097","code":"68000","folder":"2026-taoyuan-fuxing-district-executive-village-returns","archive":"official-results-and-village-csv.tar.gz","scopePR":787,"units":10,"stations":11,"cells":10,"parts":[4,5]}]''')
for s in specs:
    src=root/'sources/history-expansion/research/'/s['folder']
    with tempfile.TemporaryDirectory() as tmp:
        work=Path(tmp)
        with tarfile.open(src/s['archive']) as archive:
            archive.extractall(work, filter='data')
        for name in ('verify.py','sources.json'):
            shutil.copyfile(src/name,work/name)
        sources=json.loads((work/'sources.json').read_text())
        for name, item in sources.items():
            dest=work/name
            if not dest.exists():
                if name=='history-2026.json':
                    dest.write_bytes(subprocess.check_output(['git','show','6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a:assets/history-2026.json'],cwd=root))
                else:
                    assert item['url'].startswith(('https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/','https://web.cec.gov.tw/','https://taiwanvotes.tw/'))
                    with urlopen(Request(item['url'],headers={'User-Agent':'IslandPalette original replay/1.0'}),timeout=120) as f:
                        dest.write_bytes(f.read())
            assert hashlib.sha256(dest.read_bytes()).hexdigest()==item['sha256'],name
        subprocess.run(['python','verify.py'],cwd=work,check=True)
        for name in ('metrics.json','station-returns.json','village-returns.json','page-index.json'):
            assert json.loads((work/'out'/name).read_text())==json.loads((src/name).read_text()),name
