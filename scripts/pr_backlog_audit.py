#!/usr/bin/env python3
"""Read-only complete PR inventory; classification needs pinned review receipts."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import urllib.request

STATES = {'researching', 'needs_revision', 'needs_review', 'accepted_candidate',
          'staged', 'merged_pending_live', 'verified_pending_close', 'superseded_pending_archive',
          'superseded', 'unclassified'}

def api(url):
    headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'taiwan-map-painter-backlog-audit'}
    token = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN')
    if token:
        headers['Authorization'] = 'Bearer ' + token
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=45) as response:
        data = json.load(response)
        links = response.headers.get('Link', '')
    next_url = next((part.split(';')[0].strip()[1:-1] for part in links.split(',')
                     if 'rel="next"' in part), None)
    if next_url and not next_url.startswith('https://api.github.com/'):
        raise ValueError('unexpected pagination URL')
    return data, next_url

def collect(repo, get=api):
    root = 'https://api.github.com/repos/' + repo
    before = get(root + '/git/ref/heads/main')[0]['object']['sha']
    url = root + '/pulls?state=open&sort=created&direction=asc&per_page=100'
    rows, pages, visited = [], 0, set()
    while url:
        if url in visited:
            raise ValueError('pagination loop')
        visited.add(url)
        page, url = get(url)
        if not isinstance(page, list):
            raise ValueError('invalid page')
        rows.extend(page)
        pages += 1
    after = get(root + '/git/ref/heads/main')[0]['object']['sha']
    if before != after or len({p['number'] for p in rows}) != len(rows):
        raise ValueError('unstable snapshot; retry, never classify missing PR as closed')
    return before, rows, pages

def build(repo, base, prs, receipts, previous, pages):
    review = {x['number']: x for x in receipts}
    if len(review) != len(receipts):
        raise ValueError('duplicate receipts')
    rows = []
    for p in prs:
        branch = p['head']['ref']
        kind = branch.split('/', 1)[0] if branch.startswith(('research/', 'chat/', 'release/')) else 'other'
        r = review.get(p['number'], {})
        state = 'unclassified'
        if (r.get('headSha') == p['head']['sha'] and r.get('baseSha') == base
                and r.get('state') in STATES and r.get('reason') and r.get('evidence')):
            state = r['state']
            if state in {'verified_pending_close', 'superseded'} and not (
                    r.get('releaseSha') and r.get('liveVerification') and r.get('remaining') == []):
                state = 'unclassified'
        rows.append({'number': p['number'], 'title': p['title'], 'url': p['html_url'],
                     'head': branch, 'headSha': p['head']['sha'], 'kind': kind,
                     'state': state, 'createdAt': p['created_at'], 'updatedAt': p['updated_at'],
                     'taskKeys': r.get('taskKeys', []) if state != 'unclassified' else [],
                     'receipt': r if state != 'unclassified' else None})
    counts = {s: sum(p['state'] == s for p in rows) for s in sorted(STATES)}
    old_ids = {p['number'] for p in previous.get('prs', [])}
    ids = {p['number'] for p in rows}
    research = sum(p['kind'] == 'research' for p in rows)
    return {'schemaVersion': 2, 'asOf': dt.datetime.now(dt.timezone.utc).isoformat(),
            'repo': repo, 'baseSha': base, 'pages': pages, 'total': len(rows), 'counts': counts,
            'researchOpen': research, 'mode': 'stop_new' if research >= 50 else 'review_thresholds',
            'historyDelta': {'previousTotal': previous.get('total'), 'newOpen': sorted(ids-old_ids) if previous else None,
                             'notInCurrent': sorted(old_ids-ids) if previous else None},
            'limitations': ['Rolling REST snapshot, not atomic; absence is not closure.',
                            'Receipt structure and SHA match are not independent evidence verification.',
                            'No automatic close, merge, deployment or data increment inference.'], 'prs': rows}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', default='AlexWei2048/taiwan-map-painter')
    p.add_argument('--receipts', type=Path)
    p.add_argument('--previous', type=Path)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    base, prs, pages = collect(a.repo)
    snapshot = build(a.repo, base, prs, json.loads(a.receipts.read_text()) if a.receipts else [],
                     json.loads(a.previous.read_text()) if a.previous else {}, pages)
    a.out.parent.mkdir(parents=True, exist_ok=True)
    with a.out.open('x', encoding='utf-8') as f:
        json.dump(snapshot, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps({k: v for k, v in snapshot.items() if k != 'prs'}, ensure_ascii=False))

if __name__ == '__main__':
    main()
