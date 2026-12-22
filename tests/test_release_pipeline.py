import importlib.util
import sys
import pathlib
import unittest
from unittest.mock import patch
import hashlib
import io
from urllib.error import HTTPError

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
        self.assertTrue(m.public('reports/village-completeness-issues/1996-national-assembly-regional.json'))
        self.assertFalse(m.public('reports/village-completeness-issues/unknown.zip'))
        self.assertFalse(m.public('sources/history-expansion/research/raw.tar.gz'))
        with patch.object(m.urllib.request,'urlopen',return_value=io.BytesIO(b'good')):
            self.assertIsNone(m.verify(('index.html',hashlib.sha256(b'good').hexdigest()),'test',1))
        with patch.object(m.urllib.request,'urlopen',return_value=io.BytesIO(b'good')):
            self.assertEqual(m.verify(('index.html',hashlib.sha256(b'bad').hexdigest()),'test',1),('index.html','sha256 mismatch'))
        with patch.object(m.urllib.request,'urlopen',side_effect=OSError('unavailable')):
            self.assertIsNotNone(m.verify(('index.html','invalid'),'test',1))
    def test_sharded_village_audit_release_verifies_every_detail_file(self):
        m=load('verify_published_release')
        entry={'dataset':'1996-national-assembly-regional','issues':{'file':'village-completeness-issues/1996-national-assembly-regional.json','sha256':'a'*64,'count':0}}
        index={'schemaVersion':2,'issueStorage':{'format':'dataset-json-array-v1'},'datasets':[entry]}
        self.assertEqual(m.issue_shards(index),{'reports/'+entry['issues']['file']:'a'*64})
        self.assertEqual(m.issue_shards({'schemaVersion':1}),{})
        with self.assertRaises(ValueError):
            m.issue_shards(dict(index,datasets=[entry,entry]))
        with self.assertRaises(ValueError):
            m.issue_shards(dict(index,datasets=[dict(entry,issues=dict(entry['issues'],file='../wrong.json'))]))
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
    def test_guarded_intent_waits_for_rest_visibility_and_checks_identity(self):
        m=load('pr_guarded_apply')
        good={'workflow_run':{'id':123},'name':'reconcile-123-1','expired':False}
        missing=HTTPError('https://api.github.com/artifact',404,'not visible',None,None)
        with patch.object(m,'get',side_effect=[missing,missing,good]) as get, patch('time.sleep') as sleep:
            m.require_persisted_intent('9',123,'reconcile')
            self.assertEqual(get.call_count,3)
            self.assertTrue(all(call.args==('actions/artifacts/9',) for call in get.call_args_list))
            self.assertEqual([call.args[0] for call in sleep.call_args_list],[2,4])
        for wrong in [dict(good,expired=True),dict(good,name='reconcile-123-2'),dict(good,workflow_run={'id':124})]:
            with patch.object(m,'get',return_value=wrong) as get, patch('time.sleep') as sleep:
                with self.assertRaises(ValueError):
                    m.require_persisted_intent('9',123,'reconcile')
                get.assert_called_once()
                sleep.assert_not_called()
    def test_guarded_intent_never_applies_when_artifact_stays_missing_or_forbidden(self):
        m=load('pr_guarded_apply')
        for code, attempts, delays in [(404,4,[2,4,8]),(403,1,[])]:
            error=HTTPError('https://api.github.com/artifact',code,'unavailable',None,None)
            with patch.object(m,'get',side_effect=error) as get, patch('time.sleep') as sleep:
                with self.assertRaises(HTTPError):
                    m.require_persisted_intent('9',123,'reconcile')
                self.assertEqual(get.call_count,attempts)
                self.assertEqual([call.args[0] for call in sleep.call_args_list],delays)
if __name__=='__main__':unittest.main()
