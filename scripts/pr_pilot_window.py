"""Single release and single research revision, never a scheduled write."""
import json
import os
from pathlib import Path
from pr_review_cache import git

PARENT = '41cb0e19730eca9cae4de6e16326658f2e80f278'
HEAD = '2f55d0e357e59ee14527bb44f00189d031a30bb2'


def window(policy, commit, parents, trigger, attempt, event, live):
    return (policy.get('applyEnabled') is True and policy.get('pilotPR') == 830
            and policy.get('pilotHead') == HEAD and policy.get('pilotParent') == PARENT
            and len(parents) == 2 and parents[0] == PARENT
            and trigger == 'workflow_run' and attempt == '1'
            and event.get('event') == 'push' and event.get('head_branch') == 'main'
            and event.get('head_sha') == commit and event.get('run_attempt') == 1
            and event.get('id') == live and event.get('conclusion') == 'success'
            and event.get('workflow_id') == 403411179)


def authorized(policy, commit, live):
    if os.getenv('GITHUB_EVENT_NAME') != 'workflow_run':
        return False
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())['workflow_run']
    headers = git('.', 'cat-file', 'commit', commit).split(b'\n\n', 1)[0]
    parents = [line[7:].decode() for line in headers.splitlines() if line.startswith(b'parent ')]
    return window(policy, commit, parents, os.environ['GITHUB_EVENT_NAME'],
                  os.environ['GITHUB_RUN_ATTEMPT'], event, live)
