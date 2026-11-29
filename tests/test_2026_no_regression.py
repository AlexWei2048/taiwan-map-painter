import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from guard_2026_snapshot import require_non_regression

class TestSnapshotGuard(unittest.TestCase):
    def setUp(self):
        self.old={"contests":[{"contest_id":"x","registered_voters":100,"ballots_cast":None,"valid_votes":70,"invalid_votes":None,"registered_voters_source":{"url":"official"}}],"candidacies":[{"candidate_id":"a","votes":70,"candidate_name_official":"name"}],"rows":[{"candidateId":"a","level":"town","town":"a","votes":70}],"townProfiles":[{"county":"a","town":"b","office":"mayor","registered_voters":100}],"countyElectorateProfiles":[{"county_id":"a","office":"township","registered_voters":100}],"provenance":{"independentBackfill":{"source":"official"}}}
    def test_accept_additions(self):
        new=copy.deepcopy(self.old)
        new["contests"][0].update(ballots_cast=75,invalid_votes=5)
        require_non_regression(self.old,new)
    def test_reject_lost_roll(self):
        new=copy.deepcopy(self.old);new["contests"][0]["registered_voters"]=None
        with self.assertRaises(ValueError):require_non_regression(self.old,new)
    def test_reject_lost_county_profiles(self):
        new=copy.deepcopy(self.old);del new["countyElectorateProfiles"]
        with self.assertRaises(ValueError):require_non_regression(self.old,new)
    def test_reject_lost_town_profiles(self):
        new=copy.deepcopy(self.old);new["townProfiles"]=[]
        with self.assertRaises(ValueError):require_non_regression(self.old,new)
    def test_reject_lost_provenance(self):
        new=copy.deepcopy(self.old);new["provenance"]={}
        with self.assertRaises(ValueError):require_non_regression(self.old,new)
    def test_reject_candidate_name_change(self):
        new=copy.deepcopy(self.old);new["candidacies"][0]["candidate_name_official"]="other"
        with self.assertRaises(ValueError):require_non_regression(self.old,new)

if __name__=="__main__":unittest.main()
