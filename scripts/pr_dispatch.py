"""Main-only, read-only acceptance queue. Never run code from PRs."""
import json
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from pr_backlog_audit import api
from pr_lifecycle_scan import collect, plan
from pr_review_cache import build_plan, LEDGER, git, safe_path, sha, RULES
from pr_release_proof import LIVE, verify_run, same_repo

REPO = 'AlexWei2048/taiwan-map-painter'
ROOT = 'https://api.github.com/repos/' + REPO + '/'
OUT = Path('dispatcher-results')


def read(url):
    if not url.startswith((ROOT, 'https://api.github.com/repositories/1437261395/')):
        raise ValueError('unexpected repository')
    for delay in (0, 2, 6):
        time.sleep(delay)
        try:
            return api(url)
        except HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except (URLError, TimeoutError):
            pass
    raise RuntimeError('GitHub unavailable after retries')


def get(path):
    return read(ROOT + path)[0]


def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n')


def diff_status(files, expected, tree):
    if not expected or len(files) != expected or len({f['filename'] for f in files}) != expected:
        return 'incomplete_file_list', []
    missing = [f['filename'] for f in files if f['status'] not in ('added', 'modified')
               or not f.get('sha') or tree.get(f['filename']) != f['sha']]
    return ('all_blobs_match_review_required' if not missing else
            'partial_file_match' if len(missing) < expected else 'review_required'), missing


def evidence_index(files, tree, archives):
    """Read-only evidence for reviewers. No inference about data acceptance."""
    result = []
    for f in files:
        path, blob = f['filename'], f.get('sha')
        usable = bool(blob) and f['status'] in ('added', 'modified')
        match = None
        if usable:
            match = path if tree.get(path) == blob else archives.get(blob)
        result.append(dict(path=path, blob=blob, change=f['status'], matchedPath=match))
    return result


def inspect_pr(p, tree, archives=None, evidence=None):
    path = 'pulls/' + str(p['number'])
    url = ROOT + path + '/files?per_page=100'
    files, seen = [], set()
    while url:
        if url in seen or len(seen) >= 30:
            return 'incomplete_file_list', []
        seen.add(url)
        batch, url = read(url)
        files.extend(batch)
    now = get(path)
    if not same_repo(now, REPO) or now['state'] != 'open' or now['head']['sha'] != p['head']['sha']:
        return 'changed_during_scan', []
    status, missing = diff_status(files, now['changed_files'], tree)
    if evidence is not None and status != 'incomplete_file_list':
        evidence.extend(evidence_index(files, tree, archives))
    return status, missing


def regular_blobs(raw):
    """Index the fixed checkout once, with the same file modes as git_blob."""
    tree = {}
    for record in raw.split(b'\0'):
        if not record:
            continue
        meta, path = record.split(b'\t', 1)
        mode, kind, oid = meta.decode('ascii').split()
        if mode in ('100644', '100755') and kind == 'blob' and sha(oid):
            tree[path.decode('utf-8', 'surrogateescape')] = oid
    return tree


def compare_window(window, tree, archives):
    """Overlap independent GETs only. Preserve order, retries and head checks."""
    def one(p):
        evidence = []
        try:
            state, missing = inspect_pr(p, tree, archives, evidence)
        except HTTPError as exc:
            if exc.code not in (404, 422):
                raise
            state, missing = 'unavailable', []
        return dict(number=p['number'], head=p['head']['sha'],
                    status=state, unmatched=missing, files=evidence,
                    evidenceComplete=bool(evidence) and all(f['matchedPath'] for f in evidence))

    with ThreadPoolExecutor(max_workers=3) as pool:
        return list(pool.map(one, window))


