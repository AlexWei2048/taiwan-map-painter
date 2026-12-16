import sys
import unittest
sys.path.insert(0,'scripts')
from pr_guarded_apply import REPO, select
from pr_close_batch import CloseBlocked


class BatchTest(unittest.TestCase):
    def setUp(self):
        self.p = dict(repository=REPO, mode='verified-batch', applyEnabled=True,
                      maxBatch=5, retired=[830])
        self.r = [dict(number=i,head='a'*40,closureApproved=True,remaining=[],
                       scope='data',disposition='verified',reviewId='review',
                       release=dict(mergeSha='c'*40)) for i in range(830,838)]
        self.s = dict(baselineMain='b'*40,openRelease=[],
                      prs=[dict(r,githubState='Open',branch='research/test') for r in self.r])
        self.e = [dict(r,main='b'*40,status='ready_dry_run',releaseMerge='c'*40) for r in self.r]

    def pick(self):
        return select(self.p,self.r,self.s,self.e)

    def test_bounded_retired(self):
        self.assertEqual(self.pick(),self.e[1:6])

    def test_disabled(self):
        self.p['applyEnabled']=False
        self.assertFalse(self.pick())

    def test_skip_blocked(self):
        self.e[1]['status']='blocked'
        self.assertEqual(self.pick(),self.e[2:7])

    def test_nonunique(self):
        self.r.append(self.r[1])
        with self.assertRaises(CloseBlocked):
            self.pick()

    def test_drift(self):
        for key in ('head','main','reviewId','releaseMerge'):
            original=self.e[1][key]
            self.e[1][key]='changed'
            with self.assertRaises(CloseBlocked):
                self.pick()
            self.e[1][key]=original

    def test_no_partial(self):
        self.r[1]['remaining']=['conflict']
        with self.assertRaises(CloseBlocked):
            self.pick()

    def test_release(self):
        self.s['openRelease']=[999]
        self.assertFalse(self.pick())

    def test_no_unapproved(self):
        self.r[1]['closureApproved']=False
        with self.assertRaises(CloseBlocked):
            self.pick()

    def test_incomplete(self):
        self.s['missingFromScan']=[1]
        self.assertFalse(self.pick())

class FreezeTest(unittest.TestCase):
    def test_literal_only(self):
        from pr_freeze import safe_ref
        self.assertTrue(safe_ref('research/20261216-1/field'))
        for ref in ['main','release/ready','research/*','research/a[0]','research/a?','research/../main','research/a\\b']:
            self.assertFalse(safe_ref(ref))
