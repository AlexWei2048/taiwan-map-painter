#!/usr/bin/env python3
"""Read-only full PR inventory and incremental work plan; never accepts or closes PRs."""
import argparse
import os
import datetime as dt
import json
from pathlib import Path


def collect(repo, get=None):
    if get is None:
        from pr_backlog_audit import api as get
    root = 'https://api.github.com/repos/' + repo
    ref = root + '/git/ref/heads/main'
    before = get(ref)[0]['object']['sha']
    url = root + '/pulls?state=all&sort=created&direction=asc&per_page=100'
    rows, visited, numbers = [], set(), set()
    while url:
        if url in visited:
            raise ValueError('pagination loop')
        visited.add(url)
        page, url = get(url)
        if not isinstance(page, list):
            raise ValueError('invalid page')
        for p in page:
            if p['number'] in numbers:
                raise ValueError('duplicate PR; retry')
            numbers.add(p['number'])
            rows.append(p)
    if before != get(ref)[0]['object']['sha']:
        raise ValueError('main changed; retry')
    return before, rows


def normalize(p):
    if p['state'] not in ('open', 'closed') or 'merged_at' not in p:
        raise ValueError('unknown PR state')
    state = 'Open' if p['state'] == 'open' else ('Merged' if p['merged_at'] else 'Closed')
    return dict(number=p['number'], githubState=state, head=p['head']['sha'],
                branch=p['head']['ref'], base=p['base']['sha'],
                merge=p.get('merge_commit_sha') if state == 'Merged' else None,
                updatedAt=p['updated_at'])


def plan(base, rows, previous):
    old_rows = previous.get('prs', [])
    old = {p['number']: p for p in old_rows}
    if len(old) != len(old_rows):
        raise ValueError('duplicate previous PR')
    prs = sorted(map(normalize, rows), key=lambda p: p['number'])
    ids = {p['number'] for p in prs}
    if len(ids) != len(prs):
        raise ValueError('duplicate PR')
    unchanged, source, formal = [], [], []
    for p in prs:
        n = p['number']
        prior = old.get(n, {})
        same_head = prior.get('head') == p['head']
        (unchanged if same_head else source).append(n)
        if (not same_head or previous.get('baselineMain') != base
                or prior.get('githubState') != p['githubState']):
            formal.append(n)
    counts = {s: sum(p['githubState'] == s for p in prs) for s in ('Open','Merged','Closed')}
    return dict(schemaVersion=1, asOf=dt.datetime.now(dt.timezone.utc).isoformat(),
                baselineMain=base, total=len(prs), counts=counts, prs=prs,
                unchangedHead=unchanged, needsSourceReview=source, needsFormalRecheck=formal,
                missingFromScan=sorted(set(old)-ids), safeForMutation=False,
                openRelease=[p['number'] for p in prs if p['githubState']=='Open' and p['branch'].startswith('release/')],
                scope='Metadata delta only. Unchanged head is not proof of prior acceptance. Missing PR is not closed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', default='AlexWei2048/taiwan-map-painter')
    parser.add_argument('--previous', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    base, rows = collect(args.repo)
    previous = json.loads(args.previous.read_text(encoding='utf-8')) if args.previous else {}
    result = plan(base, rows, previous)
    # Only attach metrics to the exact main checkout examined in Actions.
    if os.environ.get('GITHUB_SHA') == base and os.environ.get('GITHUB_REF') == 'refs/heads/main':
        try:
            from pr_backfill_monitor import append_inventory
            append_inventory(result, previous, rows, 'reports', os.getenv('GITHUB_STEP_SUMMARY'))
        except (OSError, ValueError, TypeError, KeyError, ImportError) as exc:
            print('::warning::Backfill metrics unavailable:',type(exc).__name__)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with args.out.open('x', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps({k: len(v) if isinstance(v, list) else v for k,v in result.items() if k!='backfillMonitor'}, ensure_ascii=False))

if __name__ == '__main__':
    main()