def draft_packets(head, comparisons, research, receipts, tree):
    """Pre-pin evidence and rules, never supply scope, proof or authorization."""
    pending = {p['number']:p for p in research if not p.get('draft')}
    rules = [dict(kind='rule', path=p, blob=tree[p]) for p in sorted(RULES)]
    groups = {}
    for item in comparisons:
        n = item['number']
        p = pending.get(n)
        if (not p or n in receipts or not sha(item['head']) or
                p['head']['sha'] != item['head'] or not item['evidenceComplete'] or
                item['status'] != 'all_blobs_match_review_required' or not item['files']):
            continue
        pins = {}
        for f in item['files']:
            path = f['path']
            if (not safe_path(path) or f['change'] not in ('added','modified')
                    or f['matchedPath'] != path or not sha(f['blob'])
                    or tree.get(path) != f['blob'] or path in pins):
                break
            if path.startswith('sources/'):
                kind = 'evidence'
            elif path.startswith('reports/research-handoffs/'):
                kind = 'audit'
            else:
                break
            pins[path] = dict(kind=kind, path=path, blob=f['blob'])
        else:
            sources = sorted(k for k,v in pins.items() if v['kind']=='evidence')
            if not sources:
                continue
            # Group related source packages for the reviewer. This key cannot
            # authorize a close, assign task IDs, or certify field coverage.
            folder = sources[0].rsplit('/', 1)[0]
            prefix = '-'.join(folder.split('-')[:4])
            draft = dict(number=n, head=item['head'], reviewedAtMain=head,
                         dependencies=rules + [pins[k] for k in sorted(pins)],
                         remaining=['Independent review of complete delivery, production, runtime, release and live proof pending'],
                         closureApproved=False, freezeApproved=False)
            groups.setdefault(prefix, []).append(draft)
    ordered = [d for k in sorted(groups) for d in groups[k]]
    return dict(schemaVersion=1, main=head, safeForMutation=False,
                batches=[ordered[i:i+5] for i in range(0,len(ordered),5)])


