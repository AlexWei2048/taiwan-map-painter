"""Bounded approved batch. Require successful preflight and an uploaded intent before PATCH."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import HTTPError

from pr_close_batch import POLICY, REPO, require
from pr_dispatch import OUT, get
from pr_review_cache import LEDGER, git, positive_int


def select(policy, receipts, snapshot, events):
    if policy.get('applyEnabled') is not True:
        return None
    limit = policy.get('maxBatch')
    require(positive_int(limit) and limit <= 5 and policy.get('repository') == REPO
            and policy.get('mode') == 'verified-batch', 'invalid batch policy')
    if snapshot['openRelease'] or snapshot.get('missingFromScan'):
        return []
    index = {r['number']: r for r in receipts}
    rows = {r['number']: r for r in snapshot['prs']}
    require(len(index)==len(receipts) and len(rows)==len(snapshot['prs']), 'duplicate records')
    ready = []
    seen = set()
    for e in events:
        n = e['number']
        require(n not in seen, 'duplicate preflight')
        seen.add(n)
        if e['status'] != 'ready_dry_run' or n in policy['retired']:
            continue
        r, row = index[n], rows[n]
        require(row['githubState']=='Open' and row['branch'].startswith('research/')
                and e['head']==r['head']==row['head'] and e['main']==snapshot['baselineMain']
                and r.get('closureApproved') is True and r['remaining']==[]
                and r['scope']=='data' and r['disposition']=='verified'
                and e['reviewId']==r['reviewId'] and e['releaseMerge']==r['release']['mergeSha'],
                'unverified preflight')
        ready.append(e)
    return ready[:limit]


def require_persisted_intent(artifact_id, run, job):
    require(job in ('acceptance','reconcile'), 'unexpected job')
    path = 'actions/artifacts/' + str(int(artifact_id))
    # The upload service can acknowledge an artifact before the REST metadata is visible.
    for delay in (0, 2, 4, 8):
        if delay:
            time.sleep(delay)
        try:
            artifact = get(path)
            break
        except HTTPError as exc:
            if exc.code != 404 or delay == 8:
                raise
    require(artifact['workflow_run']['id']==run and artifact['name']==f'{job}-{run}-1'
            and not artifact['expired'], 'intent not persisted')


def main():
    policy = json.loads(Path(POLICY).read_text())
    snapshot = json.loads((OUT/'inventory.json').read_text())
    receipts = json.loads(Path(LEDGER).read_text())['receipts']
    events = [json.loads(line) for line in (OUT/'dry-run.jsonl').read_text().splitlines()]
    from pr_pilot_window import authorized
    if not authorized(policy, snapshot['baselineMain'], int((OUT/'live-run').read_text())):
        require(sys.argv[1:]==['prepare'], 'outside approved trigger')
        print('Read-only trigger')
        return
    batch = select(policy, receipts, snapshot, events)
    if not batch:
        print('No write requested')
        return
    require(os.environ['GITHUB_REPOSITORY']==REPO and os.environ['GITHUB_REF']=='refs/heads/main'
            and os.environ['GITHUB_RUN_ATTEMPT']=='1', 'invalid runner context')
    require(git('.', 'rev-parse','HEAD').decode().strip()==batch[0]['main'], 'wrong checkout')
    require(get('git/ref/heads/main')['object']['sha']==batch[0]['main'], 'stale main')
    if sys.argv[1:]==['prepare']:
        (OUT/'intent.json').write_text(json.dumps(batch))
        with open(os.environ['GITHUB_OUTPUT'],'a') as log:
            print('armed=true',file=log)
        return
    require(sys.argv[1:]==['apply'] and json.loads((OUT/'intent.json').read_text())==batch,
            'missing prior intent')
    require_persisted_intent(os.environ['INTENT_ID'], int(os.environ['GITHUB_RUN_ID']), os.environ['GITHUB_JOB'])
    live = int((OUT/'live-run').read_text())
    subprocess.run([sys.executable,'scripts/pr_close_batch.py','--inventory',str(OUT/'inventory.json'),
                    '--current-live-run',str(live),'--journal','batch-journal.jsonl',
                    '--limit',str(len(batch)),'--apply'],check=True)
    results = [json.loads(x) for x in Path('batch-journal.jsonl').read_text().splitlines()]
    require([r['number'] for r in results if r['status']=='closed_verified']==[e['number'] for e in batch],
            'manual reconciliation needed')


if __name__ == '__main__':
    main()
