import unittest
from pr_review_cache import build_plan, RULES

A, B, C, D = ('a'*40, 'b'*40, 'c'*40, 'd'*40)
def snapshot(*rows):
    return {'baselineMain': A, 'prs': list(rows), 'missingFromScan': []}
def row(n=1, head=B, state='Open', branch='research/test'):
    return dict(number=n, head=head, githubState=state, branch=branch)
def receipt(n=1):
    dependencies = [dict(kind='rule', path=p, blob=C) for p in sorted(RULES)]
    dependencies += [dict(kind=k, path=p, blob=C) for k,p in (
        ('evidence','sources/evidence.json'),('production','assets/data.json'),
        ('runtime','history-coverage.js'),('audit','reports/completeness.json'))]
    return dict(number=n, head=B, reviewActor='main-chat', reviewId='review-1',
                scope='data', taskKeys=['regular:task-1:field'], remaining=[],
                disposition='verified', dependencies=dependencies,
                release=dict(mergeSha=D, releasePR=979, verifyLiveRun=123))
def run(s, receipts, get=lambda path:C):
    return build_plan(s, receipts, A, get)
class ReviewCacheTests(unittest.TestCase):
    def test_unchanged_dependencies_reuse_review_not_close(self):
        out=run(snapshot(row()), [receipt()])
        self.assertEqual(out['reuseReview'],[1])
        self.assertEqual(out['closurePreflight'],[1])
        self.assertFalse(out['safeForMutation'])
    def test_changed_source_head(self):
        out=run(snapshot(row(head=D)),[receipt()])
        self.assertEqual(out['needsReview'],[1])
        self.assertEqual(out['closurePreflight'],[])
    def test_changed_production_or_rules(self):
        for path in ('assets/data.json', sorted(RULES)[0]):
            out=run(snapshot(row()),[receipt()],lambda p: D if p==path else C)
            self.assertEqual(out['needsReview'],[1])
            self.assertEqual(out['closurePreflight'],[])
    def test_no_receipt_or_missing_dependency(self):
        self.assertEqual(run(snapshot(row()),[])['needsReview'],[1])
        self.assertEqual(run(snapshot(row()),[receipt()],lambda p:None)['needsReview'],[1])
    def test_remaining_or_accepted_not_close(self):
        r=receipt();r['remaining']=['missing boundary']
        out=run(snapshot(row()),[r])
        self.assertEqual(out['reusePartialReview'],[1])
        self.assertEqual(out['reuseReview'],[])
        self.assertEqual(out['needsReview'],[1])
        self.assertEqual(out['reasons'][0]['reusableTaskKeys'],r['taskKeys'])
        self.assertEqual(out['closurePreflight'],[])
        r=receipt();r['disposition']='accepted'
        out=run(snapshot(row()),[r])
        self.assertEqual(out['reuseReview'],[1])
        self.assertEqual(out['closurePreflight'],[])
    def test_closed_and_nonresearch_never_close(self):
        for p in (row(state='Closed'),row(state='Merged'),row(branch='release/x')):
            self.assertEqual(run(snapshot(p),[receipt()])['closurePreflight'],[])
    def test_duplicate_or_stale_snapshot(self):
        with self.assertRaises(ValueError): run(snapshot(row()),[receipt(),receipt()])
        with self.assertRaises(ValueError): build_plan(snapshot(row()),[receipt()],D,lambda p:C)
    def test_unsafe_path_and_incomplete_rule_set(self):
        for change in ('unsafe','missing-rule','missing-production'):
            r=receipt()
            if change=='unsafe': r['dependencies'][0]['path']='../secrets'
            elif change=='missing-rule': r['dependencies'].pop(0)
            else: r['dependencies']=[x for x in r['dependencies'] if x['kind']!='production']
            self.assertEqual(run(snapshot(row()),[r])['needsReview'],[1])
    def test_archive_never_claims_data_or_automatic_close(self):
        r=receipt();r['scope']='research_archive'
        r['dependencies']=[x for x in r['dependencies'] if x['kind'] in ('rule','evidence','audit')]
        out=run(snapshot(row()),[r])
        self.assertEqual(out['reuseReview'],[1])
        self.assertEqual(out['closurePreflight'],[])
    def test_missing_from_scan_never_implies_closed(self):
        s=snapshot(row());s['missingFromScan']=[2]
        out=run(s,[receipt(),receipt(2)])
        self.assertEqual(out['missingFromScan'],[2])
        self.assertEqual(out['orphanReceipts'],[2])
        self.assertEqual(out['closurePreflight'],[])
    def test_legacy_or_invalid_proof_does_not_close(self):
        r=receipt();r['release']={'mergeSha': D}
        self.assertEqual(run(snapshot(row()),[r])['closurePreflight'],[])
    def test_blob_lookup_cached(self):
        calls=[]
        def get(path): calls.append(path);return C
        out=run(snapshot(row(),row(2)),[receipt(),receipt(2)],get)
        self.assertEqual(out['reuseReview'],[1,2])
        self.assertEqual(len(calls),len(set(calls)))
if __name__=='__main__': unittest.main()
