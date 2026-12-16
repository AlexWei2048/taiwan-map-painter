"""Single approved pilot. Require successful preflight and an uploaded intent before PATCH."""
import json
import os
from pathlib import Path
import subprocess
import sys

from pr_close_batch import POLICY, REPO, require
from pr_dispatch import OUT, get
from pr_review_cache import LEDGER, git, positive_int


def select(policy, receipts, snapshot, events):
    if policy.get('applyEnabled') is not True:
        return None
    pilot = policy.get('pilotPR')
    require(positive_int(pilot) and policy.get('repository') == REPO, 'no single pilot authorized')
    selected = [r for r in receipts if r.get('closureApproved') is True]
    require(len(selected)==1 and selected[0]['number']==pilot, 'pilot is not the sole approval')
    receipt = selected[0]
    rows = [r for r in snapshot['prs'] if r['number']==pilot]
    require(len(rows)==1 and rows[0]['head']==receipt['head'], 'pilot changed')
    if rows[0]['githubState'] != 'Open':
        return None
    require(not snapshot['openRelease'], 'release in progress')
    require(len(events)==1 and events[0]['status']=='ready_dry_run' and
            events[0]['number']==pilot and events[0]['head']==receipt['head']
            and events[0]['main']==snapshot['baselineMain'], 'unverified preflight')
    return events[0]


def main():
    policy = json.loads(Path(POLICY).read_text())
    snapshot = json.loads((OUT/'inventory.json').read_text())
    receipts = json.loads(Path(LEDGER).read_text())['receipts']
    events = [json.loads(line) for line in (OUT/'dry-run.jsonl').read_text().splitlines()]
    from pr_pilot_window import authorized
    if not authorized(policy, snapshot['baselineMain'], int((OUT/'live-run').read_text())):
        require(sys.argv[1:]==['prepare'], 'outside approved pilot')
        print('Read-only trigger')
        return
    pilot = select(policy, receipts, snapshot, events)
    if not pilot:
        print('No write requested')
        return
    require(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/main'
            and os.environ['GITHUB_RUN_ATTEMPT']=='1', 'invalid runner context')
    require(git('.', 'rev-parse','HEAD').decode().strip()==pilot['main'], 'wrong checkout')
    require(get('git/ref/heads/main')['object']['sha']==pilot['main'], 'stale main')
    require(pilot['head']==policy['pilotHead'], 'unapproved revision')
    if sys.argv[1:]==['prepare']:
        (OUT/'intent.json').write_text(json.dumps(pilot))
        with open(os.environ['GITHUB_OUTPUT'],'a') as log:
            print('armed=true',file=log)
        return
    require(sys.argv[1:]==['apply'] and json.loads((OUT/'intent.json').read_text())==pilot,
            'missing prior intent')
    artifact = get('actions/artifacts/'+str(int(os.environ['INTENT_ID'])))
    run = int(os.environ['GITHUB_RUN_ID'])
    require(artifact['workflow_run']['id']==run and artifact['name']==f'acceptance-{run}-1'
            and not artifact['expired'], 'intent not persisted')
    live = int((OUT/'live-run').read_text())
    subprocess.run([sys.executable,'scripts/pr_close_batch.py','--inventory',str(OUT/'inventory.json'),
                    '--current-live-run',str(live),'--journal','pilot-journal.jsonl',
                    '--limit','1','--apply'],check=True)
    results = [json.loads(x) for x in Path('pilot-journal.jsonl').read_text().splitlines()]
    require(results[-1]['status']=='closed_verified' and results[-1]['number']==pilot['number'],
            'manual reconciliation needed')


if __name__ == '__main__':
    main()
