import hashlib, json, subprocess, sys
from pathlib import Path
d = json.loads(Path(__file__).with_name('evidence.json').read_text())
catalog = json.loads(Path(sys.argv[1]).read_text())
sources = Path(sys.argv[2])
match, = [c for c in catalog['contests'] if c['id'] == d['contestId']]
assert match['date'] == d['date'] and match['nature'] == d['nature']
rows = match['partial_candidate_returns']['rows']
chg = d['change']
old, = [r for r in rows if r['name'] == chg['old']]
for key in ['number','votes','party']:
    assert old[key] is None
observed = set(d['districtQualificationOrder'])
baseline = {r['name'] for r in rows}
assert len(observed) == len(baseline) == len(rows) == 18
assert observed - baseline == {chg['proposed']} and baseline - observed == {chg['old']}
for doc in d['raw']:
    p = sources / doc['file']
    assert hashlib.sha256(p.read_bytes()).hexdigest() == doc['sha256']
doc = d['raw'][1]
page = str(doc['pdfPage'])
sub = subprocess.check_output(['pdftotext','-f',page,'-l',page,str(sources/doc['file']),'-'], text=True)
assert chg['proposed'] in sub
print('PASS: 18-name roster reconciliation (17 exact, 1 OCR correction); both PDF SHA-256 and 2014 locator verified')
