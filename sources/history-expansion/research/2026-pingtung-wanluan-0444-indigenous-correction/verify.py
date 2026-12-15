"""Reproduce only the correction and two station controls, with pinned public inputs."""
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen
import zipfile
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
manifest = json.loads((HERE / 'sources.json').read_text())
output = json.loads((HERE / 'scope-correction.json').read_text())
def get(name):
    s = manifest[name]
    with urlopen(s['url'], timeout=45) as r:
        raw = r.read()
    if 'sha256' in s:
        assert hashlib.sha256(raw).hexdigest() == s['sha256'], name
    return raw

def page(raw, n):
    return subprocess.check_output(['pdftotext', '-layout', '-f', str(n), '-l', str(n), '-', '-'], input=raw).decode()

amend = page(get('signed_attachment_table'), 1)
a, b = [s for s in amend.splitlines() if re.match(r'\s*0444\s', s)]
assert re.search('赤山村\\s+11-18 鄰\\s+德榮村\\s+11-18 鄰\\s+更正前', a)
assert re.search('赤山村\\s+11-18 鄰\\s+赤山村\\s+11-18 鄰\\s+更正後', b)
with zipfile.ZipFile(io.BytesIO(get('editable_duplicate'))) as archive:
    root = ET.fromstring(archive.read('content.xml'))
    tables = [elem for elem in root.iter() if elem.tag.endswith('}table-row')]
    rows = [[''.join(c.itertext()).strip() for c in el] for el in tables]
    both = [r for r in rows if r and r[0] == '0444']
    assert len(both) == 2 and [r[3:9] for r in both] == [
        ['赤山村', '11-18鄰', '德榮村', '11-18鄰', '平原及山原', '更正前'],
        ['赤山村', '11-18鄰', '赤山村', '11-18鄰', '平原及山原', '更正後']]
assert output['before'] == {'village':'德榮村','neighborhoods':list(range(11,19))}
assert output['after'] == {'village':'赤山村','neighborhoods':list(range(11,19))}
assert output['general_scope_unchanged'] == output['after']
raw = get('official_returns')
for case, source in zip(output['checks'], ('repository_plains','repository_mountain'), strict=True):
    p = page(raw, case['pdf_page'])
    assert f"第{int(case['contest_id'].split(':')[-1])}選舉區" in p
    line, = [s for s in p.splitlines() if re.match(r'\s*赤山村\s+0444\s', s)]
    numbers = [int(x.replace(',', '')) for x in re.findall(r'\b[\d,]+\b', line)][1:-2]
    votes = list(case['candidate_votes'].values())
    v, inv, cast, held, issued, unused, electors = numbers[len(votes):]
    assert numbers[:len(votes)] == votes and sum(votes) == v
    assert v + inv == cast and cast + held == issued and issued + unused == electors
    rec, = [r for r in csv.DictReader(io.StringIO(get(source).decode('utf-8-sig')))
            if r['station'] == '0444' and r['contest_id'] == case['contest_id']]
    assert rec['historical_town'] == output['town'] and rec['reported_scope'] == output['after']['village']
    assert rec['candidate_votes_by_ballot_number'] == ';'.join(f'{k}:{n}' for k,n in case['candidate_votes'].items())
    for field, value in zip(('valid_votes','invalid_votes','ballots_cast','registered_voters'),(v,inv,cast,electors)):
        assert int(rec[field]) == case[field] == value
    assert int(rec['source_pdf_pages']) == case['pdf_page']
print('PASS: 1 corrected lot, 2 ballot types, 3 candidate vote cells and 8 control fields; no vote changes.')
