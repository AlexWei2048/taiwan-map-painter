import unittest
from pr_backlog_audit import collect, build

SHA = 'a' * 40
def pr(n, branch='research/test', head='b'*40):
    return {'number': n, 'title': str(n), 'html_url': f'https://github.com/o/r/pull/{n}',
            'head': {'ref': branch, 'sha': head}, 'created_at': '2026-12-14', 'updated_at': '2026-12-14'}

class BacklogTest(unittest.TestCase):
    def test_pagination_over_100(self):
        def get(url):
            if '/git/ref/' in url: return {'object': {'sha': SHA}}, None
            if 'page=2' in url: return [pr(n) for n in range(101, 205)], 'page=3'
            if 'page=3' in url: return [pr(205)], None
            return [pr(n) for n in range(1, 101)], 'page=2'
        base, rows, pages = collect('o/r', get)
        self.assertEqual((base, len(rows), pages), (SHA, 205, 3))
        self.assertEqual(build('o/r', base, rows, [], {}, pages)['mode'], 'stop_new')

    def test_stale_receipt_and_remaining(self):
        row = pr(1)
        r = {'number': 1, 'headSha': row['head']['sha'], 'baseSha': SHA,
             'state': 'verified_pending_close', 'reason': 'receipt', 'evidence': ['reference'],
             'releaseSha': SHA, 'liveVerification': 'run 1', 'remaining': ['missing geometry']}
        self.assertEqual(build('o/r', SHA, [row], [r], {}, 1)['prs'][0]['state'], 'unclassified')
        r['remaining'] = []
        self.assertEqual(build('o/r', SHA, [row], [r], {}, 1)['prs'][0]['state'], 'verified_pending_close')
        r['headSha'] = 'c'*40
        self.assertEqual(build('o/r', SHA, [row], [r], {}, 1)['prs'][0]['state'], 'unclassified')

    def test_absent_is_not_closed(self):
        old = {'total': 2, 'prs': [pr(1), pr(2)]}
        snap = build('o/r', SHA, [pr(2), pr(3,'chat/test')], [], old, 1)
        self.assertEqual(snap['historyDelta']['notInCurrent'], [1])
        self.assertEqual(snap['historyDelta']['newOpen'], [3])
        self.assertEqual(snap['counts']['unclassified'], 2)

    def test_duplicate_or_changed_base(self):
        def get(url):
            if '/git/ref/' in url: return {'object': {'sha': SHA}}, None
            if 'page=2' in url: return [pr(1)], None
            return [pr(1)], 'page=2'
        with self.assertRaises(ValueError): collect('o/r', get)
        calls = iter([SHA,'c'*40])
        def moved(url):
            if '/git/ref/' in url: return {'object': {'sha': next(calls)}}, None
            return [], None
        with self.assertRaises(ValueError): collect('o/r', moved)

if __name__ == '__main__':
    unittest.main()
