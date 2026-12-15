import unittest
from pr_close_batch import execute_one, CloseBlocked, CloseUncertain
from test_pr_release_proof import fixture, A, D, E, REPO

class CloseBatchTests(unittest.TestCase):
    def setUp(self):
        rel,self.receipt,self.base_get,self.prs,self.runs,self.jobs=fixture()
        self.main=A
        self.ref=D
        self.branch='research/test'
        self.protection={k:{'enabled':v} for k,v in (
            ('lock_branch',True),('enforce_admins',True),('allow_force_pushes',False),
            ('allow_deletions',False),('allow_fork_syncing',False))}
        self.events=[]
        self.writes=[]
        self.after_patch=None
    def get(self,path):
        if path=='git/ref/heads/main': return {'object':{'sha':self.main}}
        if path=='branches/research%2Ftest': return {'name':self.branch,'protected':True,'commit':{'sha':self.ref}}
        if path=='branches/research%2Ftest/protection': return self.protection
        return self.base_get(path)
    def patch(self,n):
        self.writes.append(n)
        self.prs[n]['state']='closed'
        if self.after_patch: self.after_patch()
    def execute(self, apply=False, enabled=False):
        return execute_one(REPO,self.receipt,A,15,self.get,lambda a,b:True,
                           self.patch,self.events.append,list(self.events),apply,enabled)
    def test_dry_run_no_mutation(self):
        self.assertEqual(self.execute()['status'],'ready_dry_run')
        self.assertEqual(self.writes,[])
    def test_apply_disabled(self):
        with self.assertRaises(CloseBlocked): self.execute(True,False)
        self.assertEqual(self.writes,[])
    def test_successful_close(self):
        self.assertEqual(self.execute(True,True)['status'],'closed_verified')
        self.assertEqual(self.writes,[101])
        self.assertEqual([x['status'] for x in self.events],['attempt_started','closed_verified'])
    def test_no_lock(self):
        self.protection['lock_branch']['enabled']=False
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_admin_bypass(self):
        self.protection['enforce_admins']['enabled']=False
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_unknown_protection_fail_closed(self):
        self.protection.pop('allow_deletions')
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_changed_branch_ref(self):
        self.ref=E
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_main_drift_before_write(self):
        self.main=E
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_partial_receipt(self):
        self.receipt['remaining']=['boundary']
        with self.assertRaises(CloseBlocked): self.execute(True,True)
        self.assertEqual(self.writes,[])
    def test_main_drift_after_write_uncertain(self):
        self.after_patch=lambda:setattr(self,'main',E)
        with self.assertRaises(CloseUncertain): self.execute(True,True)
        self.assertEqual(self.events[-1]['status'],'uncertain')
    def test_api_failure_reconciliation(self):
        def error(): raise OSError('response lost')
        self.after_patch=error
        with self.assertRaises(CloseUncertain): self.execute(True,True)
        self.after_patch=None
        self.assertEqual(self.execute(True,True)['status'],'reconciled_closed')
        self.assertEqual(self.writes,[101])
    def test_already_closed_external(self):
        self.prs[101]['state']='closed'
        self.assertEqual(self.execute(True,True)['status'],'already_closed_unattributed')
        self.assertEqual(self.writes,[])
    def test_changed_head_after_write(self):
        self.after_patch=lambda:self.prs[101]['head'].update(sha=E)
        with self.assertRaises(CloseUncertain): self.execute(True,True)
        self.assertEqual(self.events[-1]['status'],'uncertain')
    def test_missing_lock_after_write(self):
        self.after_patch=lambda:self.protection['lock_branch'].update(enabled=False)
        with self.assertRaises(CloseUncertain): self.execute(True,True)
        self.assertEqual(self.events[-1]['status'],'uncertain')
    def test_no_duplicate_on_successful_resume(self):
        self.execute(True,True)
        self.assertEqual(self.execute(True,True)['status'],'reconciled_closed')
        self.assertEqual(self.writes,[101])
if __name__=='__main__': unittest.main()
