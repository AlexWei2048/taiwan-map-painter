"""Run with a directory containing current94.json and the numbered later-year archive JSON files."""
import csv
import json
from pathlib import Path
import sys
root = Path(__file__).parent
doc = json.loads((root / 'evidence.json').read_text())
rows = doc['additions']
assert len(rows) == 6 == len({r['candidate_id'] for r in rows})
with (root / 'fields.csv').open(newline='') as f:
    reader = csv.DictReader(f)
    for row, csvrow in zip(rows, list(reader), strict=True):
        assert all(('' if row[k] is None else str(row[k])) == v for k,v in csvrow.items())
assets = Path(sys.argv[1])
for row in rows:
    cur, = [r for r in json.loads((assets / 'current94.json').read_text())['candidacies'] if r['candidacy_id']==row['candidate_id']]
    assert cur['candidate_name_official']==row['official_name'] and cur['gender'] is None
    assert row['proposed_gender']=='男'
    if row['support_asset_year']:
        later, = [r for r in json.loads((assets / (str(row['support_asset_year']) + '.json')).read_text())['candidacies'] if r['candidacy_id']==row['support_candidate_id']]
        assert later['candidate_name_official']==row['official_name'] and later['gender']==row['proposed_gender']
assert doc['open'] == ['鄭英治','陳萬允']
print('Six baseline blanks; five exact later-archive joins and one separately cited older+later bulletin linkage; CSV aligned.')
