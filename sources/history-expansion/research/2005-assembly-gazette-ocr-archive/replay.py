"""Read-only verification of visual decisions and same-election preliminary party list."""
import argparse
import hashlib
import json
from pathlib import Path
import re

p = argparse.ArgumentParser()
p.add_argument('main_asset', type=Path)
p.add_argument('live_asset', type=Path)
p.add_argument('gazette', type=Path)
p.add_argument('party_html', type=Path)
a = p.parse_args()
e = json.loads(Path(__file__).with_name('adjudication.json').read_text())
def sha(p):
    h = hashlib.sha256()
    with p.open('rb') as src:
        for chunk in iter(lambda: src.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()
assert sha(a.gazette) == e['gazette']['sha256']
assert sha(a.party_html) == e['partyRelease']['sha256']
assert sha(a.main_asset) == sha(a.live_asset) == e['asset']['sha256']
d = json.loads(a.main_asset.read_text())
assert d['electionDate'] == e['electionDate']
assert len(d['lists']) == 12 and sum(x['seats'] for x in d['lists']) == 300
assert sum(len(x['nominees']) for x in d['lists']) == 686
assert sum(y['elected'] is True for x in d['lists'] for y in x['nominees']) == 300
i = {}
for g in d['lists']:
    assert [n['nominationRank'] for n in g['nominees']] == list(range(1, len(g['nominees'])+1))
    i.update({(g['number'], n['nominationRank']): n for n in g['nominees']})
assert len(i) == 686
for r in e['imageGenderRulings']:
    n = i[(r['list'],r['rank'])]
    assert n['name'] == r['currentName'] and n['gender'] == r['printedGender']
    assert n['bulletinPdfPage'] == r['pdfPage'] and r['ocrGender'] != n['gender']
s = a.party_html.read_text()
s = s[s.index('1李桐豪（'):s.index('83秦金生(')+8]
rows = [(int(n), re.sub(r'\s+', '', v)) for n,v in re.findall(r'(\d{1,2})\s*([\u3400-\u9fff·‧． ]+?)\s*[（(]', s)]
assert [n for n,_ in rows] == list(range(1,84)), [n for n,_ in rows]
differences = [(n,v,i[(5,n)]['name']) for n,v in rows if v != i[(5,n)]['name']]
assert differences == [(34, '時龍棣','時龍棟')]
assert not e['productionCandidates']
print('PASS: seven printed gender dispositions; 83 same-party original-order controls, 82 exact / 1 spelling variant; 686 nominees / 300 elected; no production patch')
