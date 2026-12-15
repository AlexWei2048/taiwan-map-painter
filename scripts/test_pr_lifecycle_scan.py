import unittest
from pr_lifecycle_scan import collect, plan

A, B, C = 'a'*40, 'b'*40, 'c'*40

def pr(n, state='open', merged=False, head=B):
    return {'number': n, 'state': state, 'merged_at': 'date' if merged else None,
            'head': {'sha': head, 'ref': 'research/example'}, 'base': {'sha': A},
            'merge_commit_sha': C if merged else None, 'updated_at': 'date'}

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
