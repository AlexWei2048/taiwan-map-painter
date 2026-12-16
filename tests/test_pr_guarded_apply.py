import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from pr_guarded_apply import REPO, select
from pr_close_batch import CloseBlocked


class PilotTest(unittest.TestCase):
    def setUp(self):
        self.p = dict(repository=REPO, pilotPR=830, applyEnabled=True)
        self.r = dict(number=830,head='a'*40,closureApproved=True)
        self.s = dict(baselineMain='b'*40,openRelease=[],prs=[dict(self.r,githubState='Open')])
        self.e = dict(self.r,main='b'*40,status='ready_dry_run')

    def test_enabled(self):
        self.assertEqual(select(self.p,[self.r],self.s,[self.e]), self.e)

    def test_disabled(self):
        self.assertIsNone(select(dict(self.p,applyEnabled=False),[],{},[]))

    def test_no_reclose(self):
        self.s['prs'][0]['githubState']='Closed'
        self.assertIsNone(select(self.p,[self.r],self.s,[]))

    def test_nonunique(self):
        with self.assertRaises(CloseBlocked):
            select(self.p,[self.r,self.r],self.s,[self.e])

    def test_drift(self):
        with self.assertRaises(CloseBlocked):
            select(self.p,[self.r],self.s,[dict(self.e,head='x')])

    def test_not_ready(self):
        with self.assertRaises(CloseBlocked):
            select(self.p,[self.r],self.s,[dict(self.e,status='blocked')])

    def test_release(self):
        with self.assertRaises(CloseBlocked):
            select(self.p,[self.r],dict(self.s,openRelease=[990]),[self.e])


if __name__=='__main__':
    unittest.main()
