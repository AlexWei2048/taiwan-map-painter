import importlib.util
import sys
import pathlib
import unittest
from unittest.mock import patch
import hashlib
import io

ROOT=pathlib.Path(__file__).resolve().parents[1]
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/'scripts'/f'{name}.py')
    mod=importlib.util.module_from_spec(spec)
    # Match direct script execution: sibling modules resolve from scripts/.
    with patch.object(sys, 'path', [str(ROOT/'scripts'), *sys.path]):
        spec.loader.exec_module(mod)
    return mod

class ReleaseTests(unittest.TestCase):
    def test_research_paths(self):
        m=load('check_research_handoff')
        self.assertTrue(m.allowed('sources/history-expansion/research/abc/verify.py'))
        self.assertTrue(m.allowed('reports/research-handoffs/abc.md'))
        for p in ['assets/village-elections/manifest.json','sources/villages/research-ledger.json','index.html','.github/workflows/checks.yml']:
            self.assertFalse(m.allowed(p),p)
    def test_live_bytes_fail_closed(self):
        m=load('verify_published_release')
        self.assertTrue(m.public('assets/village-elections/2026-mayor-regional/10017.json'))
        self.assertTrue(m.public('reports/village-evaluation.json'))
        self.assertFalse(m.public('sources/history-expansion/research/raw.tar.gz'))
        with patch.object(m.urllib.request,'urlopen',return_value=io.BytesIO(b'good')):
            self.assertIsNone(m.verify(('index.html',hashlib.sha256(b'good').hexdigest()),'test',1))
        with patch.object(m.urllib.request,'urlopen',return_value=io.BytesIO(b'good')):
            self.assertEqual(m.verify(('index.html',hashlib.sha256(b'bad').hexdigest()),'test',1),('index.html','sha256 mismatch'))
        with patch.object(m.urllib.request,'urlopen',side_effect=OSError('unavailable')):
            self.assertIsNotNone(m.verify(('index.html','invalid'),'test',1))
    def test_required_gate_names_and_full_suite(self):
        w=(ROOT/'.github/workflows/checks.yml').read_text()
        v=(ROOT/'.github/workflows/visual-regression.yml').read_text()
        self.assertNotIn('\n  push:',w)
        self.assertNotIn('\n  push:',v)
        self.assertIn('  release-ready:',w)
        self.assertIn('needs: [test, data-audit, browser, performance, compatibility]',w)
        self.assertIn('HEAD_REPO',w)
        self.assertIn('  compare-visuals:',v)
        for s in ('tests/village-browser.mjs','tests/by-election-browser.mjs','firefox, webkit','scripts/audit_village_elections.cjs','scripts/build_by_election_backfill_queue.cjs','tests/performance-audit.mjs'):
            self.assertIn(s,w)
    def test_branch_writer_fail_closed(self):
        p=(ROOT/'scripts/push_release_branch.sh').read_text()
        self.assertIn('release/*)',p)
        self.assertIn('git merge-base --is-ancestor origin/main HEAD',p)
        self.assertIn('HEAD:refs/heads/$GITHUB_REF_NAME',p)
        self.assertNotIn('HEAD:main',p)
if __name__=='__main__':unittest.main()
