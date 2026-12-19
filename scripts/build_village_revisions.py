"""Rebuild the survey register, preserving its separate dates and original codes."""
import csv
import gzip
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from extend_village_revisions_2026 import extend

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT/'sources/villages/raw/2026/boundary-review'
DEST = ROOT/'assets/village-history/changes-202511-202604.json'


def read(path):
    return json.loads(path.read_bytes())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def rebuild():
    index = read(ROOT/'sources/villages/2026-boundary-evidence.json')
    sources, rows, unique = {}, [], set()
    with tempfile.TemporaryDirectory() as folder:
        d = Path(folder)
        for f in RAW.glob('*.pdf.gz'):
            (d/f.stem).write_bytes(gzip.decompress(f.read_bytes()))
        for c in ['10002','68000','10005','65000','64000','10014','67000']:
            (d/('cec-'+c+'.json')).write_bytes((ROOT/f'assets/village-elections/2024-president-regional/{c}.json').read_bytes())
        for pr, package in index.items():
            base = ROOT/package['directory']
            for file, sha in package['sha256'].items():
                assert digest((base/file).read_bytes()) == sha
            args = ['nov2025.pdf','zhuangwei.pdf','cec-65000.json','cec-10002.json'] if pr=='690' else ['.']
            out = d/'checked.csv'
            subprocess.run([sys.executable,base/'verify.py',*args,out],cwd=d,check=True)
            assert out.read_bytes()==(base/'changes.csv').read_bytes()
            for r in csv.DictReader(out.open()):
                month = r.get('release_month','2025-11')
                filename = {'2025-11':'nov2025','2026-02':'feb','2026-04':'apr'}[month]+'.pdf'
                if month not in sources:
                    sources[month]=dict(original=str((RAW/(filename+'.gz')).relative_to(ROOT)),
                                        sha256=digest((d/filename).read_bytes()),researchPR=int(pr),handoff=package['handoff'])
                key = month,r['nlsc_village_code']
                assert key not in unique
                unique.add(key)
                legal = r.get('legal_effective_date_if_confirmed') or None
                if r['town_code']=='10002060' and month=='2025-11':
                    legal = read(base/'zhuangwei-relations.json')['legalNotice']['effectiveOn']
                rows.append(dict(release=month,page=int(r['source_pdf_page']),serial=int(r.get('notice_serial') or r['serial']),
                    county=r['county'],town=r['town'],townCode=r['town_code'],name=r['village'],nlscCode=key[1],
                    surveyDate=r['nlsc_revision_date'],legalEventDate=legal,action=r['change_original'],
                    label2024=r.get('cec_2024_president_unit_id') or r.get('cec_2024_unit_id') or None))
    assert len(rows)==820 and sum(bool(r['label2024']) for r in rows)==793
    return extend(dict(schemaVersion=1,sources=sources,geometryCertified=False,allowVoteAllocation=False,
                policy='测绘修正日与法定生效日分列。标签仅索引 2024 年领导人选举原表，不证明边界相同。',records=rows), ROOT)


if __name__=='__main__':
    data = rebuild()
    if '--check' in sys.argv:
        assert read(DEST)==data
    else:
        DEST.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
