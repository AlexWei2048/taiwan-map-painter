#!/usr/bin/env python3
"""Read-only full PR inventory and incremental work plan; never accepts or closes PRs."""
import argparse
import functools
import os
import datetime as dt
import json
import subprocess
import time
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
                branch=p['head']['ref'], base=p['base']['sha'], baseRef=p['base'].get('ref'),
                merge=p.get('merge_commit_sha') if state == 'Merged' else None,
                updatedAt=p['updated_at'])



# A global loader/entrypoint change can invalidate even a receipt that did not
# explicitly pin that path. Compare immutable reviewedAtMain bytes when absent.
LOADER_PATHS = ('history-loader.js', 'index.html', 'map-v60.html')


def receipt_reason(r, p, base, get_blob, loader_at):
    from pr_review_cache import check_receipt, sha
    if not callable(get_blob):
        return 'receipt_context_unavailable'
    try:
        reason = check_receipt(r, p, get_blob)
        if reason:
            return reason
        if r['remaining']:
            return 'partial_scope_remaining'
        anchor = r.get('reviewedAtMain')
        if not sha(anchor):
            return 'invalid_review_anchor'
        pins = {d['path']:d['blob'] for d in r['dependencies']}
        missing = [path for path in LOADER_PATHS if path not in pins]
        if missing:
            historic = ({path:get_blob(path) for path in LOADER_PATHS}
                        if anchor == base else loader_at(anchor) if callable(loader_at) else None)
            if not isinstance(historic, dict):
                return 'review_loader_unavailable'
            for path in missing:
                if not sha(historic.get(path)) or historic[path] != get_blob(path):
                    return 'global_loader_missing_or_changed'
        # Pinned loader paths are already compared by check_receipt, but do
        # not let a missing or non-regular current entrypoint be treated as a pin.
        if any(not sha(get_blob(path)) for path in LOADER_PATHS):
            return 'global_loader_missing_or_changed'
        return None
    except (OSError, ValueError, TypeError, KeyError, RuntimeError):
        return 'receipt_context_unavailable'


def regular_blob_tree(raw):
    """Index an exact Git tree once; ignore symlinks/submodules and directories."""
    from pr_review_cache import sha
    result = {}
    for entry in raw.split(b'\0'):
        if not entry:
            continue
        meta, path = entry.split(b'\t', 1)
        mode, kind, oid = meta.decode('ascii').split()
        if mode in ('100644','100755') and kind == 'blob' and sha(oid):
            result[path.decode('utf-8', 'surrogateescape')] = oid
    return result


def loader_history(repo, get, current_main, current_blobs, max_anchors=50, timeout_seconds=120):
    """Bounded exact GitHub object reads. Unavailable history means recheck."""
    from pr_review_cache import sha
    root = 'https://api.github.com/repos/' + repo
    used = 0
    deadline = time.monotonic() + timeout_seconds

    @functools.lru_cache(maxsize=None)
    def at(commit):
        nonlocal used
        if not sha(commit):
            return None
        if commit == current_main:
            return {p: current_blobs.get(p) for p in LOADER_PATHS}
        if used >= max_anchors or time.monotonic() >= deadline:
            return None
        used += 1
        try:
            obj, more = get(root + '/git/commits/' + commit)
            tree = obj.get('tree', {}).get('sha')
            if more or obj.get('sha') != commit or not sha(tree):
                return None
            listing, more = get(root + '/git/trees/' + tree)
            if (more or listing.get('sha') != tree or listing.get('truncated') is not False
                    or not isinstance(listing.get('tree'), list)):
                return None
            result = {}
            for row in listing['tree']:
                path = row.get('path')
                if path not in LOADER_PATHS:
                    continue
                if (path in result or row.get('type') != 'blob'
                        or row.get('mode') not in ('100644','100755')
                        or not sha(row.get('sha'))):
                    return None
                result[path] = row['sha']
            return result
        except (OSError, ValueError, TypeError, KeyError, RuntimeError, AttributeError):
            return None

    return at


