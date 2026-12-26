import unittest
from pr_lifecycle_scan import collect, plan, loader_history, regular_blob_tree
from pr_review_cache import RULES

A, B, C = 'a'*40, 'b'*40, 'c'*40

def pr(n, state='open', merged=False, head=B):
    return {'number': n, 'state': state, 'merged_at': 'date' if merged else None,
            'head': {'sha': head, 'ref': 'research/example'}, 'base': {'sha': A},
            'merge_commit_sha': C if merged else None, 'updated_at': 'date'}


LOADER_PATHS = ('history-loader.js','index.html','map-v60.html')

def loaders(blobs):
    return {path:blobs[path] for path in LOADER_PATHS}

def complete_receipt(n):
    deps = [dict(kind='rule',path=p,blob=A) for p in sorted(RULES)]
    deps += [dict(kind=k,path=p,blob=A) for k,p in (
        ('evidence','sources/evidence.json'),('audit','reports/exact.json'),
        ('production','assets/shard.json'),('runtime','history-unit.js'))]
    blobs = {d['path']:d['blob'] for d in deps}
    blobs.update({p:A for p in LOADER_PATHS})
    return (dict(number=n,head=B,reviewActor='main-chat',reviewId='review-1',
                 reviewedAtMain=A,scope='data',disposition='verified',taskKeys=['stable'],
                 remaining=[],dependencies=deps),blobs)

