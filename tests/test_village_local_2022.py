import csv,gzip,hashlib,io,json,unittest
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
class Village2022(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.data={p.stem:json.loads(p.read_text()) for p in (ROOT/'assets/village-elections/2022-mayor-regional').glob('*.json')}
  cls.canonical=read('assets/history-2022.json')
 def test_every_county_statistic_and_candidate_matches_parent(self):
  self.assertEqual(len(self.data),22)
  contests={c['county_id']:c for c in self.canonical['contests'] if c['election_id']=='2022-mayor'}
  for code,s in self.data.items():
   c=contests[code];units=s['units']
   for f in ['registered_voters','ballots_cast','valid_votes','invalid_votes']:self.assertEqual(sum(u['statistics'][f] for u in units),c[f],(code,f))
   candidates={c['id']:c for c in s['candidates']}
   for candidate in [x for x in self.canonical['candidacies'] if x['contest_id']==c['contest_id']]:
    self.assertEqual(sum(v for u in units for cid,v in u['votes'] if candidates[cid]['candidacyRef']==candidate['candidacy_id']),candidate['votes'])
 def test_chiayi_uses_explicit_original_station_village_field(self):
  s=self.data['10020'];meta=next(p for p in s['provenance'] if p['file'].endswith('/chiayi/prof.csv.gz'))
  raw=gzip.decompress((ROOT/meta['file']).read_bytes());self.assertEqual(hashlib.sha256(raw).hexdigest(),meta['sha256'])
  rows=list(csv.reader(io.StringIO(raw.decode('utf-8-sig'))));original={r[2]:r for r in rows[1:]};seen=set()
  self.assertEqual(len(original),193);self.assertEqual(len(s['units']),84)
  for unit in s['units']:
   for station in unit['stationIds']:
    self.assertNotIn(station,seen);seen.add(station)
    row=original[station];self.assertEqual([unit['townOfficial'],unit['nameOfficial']],[row[0],row[1]])
   for cid,v in unit['votes']:
    n=int(cid.split(':')[-1]);self.assertEqual(v,sum(int(original[p][n+2]) for p in unit['stationIds']))
  self.assertEqual(seen,set(original))
 def test_actual_polling_dates_and_unknown_codes_are_preserved(self):
  for code,s in self.data.items():
   self.assertEqual(s['electionDate'],'2022-12-18' if code=='10020' else '2022-11-26')
   if code=='10020':self.assertTrue(all(u['sourceCode'] is None for u in s['units']))
   else:self.assertTrue(all(u['sourceCode'] for u in s['units']))
 def test_votes_and_rate_denominators_are_true_integer_subtotals(self):
  for s in self.data.values():
   for u in s['units']:
    p=u['statistics'];self.assertEqual(sum(v for cid,v in u['votes']),p['valid_votes']);self.assertEqual(p['valid_votes']+p['invalid_votes'],p['ballots_cast']);self.assertLessEqual(p['ballots_cast'],p['registered_voters'])
 def test_reviewed_name_repairs_do_not_reassign_units_or_erase_original_labels(self):
  repairs=read('sources/villages/name-adjudications-2022.json')['repairs'];self.assertEqual(len(repairs),28)
  units=[u for s in self.data.values() for u in s['units']]
  for r in repairs:
   found=[u for u in units if [u['county'],u['town'],u['name']]==[r['county'],r['town'],r['displayLabel']]];self.assertEqual(len(found),1);self.assertNotEqual(found[0]['nameOfficial'],found[0]['name']);self.assertTrue(found[0]['sourceCode'])
if __name__=='__main__':unittest.main()
