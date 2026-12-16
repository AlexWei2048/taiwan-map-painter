"""Admission for the main-only acceptance dispatcher."""
import json
import os
from pathlib import Path
from pr_release_proof import LIVE


def window(policy, commit, trigger, attempt, event, live):
    if (policy.get('applyEnabled') is not True or policy.get('mode') != 'verified-batch'
            or attempt != '1' or not live):
        return False
    if trigger in ('schedule', 'workflow_dispatch'):
        return True
    return (trigger == 'workflow_run' and event.get('event') == 'push'
            and event.get('head_branch') == 'main' and event.get('head_sha') == commit
            and event.get('id') == live and event.get('conclusion') == 'success'
            and event.get('workflow_id') == LIVE
            and event.get('head_repository', {}).get('full_name') == policy['repository'])


def authorized(policy, commit, live):
    if (os.getenv('GITHUB_REPOSITORY') != policy.get('repository')
            or os.getenv('GITHUB_REF') != 'refs/heads/main'
            or os.getenv('GITHUB_SHA') != commit
            or os.getenv('GITHUB_WORKFLOW_REF') != policy['repository'] +
            '/.github/workflows/pr-acceptance-dispatch.yml@refs/heads/main'):
        return False
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    return window(policy, commit, os.environ['GITHUB_EVENT_NAME'],
                  os.environ['GITHUB_RUN_ATTEMPT'], event.get('workflow_run', {}), live)
