import sys
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import pr_dispatch as d


class DispatchTests(unittest.TestCase):
    def setUp(self):
        self.f = dict(filename='source.json', status='added', sha='a'*40)
        self.tree = {'source.json': 'a'*40}

    def test_exact_is_only_review_hint(self):
        self.assertEqual(d.diff_status([self.f], 1, self.tree),
                         ('all_blobs_match_review_required', []))

    def test_incomplete_or_duplicate(self):
        for items in ([], [self.f], [self.f, self.f]):
            self.assertEqual(d.diff_status(items, 2, self.tree)[0], 'incomplete_file_list')

    def test_no_removed_or_renamed(self):
        for status in ('removed','renamed'):
            self.assertEqual(d.diff_status([dict(self.f,status=status)],1,self.tree)[0],
                             'review_required')

    def test_mixed(self):
        self.assertEqual(d.diff_status([self.f,dict(self.f,filename='other')],2,self.tree),
                         ('partial_file_match',['other']))

    def test_archive_match_is_not_production_or_approval(self):
        archived = {'a'*40: 'sources/pr-archive/demo/file'}
        files = [self.f, dict(self.f, filename='gone', status='removed')]
        result = d.evidence_index(files, {}, archived)
        self.assertEqual(result[0]['matchedPath'], archived['a'*40])
        self.assertIsNone(result[1]['matchedPath'])
        self.assertEqual(d.diff_status([self.f], 1, {})[0], 'review_required')

    def test_changed_head(self):
        repo = dict(full_name=d.REPO)
        p = dict(number=100, state='open', head=dict(repo=repo,sha='a'*40),
                 base=dict(repo=repo,ref='main'))
        with patch.object(d,'read',return_value=([self.f],None)), patch.object(
                d,'get',return_value=dict(p,head=dict(repo=repo,sha='b'*40))):
            self.assertEqual(d.inspect_pr(p,self.tree)[0], 'changed_during_scan')

    def test_untrusted_pagination(self):
        with self.assertRaises(ValueError):
            d.read('https://example.invalid/repos/a/b')


if __name__ == '__main__':
    unittest.main()


class ParallelReviewTests(unittest.TestCase):
    def setUp(self):
        self.path = 'sources/one/a.json'
        self.sha = 'a'*40
        self.tree = {v:self.sha for v in d.RULES | {self.path}}
        self.file = dict(path=self.path, matchedPath=self.path, change='added', blob=self.sha)
        self.row = dict(number=1, head=self.sha, files=[self.file], evidenceComplete=True,
                        status='all_blobs_match_review_required')
        self.pr = dict(number=1, head=dict(sha=self.sha))

    def drafts(self, row=None, pr=None, receipts=None):
        return d.draft_packets('b'*40, [row or self.row], [pr or self.pr],
                               receipts or {}, self.tree)['batches']

    def test_regular_blobs(self):
        raw = b''.join(mode+b' '+kind+b' '+self.sha.encode()+b'\t'+name+b'\0'
                       for mode,kind,name in [(b'100644',b'blob',b'a'),(b'100755',b'blob',b'b'),
                                              (b'120000',b'blob',b'link'),(b'160000',b'commit',b'sub')])
        self.assertEqual(d.regular_blobs(raw),dict(a=self.sha,b=self.sha))

    def test_drafts_exclude_unsafe_or_incomplete(self):
        self.assertFalse(self.drafts(pr=dict(self.pr,draft=True)))
        self.assertFalse(self.drafts(receipts={1:dict(remaining=['partial'])}))
        for change in [dict(head='c'*40),dict(status='changed_during_scan'),dict(files=[]),
                       dict(files=[self.file]*2),dict(evidenceComplete=False)]:
            self.assertFalse(self.drafts(row=dict(self.row,**change)))
        for change in [dict(matchedPath='sources/pr-archive/test'),dict(change='removed'),
                       dict(blob='c'*40),dict(path='../invalid')]:
            self.assertFalse(self.drafts(row=dict(self.row, files=[dict(self.file,**change)])))

    def test_not_eligible_and_group_size(self):
        from pr_review_cache import build_plan
        rows = [dict(self.row,number=i) for i in range(1,12)]
        prs = [dict(self.pr,number=i) for i in range(1,12)]
        packet = d.draft_packets('b'*40,rows,prs,{},self.tree)
        self.assertFalse(packet['safeForMutation'])
        self.assertEqual([len(t) for t in packet['batches']],[5,5,1])
        drafts = sum(packet['batches'],[])
        self.assertTrue(all(not t['closureApproved'] and not t['freezeApproved'] and
                            t['remaining'] and len(t['dependencies'])==len(d.RULES)+1 for t in drafts))
        review = build_plan(dict(baselineMain='b'*40,prs=rows),drafts,'b'*40,self.tree.get)
        self.assertEqual(review['closurePreflight'],[])
        self.assertEqual(len(review['needsReview']),11)

    def test_bounded_parallel_reads_in_input_order(self):
        from threading import Barrier
        barrier = Barrier(3,timeout=5)
        def read(p,tree,archives,evidence):
            barrier.wait()
            evidence.append(self.file)
            return 'all_blobs_match_review_required', []
        with patch.object(d,'inspect_pr',side_effect=read):
            result=d.compare_window([dict(self.pr,number=i) for i in (3,1,2)],self.tree,{})
        self.assertEqual([x['number'] for x in result],[3,1,2])

    def test_error_isolation_and_fatal_failure(self):
        for code in (404,422,403):
            error=d.HTTPError('https://api.github.com/',code,'failed',{},None)
            with patch.object(d,'inspect_pr',side_effect=error):
                if code==403:
                    with self.assertRaises(d.HTTPError):
                        d.compare_window([self.pr],self.tree,{})
                else:
                    row=d.compare_window([self.pr],self.tree,{})[0]
                    self.assertEqual(row['status'],'unavailable')
                    self.assertFalse(row['evidenceComplete'])
