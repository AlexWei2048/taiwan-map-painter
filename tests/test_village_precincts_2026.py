"""Replay all production rows from the reviewed source tables."""
import hashlib
import json
import sys
import subprocess
import copy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_village_2026_precincts import AREAS, INDEX, OFFICES, OUT, build, read


# The legacy builder intentionally replays the pre-code printed source.  Only
# these three exact later Miaoli shards may restore that older representation:
# authenticate the new original-source proof and remove just its three fields.
MIAOLI_PROOF='sources/history-expansion/research/2026-miaoli-ris-cec-official-village-code-831/evidence.json'
MIAOLI_ORIGINAL={'mayor':'afdb6a3e72aed098c29a05fd06b67f2663fe4131','council':'31a94ff249b78a75c436da3dd1b36fe4ef9fb297','township':'3feeaca61691afbfbca3edc66a2cbb8b66032280'}

def miaoli_original_after_proof(data,office):
    proof_bytes=(ROOT/MIAOLI_PROOF).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(proof_bytes)).encode()+b'\0'+proof_bytes).hexdigest()=='dc122fd653982c0706c7c85ec49b7d71e5eb6a1c'
    assert data['countyCode']=='10005' and data['office']==office and data['ballot']=='regional' and data['year']==2026 and data['electionDate']=='2026-11-28'
    spec,=[p for p in json.loads(proof_bytes)['shards'] if p['office']==office]
    assert spec['path']==f'assets/village-elections/2026-{office}-regional/10005.json' and spec['oldBlob']==MIAOLI_ORIGINAL[office]
    codes={r['id']:r for r in spec['good']};assert len(codes)==len(data['units'])==277 and not spec['hold']
    old=copy.deepcopy(data)
    for u in old['units']:
        row=codes[u['id']]
        assert (u['countyOfficial'],u['townOfficial'],u['nameOfficial'],u['stationIds'])==(row['county'],row['town'],row['village'],row['stationIds'])
        assert u['sourceCode']==row['code'] and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
        assert u['sourceCodeEvidence']=={'kind':'official_ris_cec_election_period','proofFile':MIAOLI_PROOF,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
        u['sourceCode']=None
        u['sourceCodeStatus']='not_in_source_pending'
        del u['sourceCodeEvidence']
    raw=(json.dumps(old,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==MIAOLI_ORIGINAL[office]
    return old

class PrecinctBatches(unittest.TestCase):
    def test_pinned_research(self):
        self.assertEqual(len(INDEX),40)
        for package in INDEX.values():
            for name,digest in package['sha256'].items():
                path = ROOT/package['directory']/name
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),digest,path)

    def test_replay(self):
        subprocess.run([sys.executable,str(ROOT/MIAOLI_PROOF.replace('evidence.json','verify.py'))],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
        for office in OFFICES:
            for code in AREAS:
                with self.subTest(office=office,code=code):
                    raw = build(code,office)
                    data = read(OUT/f'2026-{office}-regional/{code}.json')
                    if code=='10005':data=miaoli_original_after_proof(data,office)
                    self.assertEqual(json.loads(json.dumps(raw)),data)
                    units = data['units']
                    stations = [s for u in units for s in u['stationIds']]
                    self.assertEqual(len(set(stations)),len(stations))
                    self.assertEqual(len(stations),AREAS[code][1])
                    self.assertEqual(sum(u['unitType']=='combined' for u in units),7 if code=='09007' else 0)
                    self.assertTrue(all(u['sourceCode'] is None and u['boundaryStatus']=='missing' for u in units))
                    self.assertEqual(data['verification']['taiwanvotes']['matchingCells'],sum(len(u['votes']) for u in units))


    def test_new_taipei_kinmen(self):
        import build_village_2026_ntp_km as new
        new.evidence_check()
        for code,office,ballot in new.PLANS:
            with self.subTest(code=code,office=office,ballot=ballot):
                s = new.build(code,office,ballot)
                self.assertEqual(s,read(OUT/f'2026-{office}-{ballot}/{code}.json'))
                for u in s['units']:
                    self.assertEqual(u['stationIds'],[e['id'] for e in u['stationEvidence']])
                    self.assertTrue(all(e['pages'] and min(e['pages'])>0 for e in u['stationEvidence']))
                self.assertEqual(sum(u['unitType']=='unresolved' for u in s['units']),
                                 {'plains':48,'mountain':86}.get(ballot,0))


if __name__=='__main__':
    unittest.main()