def receipt_context(repo, base, get):
    """Load receipts and regular blobs only from the exact scanned checkout."""
    from pr_review_cache import LEDGER, git, positive_int
    if git('.', 'rev-parse', 'HEAD').decode().strip() != base:
        raise ValueError('checkout does not match scanned main')
    ledger = json.loads(git('.', 'show', base + ':' + LEDGER))
    rows = ledger.get('receipts')
    if (ledger.get('schemaVersion') != 1 or not isinstance(rows,list)
            or any(not isinstance(r,dict) or not positive_int(r.get('number')) for r in rows)
            or len({r['number'] for r in rows}) != len(rows)):
        raise ValueError('invalid review ledger')
    blobs = regular_blob_tree(git('.', 'ls-tree', '-rz', base))
    return rows, blobs.get, loader_history(repo, get, base, blobs)

def plan(base, rows, previous, *, receipts=None, get_blob=None, loader_at=None):
    old_rows = previous.get('prs', [])
    old = {p['number']: p for p in old_rows}
    if len(old) != len(old_rows):
        raise ValueError('duplicate previous PR')
    prs = sorted(map(normalize, rows), key=lambda p: p['number'])
    ids = {p['number'] for p in prs}
    if len(ids) != len(prs):
        raise ValueError('duplicate PR')
    unchanged, source, formal, reuse, reasons = [], [], [], [], []
    from pr_review_cache import positive_int
    ledger = receipts if isinstance(receipts, list) else []
    review = {r['number']:r for r in ledger if isinstance(r,dict) and positive_int(r.get('number'))}
    if len(review) != len(ledger):
        review = {}  # malformed or duplicate receipt ledger: fail closed
    blob = functools.lru_cache(maxsize=None)(get_blob) if callable(get_blob) else None
    for p in prs:
        n = p['number']
        prior = old.get(n, {})
        same_head = prior.get('head') == p['head']
        (unchanged if same_head else source).append(n)
        if not same_head:
            reason = 'new_or_changed_head'
        elif any(prior.get(k) != p.get(k) for k in ('githubState','branch','baseRef','merge')):
            reason = 'pr_state_or_identity_changed'
        else:
            reason = receipt_reason(review.get(n), p, base, blob, loader_at)
        if reason:
            formal.append(n)
            reasons.append(dict(number=n,reason=reason))
        else:
            reuse.append(n)
    counts = {s: sum(p['githubState'] == s for p in prs) for s in ('Open','Merged','Closed')}
    return dict(schemaVersion=1, asOf=dt.datetime.now(dt.timezone.utc).isoformat(),
                baselineMain=base, total=len(prs), counts=counts, prs=prs,
                unchangedHead=unchanged, needsSourceReview=source, needsFormalRecheck=formal,
                reusableDependencyReceipt=reuse, formalRecheckReasons=reasons,
                missingFromScan=sorted(set(old)-ids), safeForMutation=False,
                openRelease=[p['number'] for p in prs if p['githubState']=='Open' and p['branch'].startswith('release/')],
                scope='Read-only metadata and pinned-receipt triage. Reuse is not acceptance or closure authorization. Missing PR is not closed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo', default='AlexWei2048/taiwan-map-painter')
    parser.add_argument('--previous', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--dependency-receipts', action='store_true', help='Use exact-main pinned receipts for read-only triage')
    args = parser.parse_args()
    base, rows = collect(args.repo)
    previous = json.loads(args.previous.read_text(encoding='utf-8')) if args.previous else {}
    context = {}
    if args.dependency_receipts:
        from pr_backlog_audit import api
        try:
            receipts, get_blob, loader_at = receipt_context(args.repo, base, api)
            context = dict(receipts=receipts, get_blob=get_blob, loader_at=loader_at)
        except (OSError, ValueError, TypeError, KeyError, ImportError, subprocess.CalledProcessError) as exc:
            print('::warning::Dependency receipts unavailable; all unchanged heads require review:',type(exc).__name__)
    result = plan(base, rows, previous, **context)
    if args.dependency_receipts and api('https://api.github.com/repos/' + args.repo + '/git/ref/heads/main')[0]['object']['sha'] != base:
        raise ValueError('main changed during dependency review; retry')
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
