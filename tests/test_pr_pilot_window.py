import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,'scripts')
from pr_pilot_window import window


class Window(unittest.TestCase):
    def test_production_policy(self):
        policy=json.loads(Path('config/pr-closure-policy.json').read_text())
        self.assertIn(830,policy['retired'])
        self.assertTrue(1<=policy['maxBatch']<=5)

    def test_scoped(self):
        policy=dict(mode='verified-batch',repository='repo',applyEnabled=True)
        run=dict(event='push',head_branch='main',head_sha='a'*40,head_repository={'full_name':'repo'},
                 id=123,conclusion='success',workflow_id=403411179)
        args=dict(policy=policy,commit='a'*40,trigger='workflow_run',attempt='1',event=run,live=123)
        self.assertTrue(window(**args))
        for trigger in ('schedule','workflow_dispatch'):
            self.assertTrue(window(**{**args,'trigger':trigger,'event':{}}))
        for changes in [dict(trigger='pull_request'), dict(attempt='2'),dict(live=124),dict(commit='b'*40),
                        dict(event=dict(run,head_repository={'full_name':'fork'})),
                        dict(policy=dict(policy,applyEnabled=False)),dict(event=dict(run,conclusion='failure'))]:
            self.assertFalse(window(**{**args,**changes}))
