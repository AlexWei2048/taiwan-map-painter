import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0,'scripts')
from pr_pilot_window import HEAD, PARENT, window


class Window(unittest.TestCase):
    def test_production_policy(self):
        policy=json.loads(Path('config/pr-closure-policy.json').read_text())
        if policy['applyEnabled'] is False:
            return
        self.assertEqual(policy['pilotPR'],830)
        self.assertEqual(policy['pilotHead'],HEAD)
        self.assertEqual(policy['pilotParent'],PARENT)

    def test_scoped(self):
        policy=dict(pilotPR=830,pilotHead=HEAD,pilotParent=PARENT,applyEnabled=True)
        run=dict(event='push',head_branch='main',head_sha='a'*40,run_attempt=1,
                 id=123,conclusion='success',workflow_id=403411179)
        args=dict(policy=policy,commit='a'*40,parents=[PARENT,'b'*40],
                  trigger='workflow_run',attempt='1',event=run,live=123)
        self.assertTrue(window(**args))
        for changes in [dict(trigger='schedule'),dict(trigger='workflow_dispatch'),
                        dict(attempt='2'),dict(live=124),dict(commit='b'*40),
                        dict(parents=['b'*40,PARENT]),dict(event=dict(run,run_attempt=2)),
                        dict(policy=dict(policy,pilotPR=831)),dict(policy=dict(policy,pilotHead='c'*40)),
                        dict(policy=dict(policy,applyEnabled=False)),dict(event=dict(run,conclusion='failure'))]:
            self.assertFalse(window(**{**args,**changes}))


if __name__=='__main__':
    unittest.main()
