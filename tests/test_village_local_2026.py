"""Source contracts for the accepted New Taipei and Kinmen 2026 mayor batch."""
import csv
import gzip
import hashlib
import io
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ['valid_votes', 'invalid_votes', 'ballots_cast', 'registered_voters']


def read(path):
    return json.loads((ROOT / path).read_text())


class Village2026(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.shards = [read('assets/village-elections/2026-mayor-regional/' + c + '.json') for c in ['65000', '09020']]
        cls.main = read('assets/history-2026.json')

    def test_raw_original_fingerprints(self):
        for shard in self.shards:
            for source in shard['provenance']:
                raw = gzip.decompress((ROOT / source['file']).read_bytes())
                self.assertEqual(hashlib.sha256(raw).hexdigest(), source['sha256'])
                self.assertEqual(source['delivery'], 'official_original')

    def test_all_county_town_profiles_and_candidacies(self):
        for shard in self.shards:
            for town in [None, *dict.fromkeys(u['town'] for u in shard['units'])]:
                units = [u for u in shard['units'] if town is None or u['town'] == town]
                profile = next(c for c in self.main['contests'] if c['contest_id'] == 'mayor:' + shard['countyCode']) if town is None else next(
                    p for p in self.main['townProfiles'] if p['office'] == 'mayor' and p['county'] == shard['county'] and p['town'] == town)
                for field in FIELDS:
                    self.assertEqual(sum(u['statistics'][field] for u in units), profile[field])
                rows = [r for r in self.main['rows'] if r['type'] == 'mayor' and r['county'] == shard['county']
                        and r['level'] == ('county' if town is None else 'town') and r['town'] == (town or '')]
                self.assertEqual(len(rows), len(shard['candidates']))
                for row in rows:
                    self.assertEqual(sum(dict(u['votes'])[row['candidateId']] for u in units), row['votes'])

    def test_new_taipei_original_rows_and_new_villages(self):
        original = list(csv.DictReader(io.StringIO((ROOT / 'sources/history-expansion/research/2026-new-taipei-mayor-villages/villages.csv').read_text())))
        units = self.shards[0]['units']
        self.assertEqual(len(original), 1039)
        self.assertEqual(len(units), 1039)
        for raw, unit in zip(original, units):
            self.assertEqual([raw['district_raw'], raw['village_raw']], [unit['townOfficial'], unit['nameOfficial']])
            for field in FIELDS:
                self.assertEqual(int(raw[field]), unit['statistics'][field])
            self.assertEqual(unit['sourcePage'], int(raw['pdf_page']))
            by_number = {c['id']: c['number'] for c in self.shards[0]['candidates']}
            for cid, votes in unit['votes']:
                self.assertEqual(int(raw['votes_' + by_number[cid]]), votes)
        names = {(u['townOfficial'], u['nameOfficial']) for u in units}
        for town, villages in {'林口區': ['新林里', '力行里', '頭湖里', '文湖里'], '淡水區': ['新崁里', '新市里'], '五股區': ['芳洲里']}.items():
            for village in villages:
                self.assertIn((town, village), names)
        self.assertIn(('坪林區', '石𥕢里'), names)

    def test_kinmen_101_explicit_assignment_records_cover_37_villages(self):
        evidence = read('sources/history-expansion/research/2026-kinmen-magistrate-villages/evidence.json')
        stations = {s['id']: s for s in evidence['precincts']}
        candidates = {c['id']: c['number'] for c in self.shards[1]['candidates']}
        seen = set()
        for unit in self.shards[1]['units']:
            self.assertEqual(unit['sourceGrain'], 'explicit_station_village_mapping')
            for station in unit['stationIds']:
                self.assertNotIn(station, seen)
                seen.add(station)
                raw = stations[station]
                self.assertEqual([raw['town'], raw['village_raw']], [unit['townOfficial'], unit['nameOfficial']])
            for field in FIELDS:
                self.assertEqual(sum(stations[s]['statistics'][field] for s in unit['stationIds']), unit['statistics'][field])
            for cid, votes in unit['votes']:
                self.assertEqual(sum(stations[s]['votes_by_ballot'][candidates[cid]] for s in unit['stationIds']), votes)
        self.assertEqual(len(self.shards[1]['units']), 37)
        self.assertEqual(seen, set(stations))
        self.assertEqual(stations['0004']['village_raw'], '東門里')  # venue address must not override constituency assignment
        self.assertEqual(stations['0036']['statistics']['issued_not_cast'], 1)

    def test_missing_codes_and_unverified_boundaries_are_explicit(self):
        for shard in self.shards:
            self.assertEqual(shard['electionDate'], '2026-11-28')
            for unit in shard['units']:
                self.assertIsNone(unit['sourceCode'])
                self.assertEqual(unit['sourceCodeStatus'], 'not_in_source_pending')
                self.assertEqual(unit['townCodeStatus'], 'internal_source_key_not_official_code')
                self.assertEqual(unit['boundaryStatus'], 'missing')
                self.assertEqual(unit['comparability'], 'unverified')
        dataset = next(d for d in read('assets/village-elections/manifest.json')['datasets'] if d['id'] == '2026-mayor-regional')
        codes = [c['code'] for c in dataset['counties']]
        self.assertEqual(len(codes), len(set(codes)))
        self.assertTrue({'65000', '09020', '10005', '10009', '10002', '10013', '10016', '10015', '10014', '09007'}.issubset(codes))
        self.assertEqual(set(codes), {p.stem for p in (ROOT / 'assets/village-elections/2026-mayor-regional').glob('*.json')})
        self.assertGreaterEqual(len(codes), 10)
        self.assertLessEqual(len(codes), 22)
        self.assertEqual(dataset['coverage'], {'status': 'partial' if len(codes) < 22 else 'complete', 'includedCounties': len(codes), 'expectedCounties': 22})


if __name__ == '__main__':
    unittest.main()