def main():
    OUT.mkdir(exist_ok=True)
    head = git('.', 'rev-parse', 'HEAD').decode().strip()
    base, rows = collect(REPO, read)
    if base != head:
        raise ValueError('checkout is stale')
    snap = plan(base, rows, {})
    save('inventory.json', snap)
    # Prove Administration read separately from a protected branch existing.
    protection = 'unknown'
    try:
        get('branches/main/protection')
        protection = 'readable'
    except HTTPError as exc:
        if exc.code != 404:
            raise
        protection = 'main_unprotected_or_unavailable'
    ledger = json.loads(Path(LEDGER).read_text())['receipts']
    tree = regular_blobs(git('.', 'ls-tree', '-rz', head))
    review = build_plan(snap, ledger, head, tree.get)
    save('review.json', review)
    receipts = {r['number']: r for r in ledger}
    approved = [n for n in review['closurePreflight'] if receipts[n].get('closureApproved') is True]
    opened = [p for p in rows if p['state'] == 'open']
    research = sorted([p for p in opened if same_repo(p, REPO)
                       and p['head']['ref'].startswith('research/')], key=lambda p:p['number'])
    # Rotate through the entire queue without relying on Actions caches.
    slot = int(os.environ.get('GITHUB_RUN_NUMBER', '1')) - 1
    size = 40
    start = (slot % max(1, (len(research)+size-1)//size))*size
    archives = {blob: path for path, blob in tree.items()
                if path.startswith('sources/pr-archive/')}
    comparisons = compare_window(research[start:start+size], tree, archives)
    save('file-review.json', comparisons)
    # Expose a bounded worklist in logs even when artifact download is unavailable.
    queue = [dict(number=c['number'], head=c['head'], status=c['status'],
                  evidenceComplete=c['evidenceComplete'],
                  remaining=receipts.get(c['number'], {}).get('remaining', []))
             for c in comparisons if c['number'] not in approved]
    queue.sort(key=lambda q: (not q['evidenceComplete'], q['status']!='all_blobs_match_review_required',
                              q['status']!='partial_file_match', q['number']))
    save('next-review.json', queue)
    # Advisory output only. Retain the original authoritative queue and all gates.
    try:
        from pr_backfill_monitor import batches
        batch = batches(research, receipts, review, queue, approved, slot)
        batch['main'] = head
        save('backfill-screen.json', batch)
        drafts = draft_packets(head, comparisons, research, receipts, tree)
        save('receipt-drafts.json', drafts)
        print('RECEIPT_DRAFTS_ONLY', [[d['number'] for d in group] for group in drafts['batches']])
        numbers = [x['number'] for x in batch['firstReview']]
        print('REVIEW_ONLY', numbers, batch['counts'])
        with open(os.environ.get('GITHUB_STEP_SUMMARY',os.devnull),'a') as out:
            print('### 研究 PR 复核建议（不批准、不结案）', file=out)
            print('\n首轮复核', numbers, '\n\n回执状态', batch['counts'], file=out)
        if research and not approved:
            print('::warning::No approved receipt. Verify remaining work and pinned evidence in backfill-screen.json.')
    except (OSError, KeyError, TypeError, ValueError, ImportError) as exc:
        print('::warning::Advisory screen unavailable:', type(exc).__name__)
    print('EVIDENCE_MATCH_REVIEW_ONLY', [q['number'] for q in queue if q['evidenceComplete']])
    print('NEXT_REVIEW', json.dumps([q['number'] for q in queue]))
    print('INVENTORY', json.dumps([p['number'] for p in opened]))
    summary = dict(main=head, **snap['counts'], research=len(research),
                   reviewedFilesForPRs=len(comparisons), partial=review['reusePartialReview'],
                   preflightApproved=approved, protection=protection, closedByDispatcher=0)
    save('summary.json', summary)
    print(summary)
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as log:
            print('### Read-only acceptance\n', json.dumps(summary), file=log)
            print('Next independent reviews:', [q['number'] for q in queue], file=log)
            print('File matches require scope review. No publication or closure inferred.', file=log)
    if get('git/ref/heads/main')['object']['sha'] != head:
        raise ValueError('main advanced during review')
    runs = get(f'actions/workflows/{LIVE}/runs?branch=main&event=push&head_sha={head}&per_page=1')['workflow_runs']
    if not runs:
        raise ValueError('no live verification run for this main')
    live = verify_run(REPO, get, runs[0]['id'], head, {'push'}, ['verify-live'], LIVE)
    (OUT/'live-run').write_text(str(live))
    subprocess.run([sys.executable, 'scripts/pr_close_batch.py', '--inventory',
                    str(OUT/'inventory.json'), '--current-live-run', str(live),
                    '--journal', str(OUT/'dry-run.jsonl'), '--limit', '50'], check=True)
    checks = [json.loads(line) for line in (OUT/'dry-run.jsonl').read_text().splitlines()]
    outcomes = [(row['number'], row['status'], row.get('reason','')) for row in checks]
    print('Closure preflight:', outcomes)
    if not snap['openRelease'] and 'GITHUB_OUTPUT' in os.environ:
        freeze = [n for n,status,reason in outcomes if status=='blocked'
                  and reason=='branch missing, changed or not protected'
                  and n in approved and receipts[n].get('freezeApproved') is True][:5]
        if freeze and not any(status=='ready_dry_run' for _,status,_ in outcomes):
            with open(os.environ['GITHUB_OUTPUT'],'a') as log:
                print('freeze='+json.dumps(freeze), file=log)
                print('live='+str(live), file=log)
            print('::warning::Pending dedicated freeze job:',freeze)
    with open(os.environ.get('GITHUB_STEP_SUMMARY',os.devnull), 'a') as file:
        print('\nClosure preflight', outcomes, file=file)
    if any(x['status']=='blocked' for x in checks):
        print('::warning::At least one approved receipt is blocked. See closure preflight.')
    if research and not approved:
        print('::warning::No fully approved research receipt. Review remaining scopes and evidence.')


if __name__ == '__main__':
    main()