class Tests(unittest.TestCase):
    def test_full_inventory(self):
        def get(url):
            if '/git/ref/' in url: return {'object': {'sha': A}}, None
            if 'page=2' in url: return [pr(101, 'closed', True), pr(102, 'closed')], None
            return [pr(n) for n in range(1,101)], 'page=2'
        base, rows = collect('o/r', get)
        result = plan(base, rows, {})
        self.assertEqual(result['counts'], {'Open':100,'Merged':1,'Closed':1})
        self.assertEqual(len(result['needsSourceReview']),102)

    def test_changed_head_and_missing(self):
        old = {'baselineMain': A, 'prs': [dict(number=1, head=B, githubState='Open'),
               dict(number=2, head=B, githubState='Open'),dict(number=3, head=B, githubState='Open')]}
        result = plan(C, [pr(1),pr(2,head=C),pr(4,'closed',True)], old)
        self.assertEqual(result['unchangedHead'], [1])
        self.assertEqual(result['needsSourceReview'], [2,4])
        self.assertEqual(result['missingFromScan'], [3])
        self.assertEqual(result['needsFormalRecheck'], [1,2,4])
        self.assertFalse(result['safeForMutation'])

    def test_state_change_requires_formal_recheck(self):
        old = {'baselineMain': A, 'prs': [dict(number=1,head=B,githubState='Open')]}
        result = plan(A,[pr(1,'closed',True)],old)
        self.assertEqual(result['needsSourceReview'], [])
        self.assertEqual(result['needsFormalRecheck'],[1])


    def test_missing_receipt_rechecks_even_on_same_main(self):
        old = plan(A, [pr(1)], {})
        r = plan(A, [pr(1)], old)
        self.assertEqual(r['needsFormalRecheck'], [1])
        self.assertFalse(r['safeForMutation'])

    def test_unrelated_main_with_complete_receipt_can_reuse(self):
        receipt, blobs = complete_receipt(1)
        old = plan(A, [pr(1)], {})
        r = plan(C, [pr(1)], old, receipts=[receipt], get_blob=blobs.get,
                 loader_at=lambda commit: loaders(blobs))
        self.assertEqual(r['needsFormalRecheck'], [])
        self.assertEqual(r['reusableDependencyReceipt'], [1])
        self.assertFalse(r['safeForMutation'])

    def test_dependencies_rules_production_evidence_audit_runtime_recheck(self):
        receipt, blobs = complete_receipt(1)
        old = plan(A, [pr(1)], {})
        for path in [next(iter(RULES)), 'sources/evidence.json', 'reports/exact.json',
                     'assets/shard.json', 'history-unit.js']:
            with self.subTest(path=path):
                changed = {**blobs, path: C}
                r = plan(C, [pr(1)], old, receipts=[receipt], get_blob=changed.get,
                         loader_at=lambda commit: loaders(blobs))
                self.assertEqual(r['needsFormalRecheck'], [1])
                self.assertEqual(r['reusableDependencyReceipt'], [])
                self.assertFalse(r['safeForMutation'])

    def test_loader_change_unpinned_and_historical_lookup_failure(self):
        receipt, blobs = complete_receipt(1)
        old = plan(A, [pr(1)], {})
        for path in LOADER_PATHS:
            r = plan(C, [pr(1)], old, receipts=[receipt], get_blob={**blobs,path:C}.get,
                     loader_at=lambda commit: loaders(blobs))
            self.assertEqual(r['needsFormalRecheck'], [1])
        for lookup in [lambda commit: None, lambda commit: {}]:
            r = plan(C, [pr(1)], old, receipts=[receipt], get_blob=blobs.get, loader_at=lookup)
            self.assertEqual(r['needsFormalRecheck'], [1])
        # Restore no evidence merely by scanning again: stale anchor remains stale.
        first = plan(C, [pr(1)], old, receipts=[receipt], get_blob={**blobs,'history-loader.js':C}.get,
                     loader_at=lambda commit: loaders(blobs))
        second = plan(C, [pr(1)], first, receipts=[receipt], get_blob={**blobs,'history-loader.js':C}.get,
                      loader_at=lambda commit: loaders(blobs))
        self.assertEqual(second['needsFormalRecheck'], [1])

    def test_complete_loader_pin_does_not_need_historical_lookup(self):
        receipt, blobs = complete_receipt(1)
        receipt['dependencies'] += [dict(kind='runtime', path=p, blob=blobs[p]) for p in LOADER_PATHS]
        old = plan(A, [pr(1)], {})
        r = plan(C, [pr(1)], old, receipts=[receipt], get_blob=blobs.get,
                 loader_at=lambda commit: self.fail('historical lookup not needed for complete pins'))
        self.assertEqual(r['reusableDependencyReceipt'], [1])

    def test_head_state_branch_merge_and_base_ref_changes_always_recheck(self):
        receipt, blobs = complete_receipt(1)
        underlying = pr(1)
        underlying['base']['ref'] = 'main'
        old = plan(A, [underlying], {})
        variants = [pr(1, head=C), pr(1,'closed',True),
                    {**underlying, 'head':{**underlying['head'],'ref':'research/new'}},
                    {**underlying, 'base':{**underlying['base'],'ref':'other'}}]
        for row in variants:
            r = plan(C, [row], old, receipts=[receipt], get_blob=blobs.get,
                     loader_at=lambda commit: loaders(blobs))
            self.assertEqual(r['needsFormalRecheck'], [1])
        closed = pr(1,'closed',True)
        old_closed = plan(A,[closed],{})
        changed_merge = {**closed, 'merge_commit_sha':A}
        r = plan(C,[changed_merge],old_closed,receipts=[receipt],get_blob=blobs.get,
                 loader_at=lambda commit:loaders(blobs))
        self.assertEqual(r['needsFormalRecheck'], [1])

    def test_partial_unverified_or_malformed_receipt_never_reused(self):
        receipt, blobs = complete_receipt(1)
        old = plan(A, [pr(1)], {})
        for altered in [{**receipt,'remaining':['held scope']},
                        {**receipt,'reviewActor':'unknown'},
                        {**receipt,'reviewedAtMain':'invalid'},
                        {**receipt,'dependencies':receipt['dependencies'][:-1]},
                        {**receipt,'head':C}]:
            r = plan(A, [pr(1)], old, receipts=[altered], get_blob=blobs.get,
                     loader_at=lambda commit: loaders(blobs))
            self.assertEqual(r['needsFormalRecheck'], [1])
            self.assertEqual(r['reusableDependencyReceipt'], [])


    def test_historical_loader_exact_object_identity_and_cache(self):
        calls=[]
        rows=[dict(path=p,type='blob',mode='100644',sha=A) for p in LOADER_PATHS]
        def get(url):
            calls.append(url)
            if '/git/commits/' in url: return {'sha':A,'tree':{'sha':B}},None
            return {'sha':B,'truncated':False,'tree':rows},None
        lookup=loader_history('o/r',get,C,dict.fromkeys(LOADER_PATHS,C),max_anchors=1)
        self.assertEqual(lookup(A),dict.fromkeys(LOADER_PATHS,A))
        self.assertEqual(lookup(A),dict.fromkeys(LOADER_PATHS,A))
        self.assertEqual(lookup(C),dict.fromkeys(LOADER_PATHS,C))
        self.assertIsNone(lookup(B))
        self.assertEqual(calls,['https://api.github.com/repos/o/r/git/commits/'+A,
                                'https://api.github.com/repos/o/r/git/trees/'+B])

    def test_historical_loader_rejects_malformed_or_nonregular_tree(self):
        rows=[dict(path=p,type='blob',mode='100644',sha=A) for p in LOADER_PATHS]
        for bad in [{'sha':C,'truncated':False,'tree':rows},
                    {'sha':B,'truncated':True,'tree':rows},
                    {'sha':B,'truncated':False,'tree':rows+[rows[0]]},
                    {'sha':B,'truncated':False,'tree':[{**rows[0],'mode':'120000'},*rows[1:]]}]:
            def get(url):
                return ({'sha':A,'tree':{'sha':B}} if '/git/commits/' in url else bad),None
            self.assertIsNone(loader_history('o/r',get,C,{})(A))
        raw=(f'100644 blob {A}\\tfile\\0' + f'120000 blob {A}\\tsymlink\\0'
             + f'160000 commit {B}\\tsubmodule\\0').replace('\\t','\t').replace('\\0','\0').encode()
        self.assertEqual(regular_blob_tree(raw),dict(file=A))

    def test_duplicate_receipts_and_unavailable_context_are_conservative(self):
        receipt, blobs = complete_receipt(1)
        old=plan(A,[pr(1)],{})
        for receipts, lookup in [([receipt,receipt],blobs.get),([],blobs.get),([receipt],None)]:
            r=plan(A,[pr(1)],old,receipts=receipts,get_blob=lookup,loader_at=None)
            self.assertEqual(r['needsFormalRecheck'],[1])
            self.assertFalse(r['safeForMutation'])

    def test_unstable_snapshot(self):
        calls = iter([A,C])
        def get(url):
            if '/git/ref/' in url: return {'object': {'sha': next(calls)}},None
            return [pr(1)],None
        with self.assertRaises(ValueError): collect('o/r',get)

    def test_duplicate_page(self):
        def get(url):
            if '/git/ref/' in url: return {'object': {'sha': A}},None
            if url == 'page=2': return [pr(1)],None
            return [pr(1)],'page=2'
        with self.assertRaises(ValueError): collect('o/r',get)

if __name__ == '__main__': unittest.main()
