import unittest
from pr_release_proof import verify_release, verify_candidate, ProofError
A,B,C,D,E = (x*40 for x in 'abcde')
REPO='owner/repo'
def pr(n,head,branch,merged=False):
    return {'number':n,'state':'closed' if merged else 'open','merged':merged,
            'head':{'sha':head,'ref':branch,'repo':{'full_name':REPO}},
            'base':{'ref':'main','repo':{'full_name':REPO}},
            'merge_commit_sha':C if merged else None}
def run(i,head,event,wid,name):
    return {'id':i,'head_sha':head,'event':event,'workflow_id':wid,'name':name,
            'status':'completed','conclusion':'success','head_branch':'main' if event in ('push','dynamic') else 'release/test',
            'repository':{'full_name':REPO}}
def fixture():
    release=dict(releasePR=979,releaseHead=B,mergeSha=C,regressionRun=11,visualRun=12,pagesRun=13,verifyLiveRun=14)
    prs={979:pr(979,B,'release/test',True),101:pr(101,D,'research/test')}
    runs={11:run(11,B,'pull_request',403328331,'Website regression checks'),
          12:run(12,B,'pull_request',419288969,'Map visual regression (desktop, mobile and export)'),
          13:run(13,C,'dynamic',99,'pages build and deployment'),
          14:run(14,C,'push',403411179,'Verify published map labels'),
          15:run(15,A,'push',403411179,'Verify published map labels')}
    jobs={11:['release-ready'],12:['compare-visuals'],13:['build','deploy'],14:['verify-live'],15:['verify-live']}
    def get(path):
        if path.startswith('pulls/'): return prs[int(path.split('/')[1])]
        i=int(path.split('/')[2])
        if path.endswith('/jobs'): return {'jobs':[{'name':n,'status':'completed','conclusion':'success'} for n in jobs[i]]}
        return runs[i]
    receipt=dict(number=101,head=D,scope='data',disposition='verified',remaining=[],closureApproved=True,release=release)
    return release,receipt,get,prs,runs,jobs

class ReleaseProofTests(unittest.TestCase):
    def check(self, f, **kw):
        rel,rec,get,prs,runs,jobs=f
        return verify_candidate(REPO,rec,A,15,get,lambda ancestor,descendant:True,**kw)
    def test_valid_proof(self):
        self.assertEqual(self.check(fixture())['number'],101)
    def test_old_or_wrong_ci_sha(self):
        f=fixture();f[4][11]['head_sha']=E
        with self.assertRaises(ProofError): self.check(f)
    def test_wrong_workflow_id(self):
        f=fixture();f[4][12]['workflow_id']=123
        with self.assertRaises(ProofError): self.check(f)
    def test_missing_required_gate(self):
        f=fixture();f[5][11]=['test']
        with self.assertRaises(ProofError): self.check(f)
    def test_failed_live(self):
        f=fixture();f[4][15]['conclusion']='failure'
        with self.assertRaises(ProofError): self.check(f)
    def test_wrong_current_live_sha(self):
        f=fixture();f[4][15]['head_sha']=C
        with self.assertRaises(ProofError): self.check(f)
    def test_changed_research_head(self):
        f=fixture();f[3][101]['head']['sha']=E
        with self.assertRaises(ProofError): self.check(f)
    def test_unmerged_release(self):
        f=fixture();f[3][979]['merged']=False
        with self.assertRaises(ProofError): self.check(f)
    def test_nonrelease_branch(self):
        f=fixture();f[3][979]['head']['ref']='chat/test'
        with self.assertRaises(ProofError): self.check(f)
    def test_partial_scope(self):
        f=fixture();f[1]['remaining']=['unverified boundary']
        with self.assertRaises(ProofError): self.check(f)
    def test_no_explicit_scope_approval(self):
        f=fixture();f[1].pop('closureApproved')
        with self.assertRaises(ProofError): self.check(f)
    def test_nonancestor(self):
        rel,rec,get,*_=fixture()
        with self.assertRaises(ProofError): verify_candidate(REPO,rec,A,15,get,lambda a,b:False)
    def test_fork_research_head(self):
        f=fixture();f[3][101]['head']['repo']['full_name']='other/repo'
        with self.assertRaises(ProofError): self.check(f)
    def test_wrong_pages_sha(self):
        f=fixture();f[4][13]['head_sha']=E
        with self.assertRaises(ProofError): self.check(f)
    def test_wrong_pages_branch(self):
        f=fixture();f[4][13]['head_branch']='release/test'
        with self.assertRaises(ProofError): self.check(f)
    def test_missing_release_proof(self):
        f=fixture();f[0].pop('pagesRun')
        with self.assertRaises(ProofError): self.check(f)

if __name__=='__main__': unittest.main()
