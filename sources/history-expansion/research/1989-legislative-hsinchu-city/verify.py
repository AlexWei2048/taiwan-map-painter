"""Read-only checks of local records against the existing 1989 archive."""
import csv
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
data = json.loads((ROOT / 'evidence.json').read_text())
archive = json.loads((ROOT.parents[1] / 'legislative-1989-secondary-staging.json').read_text())
yilan = json.loads((ROOT.parents[1] / 'legislative-1989-yilan-official-text.json').read_text())
fields = ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes')

def rows(filename):
    with (ROOT / filename).open(encoding='utf-8', newline='') as file:
        return list(csv.DictReader(file))

stats = {r['electorate']: r for r in rows('local-statistics.csv')}
assert len(stats) == 9
for row in stats.values():
    reg, ballots, valid, invalid = (int(row[k]) for k in fields)
    assert reg >= ballots == valid + invalid
    assert abs(100 * ballots / reg - float(row['turnout_percent_as_printed'])) < .011

votes = rows('candidate-evidence.csv')
claims = {r['key']: r for r in data['discrepancies']}
minority = {(c['electorate'], r['number']): r for c in yilan['otherElectorates'] for r in c['candidates']}
for electorate, size, difference in [('regional', 6, 49), ('plains', 5, -9), ('mountain', 6, 0)]:
    local = [r for r in votes if r['electorate'] == electorate]
    base = next(x for x in archive['contests'] if x['electorate'] == electorate
                and (electorate != 'regional' or x['county'] == '新竹市'))
    valid = int(stats[electorate]['valid_votes'])
    assert len(local) == size == len(base['candidates'])
    assert sum(int(r['hsinchu_city_votes_printed']) for r in local) - valid == difference
    for row, candidate in zip(local, base['candidates']):
        number = int(row['ballot_number'])
        assert (number, row['name']) == (candidate['number'], candidate['name'])
        if electorate == 'regional':
            assert int(row['existing_regional_votes']) == candidate['votes']
            assert (row['regional_elected_as_printed'] == 'True') == candidate['elected_as_listed']
        else:
            assert row['gender_printed'] == minority[electorate, number]['gender']
            assert not row['regional_elected_as_printed']
            assert not row['formal_recommendation_supported']
    if electorate == 'regional':
        assert all(int(stats[electorate][k]) == base['statistics'][k] for k in fields)
        assert sum(c['votes'] for c in base['candidates']) == valid
        assert len([r for r in local if r['vote_verification'] == 'conflict_keep_both']) == 2
    else:
        assert all(not r['existing_regional_votes'] for r in local)

assert claims['plains_local_candidate_votes']['difference'] == -9
assert [r['name'] for r in votes if r['incumbent_positive_evidence']] == ['蔡中涵']
assert [r['name'] for r in votes if r['formal_recommendation_supported']] == ['蔡仁堅', '許武勝']

if len(sys.argv) > 1:
    scans = Path(sys.argv[1])
    for record in data['source']['scans']:
        scan = (scans / (str(record['printed_page']) + '.jpg')).read_bytes()
        assert scan.startswith(b'\xff\xd8') and scan.endswith(b'\xff\xd9')
        assert record['sha256'] == hashlib.sha256(scan).hexdigest()
print('9 local statistics rows; 17 candidates; expected regional +49 and plains -9 retained; mountain balances.')
