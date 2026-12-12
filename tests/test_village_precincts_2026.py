"""Replay all production rows from the reviewed source tables."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_village_2026_precincts import AREAS, INDEX, OFFICES, OUT, build, read


class PrecinctBatches(unittest.TestCase):
    def test_pinned_research(self):
        self.assertEqual(len(INDEX),40)
        for package in INDEX.values():
            for name,digest in package['sha256'].items():
                path = ROOT/package['directory']/name
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),digest,path)

    def test_replay(self):
        for office in OFFICES:
            for code in AREAS:
                with self.subTest(office=office,code=code):
                    raw = build(code,office)
                    data = read(OUT/f'2026-{office}-regional/{code}.json')
                    self.assertEqual(json.loads(json.dumps(raw)),data)
                    units = data['units']
                    stations = [s for u in units for s in u['stationIds']]
                    self.assertEqual(len(set(stations)),len(stations))
                    self.assertEqual(len(stations),AREAS[code][1])
                    self.assertEqual(sum(u['unitType']=='combined' for u in units),7 if code=='09007' else 0)
                    self.assertTrue(all(u['sourceCode'] is None and u['boundaryStatus']=='missing' for u in units))
                    self.assertEqual(data['verification']['taiwanvotes']['matchingCells'],sum(len(u['votes']) for u in units))


if __name__=='__main__':
    unittest.main()
