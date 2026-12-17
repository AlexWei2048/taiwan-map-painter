"""Validate image transcription and compare with the existing CEC digitization."""
import csv
import hashlib
import json
import sys
from decimal import Decimal
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[3]
config = json.loads((here / 'source.json').read_text(encoding='utf-8'))
rows = list(csv.DictReader((here / 'regional-rows.tsv').open(encoding='utf-8'), delimiter='\t'))
if len(sys.argv) > 1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == config['source']['sha256']

base = json.loads((repo / config['comparisonFile']).read_text(encoding='utf-8'))
districts = [d for d in base['districts'] if d['countyCode'] == config['countyCode']]
assert len(districts) == 7
assert len(rows) == len({(r['district'], r['town']) for r in rows}) == 36
assert sorted({int(r['printed_page']) for r in rows}) == config['source']['printedPages']
assert all(int(r['pdf_page']) + 408 == int(r['printed_page']) for r in rows)
core = ['registered_voters','ballots_cast','valid_votes','invalid_votes']
extra = ['issued_not_cast','issued_ballots','unused_ballots']
aliases = {(a['district'], a['townAsPrinted']): a['laterMirrorName'] for a in config['electionDayNames']}

for r in rows:
    for k in core + extra:
        r[k] = int(r[k])
    r['votes'] = list(map(int, r['votes_by_ballot_number'].split()))
    assert sum(r['votes']) == r['valid_votes']
    assert r['valid_votes'] + r['invalid_votes'] == r['ballots_cast']
    assert r['ballots_cast'] + r['issued_not_cast'] == r['issued_ballots']
    assert r['issued_ballots'] + r['unused_ballots'] == r['registered_voters']
    pct = Decimal(100) * r['ballots_cast'] / r['registered_voters']
    assert abs(Decimal(r['turnout_pct']) - pct) <= Decimal('0.005')

vote_counts = {'town': 0, 'district': 0}
seen_aliases = {}
totals = []
for idx, district in enumerate(districts, 1):
    assert int(district['code'].split('|')[-1]) == idx
    assert district['seats'] == config['districtSeatsAsPrinted'][idx-1]
    dd = [r for r in rows if int(r['district']) == idx]
    assert len(dd) == len(district['towns']) + 1
    towns = {t['town']: t for t in district['towns']}
    tr = next(r for r in dd if r['town'] == '合計')
    areas = [r for r in dd if r is not tr]
    totals.append(tr)
    page = 1 if idx < 4 else 2 if idx < 7 else 3
    assert all(int(r['pdf_page']) == page for r in dd)
    for r in dd:
        is_total = r is tr
        k = idx, r['town']
        name = aliases.get(k, r['town'])
        if name != r['town']:
            seen_aliases[k] = name
        m = district if is_total else towns.pop(name)
        vv = m['candidates'] if is_total else m['votes']
        assert [v['number'] for v in vv] == list(range(1, len(r['votes']) + 1))
        assert [v['votes'] for v in vv] == r['votes']
        assert all(r[k] == m[k] for k in core)
        vote_counts['district' if is_total else 'town'] += len(r['votes'])
    assert not towns
    assert all(sum(r[k] for r in areas) == tr[k] for k in core + extra)
    assert [sum(v) for v in zip(*(r['votes'] for r in areas), strict=True)] == tr['votes']

assert seen_aliases == aliases
county = next(c for c in base['counties'] if c['code'] == config['countyCode'])
assert all(sum(r[k] for r in totals) == county[k] for k in core)
print({'towns':len(rows)-len(totals), 'districts':len(totals), 'matchedVotes':vote_counts,
       'matchedCoreFields':len(rows)*len(core), 'additionalOptionalSourceCells':len(rows)*len(extra),
       'historicalLabelCorrections':len(seen_aliases), 'countyClosure':{k: county[k] for k in core}})
