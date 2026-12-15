#!/usr/bin/env python3
"""Read-only, dependency-pinned review reuse and closure preflight.

An eligible receipt is NOT authorization to close. Only independent release,
live and scope verification can authorize mutation in a later executor.
"""
import argparse
import functools
import json
from pathlib import Path, PurePosixPath
import re
import subprocess

RULES = frozenset((
    'AGENTS.md', 'docs/election-data-standard.md',
    'config/election-data-requirements.json', 'docs/collaboration-v2.md',
    'docs/release-process.md', 'docs/village-elections.md',
    'scripts/pr_review_cache.py',
))
SHA = re.compile(r'^[0-9a-f]{40}$')
KINDS = {'rule','evidence','production','runtime','audit'}
LEDGER = 'reports/pr-backlog/review-cache-v1.json'


def sha(value):
    return isinstance(value, str) and SHA.fullmatch(value) is not None


def safe_path(value):
    return (isinstance(value,str) and bool(value) and not value.startswith('/')
            and '\\' not in value and '\x00' not in value
            and all(part not in ('','.','..') for part in value.split('/'))
            and PurePosixPath(value).as_posix() == value)


def positive_int(value):
    return type(value) is int and value > 0


def strings(value, nonempty=False):
    return (isinstance(value,list) and (bool(value) or not nonempty)
            and all(isinstance(x,str) and x.strip() for x in value)
            and len(set(value)) == len(value))


def check_receipt(r, p, blob):
    if not isinstance(r,dict) or r.get('head') != p.get('head') or not sha(r.get('head')):
        return 'missing_or_changed_head'
    if (r.get('reviewActor') != 'main-chat' or not isinstance(r.get('reviewId'),str)
            or not r['reviewId'].strip() or r.get('scope') not in ('data','research_archive')
            or r.get('disposition') not in ('accepted','verified')
            or not strings(r.get('taskKeys'), True) or not strings(r.get('remaining'))):
        return 'incomplete_review_receipt'
    deps=r.get('dependencies')
    if not isinstance(deps,list) or not deps:
        return 'missing_dependencies'
    seen, kinds, rules=set(),set(),set()
    for d in deps:
        if (not isinstance(d,dict) or d.get('kind') not in KINDS
                or not safe_path(d.get('path')) or not sha(d.get('blob'))):
            return 'invalid_dependency'
        path=d['path']
        if path in seen:
            return 'duplicate_dependency'
        seen.add(path)
        kinds.add(d['kind'])
        if d['kind']=='rule':
            rules.add(path)
        if d['kind']=='evidence' and not path.startswith('sources/'):
            return 'invalid_evidence_path'
        if d['kind']=='audit' and not path.startswith('reports/'):
            return 'invalid_audit_path'
    required={'rule','evidence','audit'}
    if r['scope']=='data':
        required |= {'production','runtime'}
    if not required <= kinds or not RULES <= rules:
        return 'incomplete_dependency_coverage'
    for d in deps:
        if blob(d['path']) != d['blob']:
            return 'dependency_missing_or_changed'
    return None


def build_plan(snapshot, receipts, current_main, get_blob):
    if not sha(current_main) or snapshot.get('baselineMain') != current_main:
        raise ValueError('stale snapshot: main must match exactly')
    rows=snapshot['prs']
    if not isinstance(rows,list) or not isinstance(receipts,list):
        raise ValueError('expected lists')
    ids={p['number'] for p in rows}
    review={r['number']:r for r in receipts}
    if len(ids)!=len(rows) or len(review)!=len(receipts):
        raise ValueError('duplicate PR or receipt')
    if any(not positive_int(n) for n in ids | set(review)):
        raise ValueError('invalid PR number')
    missing=snapshot.get('missingFromScan',[])
    if not isinstance(missing,list) or any(not positive_int(n) for n in missing):
        raise ValueError('invalid missing list')
    blob=functools.lru_cache(maxsize=None)(get_blob)
    reuse, partial, needs, closure, details=[],[],[],[],[]
    for p in sorted(rows,key=lambda x:x['number']):
        n=p['number']
        r=review.get(n)
        reason=check_receipt(r,p,blob)
        if reason:
            needs.append(n)
            details.append({'number':n,'reason':reason})
            continue
        if r['remaining']:
            partial.append(n)
            needs.append(n)
            details.append({'number':n,'reason':'partial_scope_remaining','remaining':r['remaining'],'reusableTaskKeys':r['taskKeys']})
            continue
        reuse.append(n)
        rel=r.get('release')
        if (not missing and p.get('githubState')=='Open'
                and str(p.get('branch','')).startswith('research/')
                and r['scope']=='data' and r['disposition']=='verified'
                and r['remaining']==[] and isinstance(rel,dict)
                and sha(rel.get('mergeSha')) and positive_int(rel.get('releasePR'))
                and positive_int(rel.get('verifyLiveRun'))):
            closure.append(n)
    return dict(schemaVersion=1, baselineMain=current_main,
                reuseReview=reuse, reusePartialReview=partial, needsReview=needs, closurePreflight=closure,
                missingFromScan=sorted(set(missing)), orphanReceipts=sorted(set(review)-ids),
                reasons=details, safeForMutation=False,
                limitations=['Dependency completeness requires independent main-chat approval.',
                             'Closure preflight still requires actual release ancestry, CI, live proof, current PR head and task-scope verification.',
                             'No closure, acceptance, deployment or data increments inferred.'])


def git(repo, *args):
    return subprocess.check_output(['git','-C',str(repo),*args])


def git_blob(repo, commit, path):
    if not sha(commit) or not safe_path(path):
        raise ValueError('unsafe commit or path')
    out=git(repo,'--literal-pathspecs','ls-tree','-z',commit,'--',path)
    if not out:
        return None
    records=out.rstrip(b'\x00').split(b'\x00')
    if len(records)!=1:
        return None
    meta, name=records[0].split(b'\t',1)
    mode, kind, oid=meta.decode('ascii').split()
    if name.decode('utf-8')!=path or kind!='blob' or mode not in ('100644','100755'):
        return None
    return oid if sha(oid) else None


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo',type=Path,default=Path('.'))
    p.add_argument('--inventory',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    commit=git(a.repo,'rev-parse','HEAD').decode().strip()
    # Never load a receipt from a research branch or an uncommitted working tree.
    if git(a.repo,'rev-parse','refs/heads/main').decode().strip()!=commit:
        raise ValueError('checkout must be local main at the inventory SHA')
    raw=json.loads(git(a.repo,'show',commit+':'+LEDGER))
    if raw.get('schemaVersion')!=1:
        raise ValueError('unsupported receipt ledger version')
    snap=json.loads(a.inventory.read_text(encoding='utf-8'))
    result=build_plan(snap,raw['receipts'],commit,lambda path:git_blob(a.repo,commit,path))
    a.out.parent.mkdir(parents=True,exist_ok=True)
    with a.out.open('x',encoding='utf-8') as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
        f.write('\n')
    print(json.dumps({k:len(v) if isinstance(v,list) else v for k,v in result.items()},ensure_ascii=False))


if __name__=='__main__':
    main()
