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
